-- Series documents (A15, src/lib/canon): the canon a user's series keeps between reels: characters with fixed looks
-- and voices, places, running jokes and the episode list, as one JSON document per series. The app validates every
-- document on read and write (src/lib/canon/loader.ts readSeries), so the column is plain jsonb.
-- Read and written with the signed-in user's client: row-level security keeps each user to their own rows.
-- Not applied yet.

create table if not exists public.series_docs (
  user_id    uuid not null references auth.users (id) on delete cascade,
  -- the series id inside the document (readSeries makes it a safe slug)
  id         text not null check (char_length(id) between 1 and 40),
  doc        jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id),
  -- a series document is small (≤ 12 characters, 12 places, 12 jokes, 200 episodes)
  constraint series_docs_size check (pg_column_size(doc) < 262144)
);
create index if not exists series_docs_user_updated_idx on public.series_docs (user_id, updated_at desc);
alter table public.series_docs enable row level security;

create policy "series_docs_select_own" on public.series_docs for select using (auth.uid() = user_id);
create policy "series_docs_insert_own" on public.series_docs for insert with check (auth.uid() = user_id);
create policy "series_docs_update_own" on public.series_docs for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "series_docs_delete_own" on public.series_docs for delete using (auth.uid() = user_id);
