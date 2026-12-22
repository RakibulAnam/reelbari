-- The stock of ready scripts (docs/RENDERING_AND_LAUNCH.md 5g to 5i). Also in supabase/schema.sql.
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
