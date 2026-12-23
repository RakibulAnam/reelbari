-- "Make it again" runs as a background job (kind 'again'), like the first make: a closed tab or a restart loses nothing.
-- Also in supabase/schema.sql.
alter table public.jobs drop constraint if exists jobs_kind_check;
alter table public.jobs add constraint jobs_kind_check check (kind in ('make', 'voice', 'again'));
