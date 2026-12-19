# Reelbari (রিলবাড়ি) — Zero-GPU AI reel generator for Bangladesh

Topic → AI storyboard (SceneTimeline JSON) → live Three.js preview with free editing → credit deduction → 1080p MP4 with Bangla/English voiceover and word-by-word captions.

## Phase 1 · Inception (AI-DLC)

1. **Core flow:** Prompt/topic → template pick → LLM writes a strict `SceneTimeline` JSON (validated with zod, retried with the error fed back) → live `@remotion/player` 3D preview with free editing (autosave) → Edge/OpenAI TTS per scene, with real word-boundary timings → atomic credit deduction (`consume_render_credit` RPC) → headless Remotion + FFmpeg 1080p MP4 → Supabase Storage.
2. **Unit economics:** no GPUs anywhere. Gemini 2.5 Flash / DeepSeek only produce JSON, never code. Edge-TTS is free; OpenAI TTS is Pro only. Rendering is deterministic headless Chrome plus FFmpeg; it needs a GPU (`angle`) to run near real time, and is 12 to 40 times slower on CPU-only SwiftShader (`swangle`). One in-process render queue per server.
3. **Monetization (BDT, one-time):** free trial = 1 watermarked export of up to 15s. Starter ৳249 / 10 credits, Creator ৳599 / 30 credits ("Most Popular — Save 20%"), Agency ৳1,299 / 75 credits. Payment is UddoktaPay (bKash, Nagad, Rocket, Upay), with a local mock mode. Credits are granted idempotently via `complete_payment`. The plan only goes up, which removes the watermark.
4. **Guardrails:** RLS on every table. Credits, plan and payments can be written only by the service role. Webhooks are authenticated by header and re-verified server to server, with an amount check. Failed renders are refunded automatically. Audio URLs are server-owned and can't be injected by the client.

## Project layout

```
supabase/schema.sql            Tables, RLS, credit/payment RPCs, storage buckets
src/remotion/                  Video engine (relative imports only — bundled by Remotion)
  schema.ts                    SceneTimeline zod contract + template/voice catalog
  meta.ts                      React-free duration/dimension helpers (used by server)
  MainVideo.tsx                Scene sequencing, audio, captions, watermark
  templates/                   DataExplainer · MapStoryteller · TypographyHook · TimelineHistory · ComparisonVS
  components/                  Canvas-texture text (correct Bangla shaping), camera rig, particles, overlays
  samples.ts / Root.tsx        Sample timelines + one composition per template
src/lib/                       env, llm (OpenAI-compatible), tts (Edge + OpenAI), payments, render queue, supabase clients
src/app/api/                   generate · projects/[id] · tts · render · render/[id] · checkout · webhooks/payment · payment/mock-complete
src/app/                       landing, login, dashboard, studio/new, studio/[id] editor, pricing, payment pages
scripts/render-sample.ts       Offline end-to-end MP4 render of all templates
public/fonts/                  Self-hosted Hind Siliguri (OFL) — Bengali + Latin
```

## Phase 3 · Operations

### 1. Install

```bash
npm install
```

### 2. Configure

```bash
cp .env.example .env
```

Fill in the Supabase URL, anon key and service-role key. `LLM_API_KEY` is optional: without it, an offline demo storyboard is used. `UDDOKTAPAY_*` is optional: without it, mock payments are used.

### 3. Create the database

Paste `supabase/schema.sql` into the Supabase dashboard's SQL Editor and run it. The script is idempotent. Or with the CLI:

```bash
npx supabase link --project-ref YOUR_PROJECT_REF
```

```bash
mkdir -p supabase/migrations && cp supabase/schema.sql supabase/migrations/20260101000000_init.sql && npx supabase db push
```

For local testing, in Supabase Auth → Providers → Email you can turn off "Confirm email" to sign up instantly. Add `http://localhost:3000/auth/callback` to Auth → URL Configuration → Redirect URLs.

**Google sign-in** (the main button on the sign-in sheet):

