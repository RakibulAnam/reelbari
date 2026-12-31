-- ════════════════════════════════════════════════════════════════════
--  Reelbari — Supabase schema (idempotent: safe to run repeatedly)
--  Run in Supabase SQL Editor, or: supabase db push (after copying to
--  supabase/migrations/<timestamp>_init.sql), or psql "$DATABASE_URL" -f supabase/schema.sql
-- ════════════════════════════════════════════════════════════════════

create extension if not exists pgcrypto;

-- ───────────────────────── Tables ─────────────────────────

create table if not exists public.profiles (
  id               uuid primary key references auth.users (id) on delete cascade,
  email            text,
  full_name        text,
  plan             text not null default 'free'
                   check (plan in ('free', 'starter', 'creator', 'agency')),
  credits          integer not null default 0 check (credits >= 0),
  free_trial_used  boolean not null default false,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create table if not exists public.projects (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles (id) on delete cascade,
  title         text not null default 'Untitled video',
  prompt        text not null default '',
  template      text not null check (template in
                ('3DDataExplainer', '3DMapStoryteller', '3DTypographyHook', '3DTimelineHistory', '3DComparisonVS', '2DCartoonExplainer', '3DToonStory', '2DSketchbook', '3DChatStory', '3DTop5', '3DPopInfographic', '2DTwoPaths', 'toonWorld', 'flatCartoon', 'notebookDoodle', 'spotlightStage', 'streetDebate', 'bouncyToon', 'voxelCraft', 'blockAvatar', 'stickman', 'clayPop', 'clay', 'lightShadow', 'nakshiKantha', 'rubberHose', 'halftoneComic', 'retro3d')),
  aspect_ratio  text not null default '9:16' check (aspect_ratio in ('9:16', '16:9')),
  language      text not null default 'bn' check (language in ('bn', 'en')),
  timeline      jsonb not null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
-- Keep the template list current on databases created before new templates were added.
alter table public.projects drop constraint if exists projects_template_check;
alter table public.projects add constraint projects_template_check check (template in
  ('3DDataExplainer', '3DMapStoryteller', '3DTypographyHook', '3DTimelineHistory', '3DComparisonVS', '2DCartoonExplainer', '3DToonStory', '2DSketchbook', '3DChatStory', '3DTop5', '3DPopInfographic', '2DTwoPaths', 'toonWorld', 'flatCartoon', 'notebookDoodle', 'spotlightStage', 'streetDebate', 'bouncyToon', 'voxelCraft', 'blockAvatar', 'stickman', 'clayPop', 'clay', 'lightShadow', 'nakshiKantha', 'rubberHose', 'halftoneComic', 'retro3d'));
create index if not exists projects_user_idx on public.projects (user_id, updated_at desc);
-- Flow: a new project is a script draft ('script') until the user approves it ('approved') and it becomes a reel.
alter table public.projects add column if not exists stage text not null default 'approved';
alter table public.projects drop constraint if exists projects_stage_check;
alter table public.projects add constraint projects_stage_check check (stage in ('script', 'approved'));
alter table public.projects add column if not exists rewrites int not null default 0;

create table if not exists public.renders (
  id            uuid primary key default gen_random_uuid(),
  project_id    uuid not null references public.projects (id) on delete cascade,
  user_id       uuid not null references public.profiles (id) on delete cascade,
  status        text not null default 'queued'
                check (status in ('queued', 'rendering', 'uploading', 'done', 'failed')),
  progress      numeric(5, 4) not null default 0,
  charge_type   text not null check (charge_type in ('credit', 'trial')),
  watermark     boolean not null default false,
  refunded      boolean not null default false,
  video_url     text,
  storage_path  text,
  error         text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists renders_user_idx on public.renders (user_id, created_at desc);

create table if not exists public.payments (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references public.profiles (id) on delete cascade,
  pack_id         text not null check (pack_id in ('starter', 'creator', 'agency')),
  amount_bdt      numeric(10, 2) not null check (amount_bdt > 0),
  credits         integer not null check (credits > 0),
  provider        text not null check (provider in ('uddoktapay', 'mock')),
  invoice_id      text unique,
  status          text not null default 'pending' check (status in ('pending', 'completed', 'failed')),
  payment_method  text,
  transaction_id  text,
  raw             jsonb,
  created_at      timestamptz not null default now(),
  completed_at    timestamptz
);
create index if not exists payments_user_idx on public.payments (user_id, created_at desc);

create table if not exists public.credit_ledger (
  id          bigserial primary key,
  user_id     uuid not null references public.profiles (id) on delete cascade,
  delta       integer not null,
  reason      text not null check (reason in ('purchase', 'render', 'refund', 'trial', 'trial_refund', 'admin')),
  ref_id      uuid,
  created_at  timestamptz not null default now()
);
create index if not exists credit_ledger_user_idx on public.credit_ledger (user_id, created_at desc);

-- ───────────────────────── updated_at triggers ─────────────────────────

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists profiles_touch on public.profiles;
create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();
drop trigger if exists projects_touch on public.projects;
create trigger projects_touch before update on public.projects
  for each row execute function public.touch_updated_at();
drop trigger if exists renders_touch on public.renders;
create trigger renders_touch before update on public.renders
  for each row execute function public.touch_updated_at();

-- ───────────────────────── New-user profile ─────────────────────────

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Backfill profiles for users created before this schema existed.
insert into public.profiles (id, email, full_name)
select u.id, u.email, split_part(u.email, '@', 1) from auth.users u
on conflict (id) do nothing;

-- ───────────────────────── Row Level Security ─────────────────────────

alter table public.profiles      enable row level security;
alter table public.projects      enable row level security;
alter table public.renders       enable row level security;
alter table public.payments      enable row level security;
alter table public.credit_ledger enable row level security;

-- profiles: owners can read; only full_name is user-editable (credits/plan are server-only).
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);

revoke update on public.profiles from authenticated, anon;
grant update (full_name) on public.profiles to authenticated;
drop policy if exists "profiles_update_own_name" on public.profiles;
create policy "profiles_update_own_name" on public.profiles
  for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

-- projects: full CRUD for the owner.
drop policy if exists "projects_select_own" on public.projects;
create policy "projects_select_own" on public.projects
  for select to authenticated using ((select auth.uid()) = user_id);
-- New projects are created by the server only (POST /api/generate uses the service role): a row inserted straight
-- through PostgREST could otherwise carry its own charge, stage, versions or timeline and skip charge_reel.
drop policy if exists "projects_insert_own" on public.projects;
revoke insert on public.projects from authenticated, anon;
-- Every column is server-owned: stage and rewrites (approve / rewrite routes), the timeline (PATCH
-- /api/projects/[id], where checkEdit keeps audio and sound URLs server-made, so a client can never point the render
-- worker at an arbitrary URL), and the prompt, which the server trusts (it decides whether a starter draft may be
-- approved and is the topic of every rewrite), so it is never changed after /api/generate checked it. Every write
-- goes through a server route with the service role; signed-in users have no UPDATE on projects at all.
drop policy if exists "projects_update_own" on public.projects;
revoke update on public.projects from authenticated, anon;
revoke update (title, prompt, updated_at, timeline) on public.projects from authenticated, anon;
drop policy if exists "projects_delete_own" on public.projects;
-- deleting too (delete_project below): a reel that is being made is not deleted under its worker, with its credit
revoke delete on public.projects from authenticated, anon;

-- renders / payments / ledger: read-only for owners; writes happen via service role + RPCs.
drop policy if exists "renders_select_own" on public.renders;
create policy "renders_select_own" on public.renders
  for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "payments_select_own" on public.payments;
create policy "payments_select_own" on public.payments
  for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "ledger_select_own" on public.credit_ledger;
create policy "ledger_select_own" on public.credit_ledger
  for select to authenticated using ((select auth.uid()) = user_id);

-- ───────────────────────── Atomic credit RPCs (service role only) ─────────────────────────

-- Reserve one render: spends 1 credit, or the one-time free trial (watermarked, ≤15s).
-- Row lock on the profile makes concurrent exports safe (no double spend).
create or replace function public.consume_render_credit(p_user_id uuid, p_project_id uuid)
returns table (render_id uuid, charge_type text, watermark boolean, credits_left integer)
language plpgsql security definer set search_path = public as $$
declare
  v_profile public.profiles%rowtype;
  v_render_id uuid;
  v_charge text;
  v_watermark boolean;
begin
  select * into v_profile from public.profiles where id = p_user_id for update;
  if not found then
    raise exception 'PROFILE_NOT_FOUND' using errcode = 'P0002';
  end if;

  if not exists (select 1 from public.projects where id = p_project_id and user_id = p_user_id) then
    raise exception 'PROJECT_NOT_FOUND' using errcode = 'P0002';
  end if;

  if v_profile.credits >= 1 then
    update public.profiles set credits = credits - 1 where id = p_user_id;
    v_charge := 'credit';
    v_watermark := (v_profile.plan = 'free');
  elsif not v_profile.free_trial_used then
    update public.profiles set free_trial_used = true where id = p_user_id;
    v_charge := 'trial';
    v_watermark := true;
  else
    raise exception 'INSUFFICIENT_CREDITS' using errcode = 'P0001';
  end if;

  insert into public.renders (project_id, user_id, charge_type, watermark)
  values (p_project_id, p_user_id, v_charge, v_watermark)
  returning id into v_render_id;

  insert into public.credit_ledger (user_id, delta, reason, ref_id)
  values (p_user_id, case when v_charge = 'credit' then -1 else 0 end,
          case when v_charge = 'credit' then 'render' else 'trial' end, v_render_id);

  return query
    select v_render_id, v_charge, v_watermark,
           (select p.credits from public.profiles p where p.id = p_user_id);
end;
$$;

-- Refund a failed render exactly once.
create or replace function public.refund_render(p_render_id uuid)
returns boolean
language plpgsql security definer set search_path = public as $$
declare
  v_render public.renders%rowtype;
begin
  select * into v_render from public.renders where id = p_render_id for update;
  if not found or v_render.refunded then
    return false;
  end if;

  if v_render.charge_type = 'credit' then
    update public.profiles set credits = credits + 1 where id = v_render.user_id;
    insert into public.credit_ledger (user_id, delta, reason, ref_id)
    values (v_render.user_id, 1, 'refund', p_render_id);
  else
    update public.profiles set free_trial_used = false where id = v_render.user_id;
    insert into public.credit_ledger (user_id, delta, reason, ref_id)
    values (v_render.user_id, 0, 'trial_refund', p_render_id);
  end if;

  update public.renders set refunded = true where id = p_render_id;
  return true;
end;
$$;

-- Idempotently complete a payment: adds credits and upgrades plan (never downgrades).
-- Returns true only the first time the payment transitions to completed.
create or replace function public.complete_payment(
  p_payment_id uuid,
  p_transaction_id text,
  p_payment_method text,
  p_raw jsonb
)
returns boolean
language plpgsql security definer set search_path = public as $$
declare
  v_payment public.payments%rowtype;
  v_rank_new int;
  v_rank_old int;
  v_old_plan text;
begin
  select * into v_payment from public.payments where id = p_payment_id for update;
  if not found then
    raise exception 'PAYMENT_NOT_FOUND' using errcode = 'P0002';
  end if;
  if v_payment.status = 'completed' then
    return false;
  end if;

  update public.payments
     set status = 'completed',
         transaction_id = p_transaction_id,
         payment_method = p_payment_method,
         raw = p_raw,
         completed_at = now()
   where id = p_payment_id;

  select plan into v_old_plan from public.profiles where id = v_payment.user_id for update;
  v_rank_old := array_position(array['free', 'starter', 'creator', 'agency'], v_old_plan);
  v_rank_new := array_position(array['free', 'starter', 'creator', 'agency'], v_payment.pack_id);

  update public.profiles
     set credits = credits + v_payment.credits,
         plan = case when v_rank_new > v_rank_old then v_payment.pack_id else plan end
   where id = v_payment.user_id;

  insert into public.credit_ledger (user_id, delta, reason, ref_id)
  values (v_payment.user_id, v_payment.credits, 'purchase', p_payment_id);

  return true;
end;
$$;

create or replace function public.fail_payment(p_payment_id uuid, p_raw jsonb)
returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.payments set status = 'failed', raw = p_raw
   where id = p_payment_id and status = 'pending';
end;
$$;

revoke all on function public.consume_render_credit(uuid, uuid) from public, anon, authenticated;
revoke all on function public.refund_render(uuid) from public, anon, authenticated;
revoke all on function public.complete_payment(uuid, text, text, jsonb) from public, anon, authenticated;
revoke all on function public.fail_payment(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.consume_render_credit(uuid, uuid) to service_role;
grant execute on function public.refund_render(uuid) to service_role;
grant execute on function public.complete_payment(uuid, text, text, jsonb) to service_role;
grant execute on function public.fail_payment(uuid, jsonb) to service_role;

-- ───────────────────────── Storage (MP4 renders + TTS audio) ─────────────────────────

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('renders', 'renders', true, 524288000, array['video/mp4']),
  ('audio',   'audio',   true, 20971520,  array['audio/mpeg', 'audio/wav'])
on conflict (id) do update set public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Public buckets serve /storage/v1/object/public/... URLs without any policy. A SELECT policy here would only
-- add LISTING, which would let anyone with the anon key enumerate every user's files, so there is none.
-- (Writes use the service role only.)
drop policy if exists "public_read_renders_audio" on storage.objects;

-- Designed Gemini voices of the reels being made (key: project id | brief), deleted when a reel is done. Server-only.
create table if not exists public.voice_designs (
  key        text primary key,
  voice_id   text not null,
  created_at timestamptz not null default now()
);
alter table public.voice_designs enable row level security;
revoke all on public.voice_designs from anon, authenticated;


-- AI calls per account (analysis, drafts, rewrites), for the daily limit. Server-only.
create table if not exists public.ai_calls (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references auth.users (id) on delete cascade,
  kind       text not null,
  created_at timestamptz not null default now()
);
create index if not exists ai_calls_user_idx on public.ai_calls (user_id, created_at desc);
alter table public.ai_calls enable row level security;
revoke all on public.ai_calls from anon, authenticated;

-- The daily allowance, checked and recorded in one step under a per-account lock, so parallel requests cannot all
-- pass the same count (src/lib/usage.ts). p_kinds: count only these kinds; else every kind except p_exclude.
create or replace function public.spend_ai_call(p_user uuid, p_kind text, p_limit integer, p_kinds text[] default null, p_exclude text[] default null)
returns boolean language plpgsql security definer set search_path = public as $$
declare used integer;
begin
  perform pg_advisory_xact_lock(hashtext('ai_calls:' || p_user::text));
  select count(*) into used from public.ai_calls
   where user_id = p_user and created_at >= now() - interval '24 hours'
     and (p_kinds is null or kind = any (p_kinds))
     and (p_exclude is null or not (kind = any (p_exclude)));
  if used >= p_limit then return false; end if;
  insert into public.ai_calls (user_id, kind) values (p_user, p_kind);
  return true;
end $$;
revoke all on function public.spend_ai_call(uuid, text, integer, text[], text[]) from public, anon, authenticated;
grant execute on function public.spend_ai_call(uuid, text, integer, text[], text[]) to service_role;

-- ───────────── a render queue any number of workers can share ─────────────
-- Renders are heavy (a browser and an encoder per reel), so they are queued in this table and taken by
-- workers: the web server itself, or any number of machines running scripts/render-worker.ts. A worker
-- claims one job at a time; a job whose worker died is taken again; a job fails for good after 3 tries.
alter table public.renders add column if not exists attempts   integer not null default 0;
alter table public.renders add column if not exists claimed_by text;
alter table public.renders add column if not exists claimed_at timestamptz;
create index if not exists renders_queue_idx on public.renders (status, created_at) where status in ('queued', 'rendering');

-- One job per claim, safe with any number of workers. A job that has waited half an hour goes to the front whatever
-- it paid, so a busy day can delay a free reel but never starve it.
create or replace function public.claim_render(p_worker text)
returns table (render_id uuid, project_id uuid, user_id uuid, charge_type text, watermark boolean, attempts integer)
language plpgsql security definer set search_path = public as $$
begin
  return query
  with next as (
    select r.id from public.renders r
    left join public.profiles p on p.id = r.user_id
    where (r.status = 'queued' or (r.status = 'rendering' and r.claimed_at < now() - interval '8 minutes'))
      and r.attempts < 3
    order by
      case
        when r.created_at < now() - interval '30 minutes' then 0
        when r.charge_type = 'trial' then 3
        when p.plan in ('creator', 'agency') then 1
        else 2
      end,
      r.created_at
    for update of r skip locked
    limit 1
  )
  update public.renders r
     set status = 'rendering', progress = 0, claimed_by = p_worker, claimed_at = now(), attempts = r.attempts + 1, updated_at = now()
    from next where r.id = next.id
  returning r.id, r.project_id, r.user_id, r.charge_type, r.watermark, r.attempts;
end $$;

-- how many reels are ahead of this one
create or replace function public.render_queue_position(p_render_id uuid)
returns integer language sql security definer set search_path = public as $$
  select count(*)::int from public.renders r, public.renders me
  where me.id = p_render_id and r.status = 'queued' and r.created_at < me.created_at;
$$;
revoke all on function public.claim_render(text) from public, anon, authenticated;
-- not called by the app; never callable with the anon key (it reads every user's renders)
revoke all on function public.render_queue_position(uuid) from public, anon, authenticated;
grant execute on function public.render_queue_position(uuid) to service_role;

-- ───────────────────────── Reels: charged when generated, with versions ─────────────────────────
-- (2026-12-16) The credit is charged when the video is GENERATED (the script is approved), not at download.
-- A reel may be made again twice from the user's change requests: `versions` holds up to three
-- ({ n, timeline, feedback, scope, created_at, render_id }); `keep` is the one the user chose; 24 hours after the
-- newest version the others are removed (src/lib/versions.ts, src/lib/reels.ts). `charge` is what was taken.
alter table public.projects add column if not exists versions jsonb not null default '[]'::jsonb;
alter table public.projects add column if not exists keep integer;
alter table public.projects add column if not exists charge jsonb;
alter table public.renders add column if not exists version integer;
-- how many versions were ever made: a number is never given twice (renders are found by it), and the two regenerations
-- do not start over when the unchosen versions are removed
alter table public.projects add column if not exists versions_made integer not null default 0;
update public.projects p set versions_made = greatest(
    (select coalesce(max((v->>'n')::integer), 0) from jsonb_array_elements(p.versions) v),
    (select coalesce(max(r.version), 0) from public.renders r where r.project_id = p.id))
 where p.versions_made = 0 and p.versions <> '[]'::jsonb;

-- Takes one credit (or the one-time free trial) for generating a reel. Row lock on the profile: no double spend.
-- Every function here that touches money locks the account's row FIRST, then the reel, then its renders, so two of
-- them never wait for each other.
-- p_free_cap: free reels the whole app may give in one Dhaka day (null = no cap). Refunded ones do not count.
drop function if exists public.charge_reel(uuid, uuid);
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

-- the day's free reels are counted on every free charge
create index if not exists credit_ledger_trials on public.credit_ledger (created_at) where reason in ('trial', 'trial_refund');

-- Gives the charge back when the reel could not be made.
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

revoke all on function public.charge_reel(uuid, uuid, integer) from public, anon, authenticated;
revoke all on function public.refund_reel(uuid, uuid) from public, anon, authenticated;
revoke all on function public.start_paid_render(uuid, uuid, integer) from public, anon, authenticated;
grant execute on function public.charge_reel(uuid, uuid, integer) to service_role;
grant execute on function public.refund_reel(uuid, uuid) to service_role;
grant execute on function public.start_paid_render(uuid, uuid, integer) to service_role;

-- ───────────────────────── Videos are kept for one day ─────────────────────────
-- Only the MP4 goes: the script, the project and the voice files stay.
alter table public.renders add column if not exists expires_at timestamptz;
-- The whole list, once: a shorter one here would be refused by a database that already holds a 'device' render, and
-- nothing below it would be applied. 'device': the video is being made on the customer's own phone or computer.
alter table public.renders drop constraint if exists renders_status_check;
alter table public.renders add constraint renders_status_check
  check (status in ('queued', 'rendering', 'uploading', 'done', 'failed', 'expired', 'device'));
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

-- ───────────────────────── Videos on the customer's device, and background jobs ─────────────────────────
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
  check (reason in ('purchase', 'render', 'reel', 'refund', 'device_refund', 'trial', 'trial_refund', 'admin'));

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
revoke all on function public.refund_render(uuid) from public, anon, authenticated;
grant execute on function public.refund_render(uuid) to service_role;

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
revoke all on function public.fail_device_render(uuid, uuid, text, boolean, integer, integer) from public, anon, authenticated;
grant execute on function public.fail_device_render(uuid, uuid, text, boolean, integer, integer) to service_role;

-- ───────────── background jobs ─────────────
-- 'make': an approved script becomes a staged reel, then its voices. 'voice': the voices of a reel. 'again': a new
-- version from what the user asked to change, then its voices.
-- `data` keeps what is already done (voiced lines), so a job that starts again does not pay for it twice.
create table if not exists public.jobs (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles (id) on delete cascade,
  project_id    uuid not null references public.projects (id) on delete cascade,
  kind          text not null check (kind in ('make', 'voice', 'again')),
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
alter table public.jobs drop constraint if exists jobs_kind_check;
alter table public.jobs add constraint jobs_kind_check check (kind in ('make', 'voice', 'again'));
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

-- ───────────── the stock of ready scripts ─────────────
-- Stories for users without a script (docs/RENDERING_AND_LAUNCH.md 5g to 5i).
-- A user who has no script chooses genres and a length and gets one of these at random: one they have never been
-- shown, those whose reels were made least often first. Different users may get the same script.
-- Server-only: row level security is on and there is no policy, so nobody can read the stock through the API.
create table if not exists public.script_stock (
  id         text primary key check (id ~ '^S(30|70)-[0-9]{3,5}$'),
  seconds    integer not null check (seconds in (30, 70)),
  genres     text[] not null check (cardinality(genres) > 0),
  script     jsonb not null,
  -- how many reels were made from it, by everybody
  reels_made integer not null default 0,
  -- off: kept for the reels made from it, never handed out again
  active     boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists script_stock_pick_idx on public.script_stock (seconds, reels_made) where active;
create index if not exists script_stock_genres_idx on public.script_stock using gin (genres);
alter table public.script_stock enable row level security;
revoke all on public.script_stock from anon, authenticated;
grant select, insert, update, delete on public.script_stock to service_role;
drop trigger if exists script_stock_touch on public.script_stock;
create trigger script_stock_touch before update on public.script_stock for each row execute function public.touch_updated_at();

-- Who was shown which script: never the same one twice.
create table if not exists public.stock_shown (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references auth.users (id) on delete cascade,
  script_id  text not null references public.script_stock (id) on delete cascade,
  shown_at   timestamptz not null default now(),
  -- the draft that holds it now (null again when "another one" took its place, or the draft was deleted)
  project_id uuid references public.projects (id) on delete set null,
  -- when a reel was made from it (counted once)
  counted_at timestamptz,
  unique (user_id, script_id)
);
create index if not exists stock_shown_user_idx on public.stock_shown (user_id, shown_at desc);
create index if not exists stock_shown_script_idx on public.stock_shown (script_id);
create index if not exists stock_shown_project_idx on public.stock_shown (project_id) where project_id is not null;
alter table public.stock_shown enable row level security;
revoke all on public.stock_shown from anon, authenticated;
grant select, insert, update, delete on public.stock_shown to service_role;

-- One script for this user, picked and written down in one step under a per-account lock: two tabs or a double tap
-- never get the same one. Scripts with all the chosen genres first, then those with any of them; no genre chosen: any
-- script. No row: nothing left. A user who picks too often (p_minute, p_day) gets the error STOCK_LIMIT.
create or replace function public.pick_stock(p_user uuid, p_seconds integer, p_genres text[], p_minute integer, p_day integer)
returns table (id text, script jsonb)
language plpgsql security definer set search_path = public as $$
declare
  v_genres text[] := coalesce(p_genres, '{}');
  v_id text;
begin
  perform pg_advisory_xact_lock(hashtext('stock:' || p_user::text));
  if (select count(*) from public.stock_shown h where h.user_id = p_user and h.shown_at > now() - interval '1 minute') >= p_minute
     or (select count(*) from public.stock_shown h where h.user_id = p_user and h.shown_at > now() - interval '24 hours') >= p_day then
    raise exception 'STOCK_LIMIT' using errcode = 'P0001';
  end if;
  select s.id into v_id
    from public.script_stock s
   where s.active and s.seconds = p_seconds
     and (cardinality(v_genres) = 0 or s.genres && v_genres)
     and not exists (select 1 from public.stock_shown h where h.user_id = p_user and h.script_id = s.id)
   order by (s.genres @> v_genres) desc, s.reels_made, random()
   limit 1;
  if v_id is null then return; end if;
  insert into public.stock_shown (user_id, script_id) values (p_user, v_id);
  return query select s.id, s.script from public.script_stock s where s.id = v_id;
end $$;
revoke all on function public.pick_stock(uuid, integer, text[], integer, integer) from public, anon, authenticated;
grant execute on function public.pick_stock(uuid, integer, text[], integer, integer) to service_role;

-- Which draft holds the script now. p_script null: none (a story written live took its place).
create or replace function public.link_stock(p_user uuid, p_project uuid, p_script text)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.stock_shown set project_id = null where user_id = p_user and project_id = p_project and script_id is distinct from p_script;
  if p_script is not null then
    update public.stock_shown set project_id = p_project where user_id = p_user and script_id = p_script;
  end if;
end $$;
revoke all on function public.link_stock(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.link_stock(uuid, uuid, text) to service_role;

-- A reel was made from the draft: its script counts one more, once per draft. A draft of another kind counts nothing.
create or replace function public.count_stock_reel(p_project uuid)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_script text;
begin
  update public.stock_shown set counted_at = now() where project_id = p_project and counted_at is null returning script_id into v_script;
  if v_script is null then return false; end if;
  update public.script_stock set reels_made = reels_made + 1 where id = v_script;
  return true;
end $$;
revoke all on function public.count_stock_reel(uuid) from public, anon, authenticated;
grant execute on function public.count_stock_reel(uuid) to service_role;

-- the growing kit of the toon style (src/lib/toon/kit); only the server reads and writes it
create table if not exists public.kit_drawings (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 32),
  type text not null check (type in ('thing', 'creature', 'scenery', 'sky', 'worn', 'move')),
  aliases text[] not null default '{}',
  bangla text,
  what text not null default '',
  why text,
  drawing jsonb not null,
  status text not null default 'new' check (status in ('new', 'good')),
  uses integer not null default 0,
  score real,
  by text,
  cost real,
  created_at timestamptz not null default now(),
  unique (name, type)
);
alter table public.kit_drawings enable row level security;
revoke all on public.kit_drawings from anon, authenticated;
