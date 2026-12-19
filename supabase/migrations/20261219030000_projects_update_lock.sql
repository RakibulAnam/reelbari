-- Round-3 audit (2026-12-19): projects are updated by the server only.
-- Signed-in users still had a column UPDATE grant on projects(title, prompt, updated_at), although no client code
-- writes projects (every write is a server route with the service role). `prompt` is trusted server-side: it decides
-- whether a starter (fallback) draft may be approved (approvalBlock) and is the topic of rewrite and regenerate, so
-- a PATCH straight through PostgREST could skip the starter-draft gate or swap in an unchecked topic.
-- Also in supabase/schema.sql.

drop policy if exists "projects_update_own" on public.projects;
revoke update on public.projects from authenticated, anon;
revoke update (title, prompt, updated_at, timeline) on public.projects from authenticated, anon;