1. In Google Cloud Console → APIs & Services → Credentials, create an OAuth client ID of type "Web application".
2. Set its authorised redirect URI to `https://YOUR_PROJECT_REF.supabase.co/auth/v1/callback`.
3. In Supabase Auth → Providers → Google, turn it on and paste the client ID and secret.

The app sends users back to `/auth/callback?next=…`, so a reel someone set up before signing in is generated straight after Google returns them. Email and password and the magic link keep working as the secondary option.

### 4. Offline render test (no keys needed)

```bash
npm run render:sample
```

This writes `out/<template>.mp4` for all 5 templates. To render a single template as a watermarked 15s trial:

```bash
npm run render:sample -- 3DTypographyHook --trial
```

The landing-page videos in `public/showcase/` are real renders from the engine. Regenerate them after changing a template or the samples:

```bash
npm run showcase
```

To open the visual composition editor:

```bash
npm run remotion:studio
```

### 5. Run the app

```bash
npm run dev
```

## Self-verification checklist

`npm run check` runs the type check and every `check:*` script (CI runs the same, with check:voice offline). There is
deliberately no ESLint step: the project relies on `tsc --strict` and the check scripts, and `next build` only type-checks.
Adding `eslint` + `eslint-config-next` (`next/core-web-vitals`, for the React hooks rules) is the one gap to close if the
studio and player client code grows further.

- [ ] `npm run build` passes (type check + production build).
- [ ] `npm run render:sample` produces 5 MP4s at 1080×1920 or 1920×1080, and Bangla text renders with correct conjuncts.
- [ ] Sign up → the `profiles` row is created automatically with `credits = 0` and `free_trial_used = false`.
- [ ] `/studio/new` → Generate → the editor opens with a live 3D preview. Editing headline, data or colors updates the preview instantly and autosaves.
- [ ] "Generate voiceover" → MP3s appear in the `audio` bucket, and captions highlight word by word in sync.
- [ ] Export with 0 credits → uses the free trial: 15s cap and a "Made with …" watermark. A second export returns HTTP 402.
- [ ] `/pricing` → Pay (mock) → Simulate bKash → credits +10/+30/+75 and the plan is upgraded. Repeating the same payment does not double-credit.
- [ ] Export with credits → 1 credit deducted, no watermark, MP4 downloadable from the dashboard.
- [ ] A forced render failure (e.g. stop the server mid-render, then retry) leaves a `failed` render, and `refund_render` restores the credit.
- [ ] Live payments: `PAYMENT_MODE=live` with UddoktaPay sandbox keys. Checkout redirects to the bKash sandbox, and `/payment/success?invoice_id=…` verifies and credits. A webhook without a valid `RT-UDDOKTAPAY-API-KEY` returns 401.

### Webhook test (live mode)

```bash
curl -X POST http://localhost:3000/api/webhooks/payment -H "content-type: application/json" -H "RT-UDDOKTAPAY-API-KEY: $UDDOKTAPAY_API_KEY" -d '{"invoice_id":"YOUR_INVOICE_ID"}'
```

## Deployment notes

