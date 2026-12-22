-- Videos made on the customer's device, and long work as background jobs (2026-12-22). Also in supabase/schema.sql.
-- Apply this BEFORE deploying the app code of the same date.
-- 1. renders.status 'device': the video is being made (or waits to be made) on the customer's own phone or computer.
--    Render workers never take it (claim_render looks at 'queued' and 'rendering' only).
-- 2. start_render: one door for a download, on the device or on our server. A version that is already begun is the
--    same render, moved to the place asked for, so trying again or changing devices never costs a second credit.
-- 3. refund_render: a reel paid for when it was generated gets that charge back, once, and only if no version of it
--    was ever made. Before, the credit came back while the reel stayed "paid", so it could be made again for nothing.
-- 4. fail_device_render: what happens when a device could not make the video.
-- 5. jobs: approving a script and recording its voices run in the background, survive a closed tab and a restart.

-- 6. charge_reel writes the reason 'reel', which the ledger's own check refused: every paid reel would have failed.
alter table public.credit_ledger drop constraint if exists credit_ledger_reason_check;
alter table public.credit_ledger add constraint credit_ledger_reason_check
  check (reason in ('purchase', 'render', 'reel', 'refund', 'trial', 'trial_refund', 'admin'));

alter table public.renders drop constraint if exists renders_status_check;
alter table public.renders add constraint renders_status_check
  check (status in ('queued', 'rendering', 'uploading', 'done', 'failed', 'expired', 'device'));

create or replace function public.start_render(p_user_id uuid, p_project_id uuid, p_version integer, p_device boolean)
returns table (render_id uuid, charge_type text, watermark boolean, credits_left integer, status text)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare
  v_profile public.profiles%rowtype;
  v_render public.renders%rowtype;
  v_charge text;
  v_render_id uuid;
begin
  -- one account's render requests are serialised, so the limits below cannot be raced
  perform pg_advisory_xact_lock(hashtext('renders:' || p_user_id::text));
  select * into v_profile from public.profiles p where p.id = p_user_id;
  if not found then raise exception 'PROFILE_NOT_FOUND' using errcode = 'P0002'; end if;
  if not exists (select 1 from public.projects p where p.id = p_project_id and p.user_id = p_user_id) then
    raise exception 'PROJECT_NOT_FOUND' using errcode = 'P0002';
  end if;
  select p.charge->>'type' into v_charge from public.projects p where p.id = p_project_id;
  -- this version's video was made and its day is over. Making it again for free is not promised, so it is refused
  if v_charge is not null and exists (select 1 from public.renders r where r.project_id = p_project_id and r.user_id = p_user_id
              and r.version is not distinct from p_version
              and (r.status = 'expired' or (r.status = 'done' and r.expires_at <= now()))) then
    raise exception 'VIDEO_EXPIRED' using errcode = 'P0001';
  end if;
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
    -- the shared queue is protected from one account: a few at a time, and a daily ceiling
    if not p_device and (select count(*) from public.renders r where r.user_id = p_user_id and r.status in ('queued', 'rendering', 'uploading')) >= 3 then
      raise exception 'RENDER_BUSY' using errcode = 'P0001';
    end if;
    if (select count(*) from public.renders r where r.user_id = p_user_id and r.created_at >= now() - interval '24 hours') >= 40 then
      raise exception 'RENDER_LIMIT' using errcode = 'P0001';
    end if;
    if v_charge is not null then
      insert into public.renders (project_id, user_id, charge_type, watermark, version, status)
      values (p_project_id, p_user_id, v_charge, v_charge = 'trial' or v_profile.plan = 'free', p_version, case when p_device then 'device' else 'queued' end)
      returning id into v_render_id;
    else
      -- a reel from before charging at generation, or one whose charge was given back: paid for now
      select c.render_id into v_render_id from public.consume_render_credit(p_user_id, p_project_id) c;
      update public.renders r set version = p_version, status = case when p_device then 'device' else 'queued' end where r.id = v_render_id;
    end if;
  end if;
  return query select r.id, r.charge_type, r.watermark, (select p.credits from public.profiles p where p.id = p_user_id), r.status
    from public.renders r where r.id = v_render_id;
end;
$$;
revoke all on function public.start_render(uuid, uuid, integer, boolean) from public, anon, authenticated;
grant execute on function public.start_render(uuid, uuid, integer, boolean) to service_role;

create or replace function public.refund_render(p_render_id uuid)
returns boolean
language plpgsql security definer set search_path = public as $$
declare
  v_render public.renders%rowtype;
  v_charge jsonb;
