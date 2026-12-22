-- One charge per reel, whatever happens to it (2026-12-23). Also in supabase/schema.sql.
-- Apply after 20261223010000_device_render_jobs.sql and BEFORE deploying the app code of the same date.
-- 1. A script cannot be rendered (NOT_MADE), and a reel without a charge is charged as a reel (start_render).
-- 2. A reel is deleted by the server only, and never under a job (delete_project).
-- 3. Version numbers are never given twice (projects.versions_made).
-- 4. A device's word: three failures first, twice in 30 days by the ledger, never for a free reel (fail_device_render).
-- 5. The new art styles may be stored.

alter table public.projects drop constraint if exists projects_template_check;
alter table public.projects add constraint projects_template_check check (template in
  ('3DDataExplainer', '3DMapStoryteller', '3DTypographyHook', '3DTimelineHistory', '3DComparisonVS', '2DCartoonExplainer', '3DToonStory', '2DSketchbook', '3DChatStory', '3DTop5', '3DPopInfographic', '2DTwoPaths', 'toonWorld', 'flatCartoon', 'notebookDoodle', 'spotlightStage', 'streetDebate', 'bouncyToon', 'voxelCraft', 'blockAvatar', 'stickman', 'clayPop', 'clay', 'lightShadow', 'nakshiKantha', 'rubberHose', 'halftoneComic', 'retro3d'));

alter table public.credit_ledger drop constraint if exists credit_ledger_reason_check;
alter table public.credit_ledger add constraint credit_ledger_reason_check
  check (reason in ('purchase', 'render', 'reel', 'refund', 'device_refund', 'trial', 'trial_refund', 'admin'));

-- how many versions were ever made: a number is never given twice (renders are found by it), and the two regenerations
-- do not start over when the unchosen versions are removed
alter table public.projects add column if not exists versions_made integer not null default 0;
update public.projects p set versions_made = greatest(
    (select coalesce(max((v->>'n')::integer), 0) from jsonb_array_elements(p.versions) v),
    (select coalesce(max(r.version), 0) from public.renders r where r.project_id = p.id))
 where p.versions_made = 0 and p.versions <> '[]'::jsonb;

drop policy if exists "projects_delete_own" on public.projects;
revoke delete on public.projects from authenticated, anon;

-- Every function here that touches money locks the account's row FIRST, then the reel, then its renders, so two of
-- them never wait for each other.
create or replace function public.charge_reel(p_user_id uuid, p_project_id uuid, p_free_cap integer default null)
returns table (charge_type text, credits_left integer)
language plpgsql security definer set search_path = public as $$
declare
  v_profile public.profiles%rowtype;
  v_charge text;
  v_given integer;
  v_had jsonb;
begin
  select * into v_profile from public.profiles where id = p_user_id for update;
  if not found then raise exception 'PROFILE_NOT_FOUND' using errcode = 'P0002'; end if;
  -- locked: a reel that is being deleted at this moment is not paid for
  select charge into v_had from public.projects where id = p_project_id and user_id = p_user_id for update;
  if not found then raise exception 'PROJECT_NOT_FOUND' using errcode = 'P0002'; end if;
  if v_had is not null then
    raise exception 'ALREADY_CHARGED' using errcode = 'P0001';
  end if;
  if v_profile.credits >= 1 then
    update public.profiles set credits = credits - 1 where id = p_user_id;
    v_charge := 'credit';
  elsif not v_profile.free_trial_used then
    if p_free_cap is not null then
      -- free reels are counted one at a time, so two people cannot both take the day's last one
      perform pg_advisory_xact_lock(hashtext('free-reels'));
      select coalesce(sum(case l.reason when 'trial' then 1 when 'trial_refund' then -1 else 0 end), 0) into v_given
        from public.credit_ledger l
       where l.reason in ('trial', 'trial_refund')
         and l.created_at >= date_trunc('day', now() at time zone 'Asia/Dhaka') at time zone 'Asia/Dhaka';
      if v_given >= p_free_cap then raise exception 'FREE_DAILY_LIMIT' using errcode = 'P0001'; end if;
    end if;
    update public.profiles set free_trial_used = true where id = p_user_id;
    v_charge := 'trial';
  else
    raise exception 'INSUFFICIENT_CREDITS' using errcode = 'P0001';
  end if;
  update public.projects set charge = jsonb_build_object('type', v_charge, 'at', now()) where id = p_project_id;
  insert into public.credit_ledger (user_id, delta, reason, ref_id)
  values (p_user_id, case when v_charge = 'credit' then -1 else 0 end, case when v_charge = 'credit' then 'reel' else 'trial' end, p_project_id);
  return query select v_charge, (select p.credits from public.profiles p where p.id = p_user_id);
end;
$$;

create or replace function public.refund_reel(p_user_id uuid, p_project_id uuid)
returns boolean
language plpgsql security definer set search_path = public as $$
declare
  v_charge jsonb;