- Rendering needs a Node server that can launch Chrome, such as a VPS, Railway, Render or Fly.io. Serverless functions like Vercel can't run it. For heavy load, move `runRenderJob` into a separate worker, or use `@remotion/lambda`.
- Render on a host with a GPU for production (`REMOTION_GL=angle`, or `egl`/`vulkan` on a Linux GPU host). Without one the app falls back to `swangle` (CPU SwiftShader) on Linux, which is slow for every style: measured on a 4 s clip of a real reel, about 12 s of render per video second for the 2D styles (a 60 s reel takes about 12 minutes) and about 40 s per video second for Toon World (about 40 minutes), against 0.7 to 1.5 s on a GPU. The renderer logs a warning when it runs on SwiftShader. See docs/kit-research/BENCH.md.
- Remotion is free for individuals and companies of up to 3 people. Larger companies need a company license (https://remotion.dev/license).
- Edge TTS uses Microsoft's public read-aloud endpoint, which has no SLA. Keep OpenAI TTS configured as the Pro or fallback option for production.

## Story templates and credits

Two character templates were ported from the TopCandidate `video-production` studio:

- **2D Cartoon Explainer** (`src/remotion/cartoon/`): the puppet rig (10 original Bangladeshi characters plus a doel bird and a goat, with moods, poses, blinking and lip-sync) and the painted backdrops (village, night, cyber café, rooftop, office, interview board, paper). Dialogue appears in speech bubbles.
- **3D Toon Story** (`src/remotion/toon/`): the bean-head character drawing (`toon.ts`) and painted textures (`paint.ts`), adapted from the `cas-studio` pipeline. That pipeline is based on [claude-animated-shorts](https://github.com/mromidev/claude-animated-shorts) (MIT, licence copied to `src/remotion/toon/`).
- **3D models:** Kenney Nature Kit trees and plants (CC0) in `public/models/kenney/`.
- **Sound effects:** `public/sfx/` holds synthesized effects generated locally with ffmpeg (`cas-studio/sfx/gen.sh`), so no third-party licence applies. Turn them off per video with the "Sound effects" switch.
- **Fonts:** Hind Siliguri inside the videos and Anek Bangla in the interface, both under the SIL Open Font License.

If you have a database created before these templates existed, re-run `supabase/schema.sql`. It updates the template check constraint.

## Demo mode (click through everything, no keys needed)

With no Supabase keys in `.env` (or with `DEMO_MODE=1`), the app runs fully on a local mock backend:

- **Sign up / sign in / magic link:** accounts are stored in `.demo/store.json` (gitignored). The magic link appears as a button instead of an email.
- **Make a reel:** the storyboard is written by the offline sample generator after a short simulated wait. The voiceover is a silent track with estimated word timings, so captions still sync. Export simulates queue, render and upload (about 10 seconds) and hands back the template's sample reel as the MP4.
- **Credits:** the free trial and credit deductions work exactly as in production.
- **Buy credits:** a three-step test checkout (pick bKash, Nagad or Rocket, enter any 11-digit number starting with 01, confirm). Credits and plan update, and a receipt page follows.
- **Reset:** the floating "Demo mode" badge has a Reset button that wipes demo data and signs you out.

No request leaves your machine in demo mode: no LLM, TTS, Supabase or payment calls.

## The director (script and staging rules)

Every script goes through `src/lib/director` before it is saved, whoever wrote it: the AI model, the offline generator, or a person.

- `styles.ts`: the house style. These are the universal short-form rules (hook in the first line, one idea per scene, every picture shows its line, true facts only, end on a payoff). It also holds a guide per template covering hook, story beats, tone, ending and staging. The AI prompt is built from it.
- `brief.ts`: reads what the user typed. One line is a topic. Three or more sentences, or about 45 words, is a pasted script: its words become the narration as they are, and the system only splits and stages them.
- `numbers.ts`: numbers in the narration are written as words for the voice (`১৯৭১` → `উনিশশো একাত্তর`, `২.৫%` → `দুই দশমিক পাঁচ শতাংশ`), while headlines keep their digits.
- `direct.ts`: a deterministic pass. It strips stage directions, emojis and hashtags from the narration and paces each scene to its words (about 2.4 per second). It picks a highlight word, keeps story characters the same across scenes and gives each line a fitting expression. `review()` lists what a director would fix before rendering.

To check a template's look without a full render:

```bash
npx tsx scripts/render-stills.ts 2DTwoPaths /tmp/stills
```

## Art styles and QA

The templates are art styles: `toonWorld`, `flatCartoon`, `notebookDoodle`, `spotlightStage` and `clayPop`. Each one is a look, not a story format. Characters, places, colours and props come from the script. See `docs/ART_STYLE_TACTICS.md`.

Check a rendered reel (black, white, frozen and pop frames, brightness, colour and loudness):

```bash
npx tsx scripts/qa-video.ts test-videos/10-toonworld-tea.mp4
```
