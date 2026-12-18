-- The freshness engine's page memory (src/lib/freshness, MASTER §4): the look signature of each page's last 30
-- reels, so a new reel can be steered away from palettes, lights and opening framings the page showed lately.
-- One row per reel per page (a new version of a reel replaces its row); the app prunes rows beyond the newest 30.
-- Server-only, like ai_calls: the app reads and writes it with the service-role client. Not applied yet.

create table if not exists public.reel_looks (
  id         bigint generated always as identity primary key,
  -- whose page: the account id (text, so a channel or brand page can use its own key later)
  page       text not null,
  -- which reel (src/lib/freshness/signature.ts reelKey): stable across versions of one reel
  reel_key   text not null,
  -- the merged look signature (ReelLook): palette, light presets, hook, camera, props, layout, cast looks
  sig        jsonb not null,
  created_at timestamptz not null default now(),
  unique (page, reel_key)
);
create index if not exists reel_looks_page_idx on public.reel_looks (page, created_at desc);
alter table public.reel_looks enable row level security;
revoke all on public.reel_looks from anon, authenticated;