begin
  perform 1 from public.profiles where id = p_user_id for update;
  select charge into v_charge from public.projects where id = p_project_id and user_id = p_user_id for update;
  if v_charge is null then return false; end if;
  if v_charge->>'type' = 'credit' then
    update public.profiles set credits = credits + 1 where id = p_user_id;
    insert into public.credit_ledger (user_id, delta, reason, ref_id) values (p_user_id, 1, 'refund', p_project_id);
  else
    update public.profiles set free_trial_used = false where id = p_user_id;
    insert into public.credit_ledger (user_id, delta, reason, ref_id) values (p_user_id, 0, 'trial_refund', p_project_id);
  end if;
  update public.projects set charge = null where id = p_project_id;
  return true;
end;
$$;

drop function if exists public.start_render(uuid, uuid, integer, boolean);
create or replace function public.start_render(p_user_id uuid, p_project_id uuid, p_version integer, p_device boolean, p_free_cap integer default null)
returns table (render_id uuid, charge_type text, watermark boolean, credits_left integer, status text)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare
  v_profile public.profiles%rowtype;
  v_render public.renders%rowtype;
  v_charge text;
  v_stage text;
  v_render_id uuid;
begin
  -- one account's render requests are serialised, so the limits below cannot be raced
  perform pg_advisory_xact_lock(hashtext('renders:' || p_user_id::text));
  select * into v_profile from public.profiles p where p.id = p_user_id;
  if not found then raise exception 'PROFILE_NOT_FOUND' using errcode = 'P0002'; end if;
  select p.charge->>'type', p.stage into v_charge, v_stage from public.projects p where p.id = p_project_id and p.user_id = p_user_id;
  if not found then raise exception 'PROJECT_NOT_FOUND' using errcode = 'P0002'; end if;
  -- a script is no reel yet: it is paid for when it is made (approve), and only there
  if v_stage = 'script' then raise exception 'NOT_MADE' using errcode = 'P0001'; end if;
  -- already begun (or made): the same render, whoever pays and wherever it is made
  select * into v_render from public.renders r
   where r.project_id = p_project_id and r.user_id = p_user_id and (r.version is not distinct from p_version or r.version is null)
     and (r.status in ('queued', 'rendering', 'uploading', 'device') or (r.status = 'done' and r.expires_at > now()))
   order by (r.status = 'done') desc, r.created_at desc limit 1
   for update;
  if found then
    v_render_id := v_render.id;
    -- waiting in the wrong place: moved. One our server is already working on stays there
    if p_device and v_render.status = 'queued' then
      update public.renders r set status = 'device', progress = 0 where r.id = v_render_id;
    elsif not p_device and v_render.status = 'device' then
      update public.renders r set status = 'queued', progress = 0, attempts = 0, error = null, claimed_by = null where r.id = v_render_id;
    end if;
  else
    -- this version's video was made and its day is over. Making it again for free is not promised, so it is refused
    if v_charge is not null and exists (select 1 from public.renders r where r.project_id = p_project_id and r.user_id = p_user_id
                and r.version is not distinct from p_version
                and (r.status = 'expired' or (r.status = 'done' and r.expires_at <= now()))) then
      raise exception 'VIDEO_EXPIRED' using errcode = 'P0001';
    end if;
    -- the shared queue is protected from one account: a few at a time, and a daily ceiling
    if not p_device and (select count(*) from public.renders r where r.user_id = p_user_id and r.status in ('queued', 'rendering', 'uploading')) >= 3 then
      raise exception 'RENDER_BUSY' using errcode = 'P0001';
    end if;
    if (select count(*) from public.renders r where r.user_id = p_user_id and r.created_at >= now() - interval '24 hours') >= 40 then
      raise exception 'RENDER_LIMIT' using errcode = 'P0001';
    end if;
    if v_charge is null then
      -- a reel from before charging at generation, or one whose charge was given back: paid for now, as a reel, so its
      -- other versions are part of it and the day's limit on free reels counts it
      select c.charge_type into v_charge from public.charge_reel(p_user_id, p_project_id, p_free_cap) c;
    end if;
    insert into public.renders (project_id, user_id, charge_type, watermark, version, status)
    values (p_project_id, p_user_id, v_charge, v_charge = 'trial' or v_profile.plan = 'free', p_version, case when p_device then 'device' else 'queued' end)
    returning id into v_render_id;
  end if;
  return query select r.id, r.charge_type, r.watermark, (select p.credits from public.profiles p where p.id = p_user_id), r.status
    from public.renders r where r.id = v_render_id;
end;
$$;
revoke all on function public.start_render(uuid, uuid, integer, boolean, integer) from public, anon, authenticated;
grant execute on function public.start_render(uuid, uuid, integer, boolean, integer) to service_role;