begin
  select * into v_render from public.renders r where r.id = p_render_id for update;
  if not found or v_render.refunded then return false; end if;
  select p.charge into v_charge from public.projects p where p.id = v_render.project_id for update;
  if v_charge is not null then
    -- paid for as a reel: the charge comes back only when no version of it was ever made
    if exists (select 1 from public.renders r where r.project_id = v_render.project_id and r.status in ('done', 'expired')) then return false; end if;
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
revoke all on function public.refund_render(uuid) from public, anon, authenticated;
grant execute on function public.refund_render(uuid) to service_role;

-- A device says it could not make the video. 'retry': it can be tried again, here or on another device, at no cost.
-- After p_tries failures on devices, when no server can make it either (p_last), the reel cannot be made: 'refunded'.
-- The word of a customer's device cannot be checked, so an account gets this by itself p_free times in 30 days; after
-- that the reel is 'held' for a person to look at (it can still be tried again).
create or replace function public.fail_device_render(p_user_id uuid, p_render_id uuid, p_error text, p_last boolean, p_tries integer default 3, p_free integer default 2)
returns text
language plpgsql security definer set search_path = public as $$
declare
  v_render public.renders%rowtype;
begin
  select * into v_render from public.renders r where r.id = p_render_id and r.user_id = p_user_id and r.status = 'device' for update;
  if not found then return 'retry'; end if;
  update public.renders r set attempts = r.attempts + 1, progress = 0, error = left(p_error, 500) where r.id = p_render_id;
  if not p_last or v_render.attempts + 1 < p_tries then return 'retry'; end if;
  if (select count(*) from public.renders r where r.user_id = p_user_id and r.status = 'failed' and r.claimed_by = 'device' and r.updated_at >= now() - interval '30 days') >= p_free then
    return 'held';
  end if;
  if not public.refund_render(p_render_id) then return 'held'; end if;
  update public.renders r set status = 'failed', claimed_by = 'device', error = left(p_error, 500) where r.id = p_render_id;
  return 'refunded';
end;
$$;
revoke all on function public.fail_device_render(uuid, uuid, text, boolean, integer, integer) from public, anon, authenticated;
grant execute on function public.fail_device_render(uuid, uuid, text, boolean, integer, integer) to service_role;

-- ───────────── background jobs ─────────────
-- 'make': an approved script becomes a staged reel, then its voices. 'voice': the voices of a reel (a new version).
-- `data` keeps what is already done (voiced lines), so a job that starts again does not pay for it twice.
create table if not exists public.jobs (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles (id) on delete cascade,
  project_id    uuid not null references public.projects (id) on delete cascade,
  kind          text not null check (kind in ('make', 'voice')),
  -- 'waiting': stopped until run_after (the day's voice limit), nothing is lost
  status        text not null default 'queued' check (status in ('queued', 'running', 'waiting', 'done', 'failed')),
  step          text not null default '',
  progress      numeric(5, 4) not null default 0,
  error         text,
  data          jsonb not null default '{}'::jsonb,
  attempts      integer not null default 0,
  run_after     timestamptz not null default now(),
  claimed_by    text,
  heartbeat_at  timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists jobs_queue_idx on public.jobs (run_after) where status in ('queued', 'running', 'waiting');
create index if not exists jobs_project_idx on public.jobs (project_id, created_at desc);
-- one piece of work at a time on a reel: a second press of the button finds the first one's job
create unique index if not exists jobs_one_active on public.jobs (project_id) where status in ('queued', 'running', 'waiting');
alter table public.jobs enable row level security;
revoke all on public.jobs from anon, authenticated;
drop trigger if exists jobs_touch on public.jobs;
create trigger jobs_touch before update on public.jobs for each row execute function public.touch_updated_at();

-- One job per claim, safe with any number of servers. A running job that has been silent for two minutes lost its
-- server (a restart, a crash) and is taken again.
create or replace function public.claim_job(p_worker text)
returns setof public.jobs
language sql security definer set search_path = public as $$
  update public.jobs j
     set status = 'running', claimed_by = p_worker, heartbeat_at = now(), attempts = j.attempts + 1
   where j.id = (
     select q.id from public.jobs q
      where (q.status in ('queued', 'waiting') and q.run_after <= now())
         or (q.status = 'running' and q.heartbeat_at < now() - interval '2 minutes')
      order by q.run_after, q.created_at
      for update skip locked
      limit 1)
  returning j.*;
$$;
revoke all on function public.claim_job(text) from public, anon, authenticated;
grant execute on function public.claim_job(text) to service_role;
