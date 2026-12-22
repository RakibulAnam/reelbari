-- A finished video is kept for one day, then its file is deleted (owner's rule, 2026-12-22). Also in schema.sql.
-- Only the MP4 goes: the script, the project and the voice files stay. Apply BEFORE deploying the app code of this date.
alter table public.renders add column if not exists expires_at timestamptz;
alter table public.renders drop constraint if exists renders_status_check;
alter table public.renders add constraint renders_status_check
  check (status in ('queued', 'rendering', 'uploading', 'done', 'failed', 'expired'));
-- videos finished before this rule: a day from their last change
update public.renders set expires_at = updated_at + interval '24 hours' where status = 'done' and expires_at is null;

-- The video files that are a day old, oldest first. Read from storage itself, so a file whose render row is gone
-- (a dropped version, a deleted project or account) is found too. The app deletes them through the Storage API:
-- deleting the row in storage.objects alone would leave the file behind.
create or replace function public.expired_video_files(p_limit integer default 100)
returns table (path text)
language sql security definer set search_path = public as $$
  select o.name from storage.objects o
   where o.bucket_id = 'renders' and coalesce(o.updated_at, o.created_at) < now() - interval '24 hours'
   order by coalesce(o.updated_at, o.created_at)
   limit least(greatest(p_limit, 1), 1000);
$$;
revoke all on function public.expired_video_files(integer) from public, anon, authenticated;
grant execute on function public.expired_video_files(integer) to service_role;

-- Marks finished renders whose day is over: no link is given out any more.
create or replace function public.expire_renders()
returns integer
language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  update public.renders set status = 'expired', video_url = null
   where status = 'done' and expires_at <= now();
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.expire_renders() from public, anon, authenticated;
grant execute on function public.expire_renders() to service_role;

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
  -- this version's video was made and its day is over. Making it again for free is not promised, so it is refused
  if exists (select 1 from public.renders r where r.project_id = p_project_id and r.user_id = p_user_id
              and r.version is not distinct from p_version
              and (r.status = 'expired' or (r.status = 'done' and r.expires_at <= now()))) then
    raise exception 'VIDEO_EXPIRED' using errcode = 'P0001';
  end if;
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
