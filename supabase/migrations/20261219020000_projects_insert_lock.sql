-- Round-2 audit (2026-12-19): projects are inserted by the server only, and paid downloads are limited.
-- 1. A signed-in user could INSERT a project row through PostgREST with their own charge/stage/versions/timeline,
--    then download it through start_paid_render without a credit being taken. POST /api/generate now inserts with
--    the service role, so users need no INSERT grant at all.
-- 2. start_paid_render returns the existing render of a version that is queued, rendering or made, allows at most 3
--    renders in flight per account and 40 a day (the route answers 429 for RENDER_BUSY / RENDER_LIMIT).
-- Also in supabase/schema.sql.

drop policy if exists "projects_insert_own" on public.projects;
revoke insert on public.projects from authenticated, anon;

-- A download of a reel that was already paid for when it was generated: a render row, no charge.
create or replace function public.start_paid_render(p_user_id uuid, p_project_id uuid, p_version integer)
returns table (render_id uuid, charge_type text, watermark boolean, credits_left integer)
language plpgsql security definer set search_path = public as $$
declare
  v_profile public.profiles%rowtype;
  v_charge text;
  v_render_id uuid;
  v_watermark boolean;
begin
  -- one account's render requests are serialised, so the limits below cannot be raced
  perform pg_advisory_xact_lock(hashtext('renders:' || p_user_id::text));
  select * into v_profile from public.profiles where id = p_user_id;
  select charge->>'type' into v_charge from public.projects where id = p_project_id and user_id = p_user_id;
  if v_charge is null then raise exception 'NOT_CHARGED' using errcode = 'P0001'; end if;
  -- this version is already queued, rendering or made: the same render, not a second full render
  select r.id into v_render_id from public.renders r
   where r.project_id = p_project_id and r.user_id = p_user_id and r.version is not distinct from p_version
     and r.status in ('queued', 'rendering', 'uploading', 'done')
   order by r.created_at desc limit 1;
  if v_render_id is not null then
    return query select r.id, r.charge_type, r.watermark, v_profile.credits from public.renders r where r.id = v_render_id;
    return;
  end if;
  -- the shared queue is protected from one account: a few at a time, and a daily ceiling
  if (select count(*) from public.renders where user_id = p_user_id and status in ('queued', 'rendering', 'uploading')) >= 3 then
    raise exception 'RENDER_BUSY' using errcode = 'P0001';
  end if;
  if (select count(*) from public.renders where user_id = p_user_id and created_at >= now() - interval '24 hours') >= 40 then
    raise exception 'RENDER_LIMIT' using errcode = 'P0001';
  end if;
  v_watermark := (v_charge = 'trial' or v_profile.plan = 'free');
  insert into public.renders (project_id, user_id, charge_type, watermark, version)
  values (p_project_id, p_user_id, v_charge, v_watermark, p_version) returning id into v_render_id;
  return query select v_render_id, v_charge, v_watermark, v_profile.credits;
end;
$$;
revoke all on function public.start_paid_render(uuid, uuid, integer) from public, anon, authenticated;
grant execute on function public.start_paid_render(uuid, uuid, integer) to service_role;
