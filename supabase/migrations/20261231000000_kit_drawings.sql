-- The growing kit of the toon style: what a story needed and the pen could not draw, drawn once by an AI and used again by every
-- later story (src/lib/toon/kit). Only the server reads and writes it. Also in supabase/schema.sql.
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