create or replace function public.refund_render(p_render_id uuid)
returns boolean
language plpgsql security definer set search_path = public as $$
declare
  v_render public.renders%rowtype;
  v_charge jsonb;
begin
  perform 1 from public.profiles p where p.id = (select r.user_id from public.renders r where r.id = p_render_id) for update;
  select * into v_render from public.renders r where r.id = p_render_id for update;
  if not found or v_render.refunded then return false; end if;
  select p.charge into v_charge from public.projects p where p.id = v_render.project_id for update;
  if v_charge is not null then
    -- paid for as a reel: the charge comes back only when no version of it was made since it was paid for
    if exists (select 1 from public.renders r where r.project_id = v_render.project_id and r.status in ('done', 'expired')
                and r.created_at >= coalesce((v_charge->>'at')::timestamptz, '-infinity')) then return false; end if;
    update public.projects p set charge = null where p.id = v_render.project_id;
    -- its other versions belong to the same charge
    update public.renders r set refunded = true where r.project_id = v_render.project_id;
    update public.renders r set status = 'failed', error = 'the reel''s credit was given back' where r.project_id = v_render.project_id and r.status in ('device', 'queued');
  end if;
  if v_render.charge_type = 'credit' then
    update public.profiles set credits = credits + 1 where id = v_render.user_id;
    insert into public.credit_ledger (user_id, delta, reason, ref_id) values (v_render.user_id, 1, 'refund', p_render_id);
  else
    update public.profiles set free_trial_used = false where id = v_render.user_id;
    insert into public.credit_ledger (user_id, delta, reason, ref_id) values (v_render.user_id, 0, 'trial_refund', p_render_id);
  end if;
  update public.renders set refunded = true where id = p_render_id;
  return true;
end;
$$;

-- A device says it could not make the video. 'retry': it can be tried again, here or on another device, at no cost.
-- After p_tries failures on devices, when no server can make it either (p_last), the credit comes back: 'refunded'.
-- The word of a customer's device cannot be checked, and by then it has the reel, so:
--  - an account gets this by itself p_free times in 30 days, counted in the ledger, which deleting the reel does not
--    empty. After that the reel is 'held' for a person to look at (it can still be tried again);
--  - a free reel is never given back on a device's word: 'held', it stays there for another device. Otherwise one free
--    reel would be three.
create or replace function public.fail_device_render(p_user_id uuid, p_render_id uuid, p_error text, p_last boolean, p_tries integer default 3, p_free integer default 2)
returns text
language plpgsql security definer set search_path = public as $$
declare
  v_render public.renders%rowtype;
begin
  perform 1 from public.profiles p where p.id = p_user_id for update;
  select * into v_render from public.renders r where r.id = p_render_id and r.user_id = p_user_id and r.status = 'device' for update;
  if not found then return 'retry'; end if;
  update public.renders r set attempts = r.attempts + 1, progress = 0, error = left(p_error, 500) where r.id = p_render_id;
  if not p_last or v_render.attempts + 1 < p_tries then return 'retry'; end if;
  if v_render.charge_type = 'trial' then return 'held'; end if;
  if (select count(*) from public.credit_ledger l where l.user_id = p_user_id and l.reason = 'device_refund' and l.created_at >= now() - interval '30 days') >= p_free then
    return 'held';
  end if;
  if not public.refund_render(p_render_id) then return 'held'; end if;
  update public.credit_ledger l set reason = 'device_refund' where l.user_id = p_user_id and l.ref_id = p_render_id and l.reason = 'refund';
  update public.renders r set status = 'failed', claimed_by = 'device', error = left(p_error, 500) where r.id = p_render_id;
  return 'refunded';
end;
$$;

-- Deletes a reel with everything that belongs to it. Refused (REEL_BUSY) while a job is at work on it: the credit is
-- taken and the reel is minutes away. A reel that was paid for and never made (its server stopped between the charge
-- and the job) gives its credit back first. False: no such reel.
create or replace function public.delete_project(p_user_id uuid, p_project_id uuid)
returns boolean
language plpgsql security definer set search_path = public as $$
declare
  v_stage text;
  v_charge jsonb;
begin
  perform 1 from public.profiles where id = p_user_id for update;
  -- locked: no job can be added to it from here on
  select stage, charge into v_stage, v_charge from public.projects where id = p_project_id and user_id = p_user_id for update;
  if not found then return false; end if;
  if exists (select 1 from public.jobs where project_id = p_project_id and status in ('queued', 'running')) then
    raise exception 'REEL_BUSY' using errcode = 'P0001';
  end if;
  if v_stage = 'script' and v_charge is not null then perform public.refund_reel(p_user_id, p_project_id); end if;
  delete from public.projects where id = p_project_id;
  return true;
end;
$$;
revoke all on function public.delete_project(uuid, uuid) from public, anon, authenticated;
grant execute on function public.delete_project(uuid, uuid) to service_role;
