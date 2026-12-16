# Launch readiness: models, cost, and 200 users at once

Measured on 2026-12-15 and 16 with the project's own keys. Prices are OpenRouter's public list and Google's
pricing page on those days; check them again before relying on the margins.

## Which model does which job

| Job | Model | Why |
|---|---|---|
| Script (writer) | Gemini 3.8 Flash, direct | It decides whether a reel is worth watching. On the same ideas it wrote the sharper hook, named people and a real punchline. |
| Analysis, character designer, set designer, director, creature designer | Claude Haiku 5.5, via OpenRouter | Structured work. Zero validator repairs in the comparisons, at about a seventh of Gemini's price. |
| Voices | Gemini 3.8 Flash TTS, direct | One designed voice per character. Edge (free) is the fallback. |
| Fallback for every job | The other provider | One provider's bad hour does not stop reels. |

Set in `src/lib/env.ts` (`roles`), overridable per job with `LLM_ROLE_*`. Compare line-ups yourself with
`bash scripts/bench-models.sh "<idea>" <style> <name>` and `scripts/bench-hybrid.sh`.

Same idea, three line-ups (AI only, one reel):

| Line-up | AI cost | Script |
|---|---|---|
| Haiku for everything | $0.011 | Usable, flatter, one confused ending |
| Gemini for everything | $0.051 | Best |
| Gemini writes, Haiku does the rest (default) | $0.017 | As good as all-Gemini in two comparisons |

> Update 2026-12-16: the pipeline is now the studio in `src/lib/studio/` plus the writers' room. Measured on real
> runs: the studio (approve step) costs $0.004–0.018 and takes 19–51 s per reel, all on Claude Haiku 5.5 through
> OpenRouter; the writer plus script doctor costs about $0.010 per script on Gemini. Voices are unchanged. So a
> reel is roughly $0.03–0.04 of AI in total, up from about $0.024, for sets and characters made to order.
> The 200-user load test was last run against the old pipeline; the new one was only load-tested at 20 users
> on the stand-in provider (20/20 staged, median 39 s). Re-run `scripts/load-test.ts` at 200 before launch.

> Update 2026-12-16 (spend): during testing the Gemini key went to about $2 in one day (Google AI Studio, project
> Top Candidate). Causes: idea development had been moved to Gemini (up to $0.03 a script in hidden reasoning), the
> writer's reasoning was raised, and every time the router model returned an empty answer the studio fell back to
> Gemini with unlimited reasoning. Now: ONLY the writer and the voices use Gemini; the writer's reasoning is "low";
> the script doctor is opt-in (`SCRIPT_DOCTOR=on`); any call that lands on a Google model has reasoning capped; and
> the router models' hidden reasoning is off or low per role (`LLM_ROUTER_REASONING`), which was the cause of the
> empty answers. Expected Gemini cost per reel: about $0.008 writer + $0.007 voices. NOT re-measured after the
> change (testing was stopped at the spend limit).

> Update 2026-12-16 (measured cost): every reel now records its own bill (`src/lib/cost.ts`, `/api/demo/usage`,
> printed and saved by `scripts/make-round.ts` as `<style>.cost.json`). Six reels measured: $0.042-0.058 each,
> about $0.054 typical: writer about $0.017 and idea development about $0.013 (both Gemini; the story is decided
> there and it is the one place quality is not traded for price), voices about $0.013 (design is an estimate of
> $0.002 a voice; speech is priced by the second), and the whole studio on OpenRouter about $0.010-0.012
> (casting, brief, props, director, sets, camera, art). Where to cut next, in order of size: the long writing
> prompt is sent twice (about 7,000 input tokens each: about $0.011 a reel); a voice is designed afresh for most
> characters (about $0.008 a reel) where a saved library of voices could be reused.

> Update 2026-12-16 (money): the credit is charged when the video is GENERATED (script approved), refunded if
> generation fails; each reel includes two regenerations from the user's written change request; all versions can
> be downloaded; the user picks one to keep and the others are deleted 24 hours after the newest
> (`src/lib/versions.ts`, `src/lib/revise.ts`, `src/lib/demo/api.ts`, live mode `src/lib/reels.ts` + the "Reels"
> block in `supabase/schema.sql`, which has NOT been run against a real database). A regeneration makes again
> only what the change touches. Measured on the football idea at 15 s (free trial): script $0.024, studio $0.011,
> voices $0.007 = $0.042; a direction-only regeneration $0.005 and 20 s. Voices are now designed from fixed
> choices plus a timbre and reused across reels. Free accounts: six scripts and one built reel a day
> (`FREE_DAILY_AI_CALLS`). `scripts/flow-test.ts` walks the paid flow end to end and prints each step's cost.
> Margins at ৳122 per dollar and about $0.05 a 30 s reel: Starter 75%, Creator 69%, Agency 65%, before gateway
> fees and render servers (not measured).

> Update 2026-12-16 (prompt cache): the long script instructions are now stored in Google's cache and read at a
> tenth of the input price (`src/lib/promptcache.ts`; explicit caching, because automatic caching did not kick in
> for these prompts on either API). Measured: the analysis reads 5,611 of about 7,640 input tokens from cache and
> the writer about 4,400 of 5,400. Per script that is about $0.0065 less, against about $0.0009 of storage per
> ten minutes for the two caches (shared by every script written in that time). Through the app: script $0.022
> with the storage counted against that one script. `PROMPT_CACHE=off` switches it off. Prices used are in
> `src/lib/cost.ts`; Google's listed prices for this model double on 2027-01-01.

## What a reel costs

| Part | Cost |
|---|---|
| AI (analysis, script, design team, direction) | about $0.017 to $0.02 |
| Voices (about 30 s of audio, Gemini TTS at $0.00225 per 10 s) | about $0.007 |
| Render (about 20 s on 8 cores) | well under $0.001 on a rented server |
| **Total** | **about $0.025 to $0.03** |

At roughly ৳120 to the dollar that is about ৳3 to ৳3.6 a reel. The packs sell a reel for ৳17.3 (Agency) to
৳24.9 (Starter), so the direct cost is about 13 to 20 percent of the price. A free trial reel (15 s) costs
about ৳2. Not counted: payment fees, hosting, storage, and rewrites (each rewrite is one more script call,
about $0.009).

Two things would raise this: Google lists Gemini 3.8 Flash at double the price from 1 January 2027
($1.50 / $7.50 per million tokens), which adds about $0.009 a reel; and a user who rewrites three times
before approving roughly doubles the AI cost of that reel.

## 200 people making reels at the same moment

What was tested: `scripts/load-test.ts` runs the real pipeline code for 200 users who all approve within
three seconds, against a stand-in provider that takes 4 to 18 seconds a call and fails some of the time.

| Provider failure rate | Fully directed | Errors | Median time | Slowest |
|---|---|---|---|---|
| 8% of calls | 200 of 200 | 0 | 109 s | 149 s |
| 30% of calls | 200 of 200 | 0 | 133 s | 205 s |

What makes that hold:
- Every AI call retries, then moves to the other provider, and skips a model that is down for a few minutes.
- Calls queue per provider (`LLM_DIRECT_CONCURRENCY`, `LLM_ROUTER_CONCURRENCY`) instead of failing on a limit.
- If the design team or director cannot be reached at all, the reel still plays on a plain staging.
- Voice lines have a time limit, three tries, and a shared gate (`VOICE_CONCURRENCY`).
- Renders wait in a queue in the database; a failed render is tried again up to three times before the
  credit is refunded.

What was NOT tested, and matters:
- **Real provider rate limits.** The stand-in has none. Google's Tier 1 limits for these models are shown
  only in AI Studio (aistudio.google.com/rate-limit), and OpenRouter's depend on the account's credit. Check
  both, and set the two concurrency values under them. If a limit is hit the calls wait and retry, so the
  symptom is slowness, not failure, until a request passes its 5-minute limit.
- **The database-backed render queue.** It is written (`supabase/schema.sql`, `src/lib/render/job.ts`,
  `scripts/render-worker.ts`) but this machine has no Supabase, so it has never run against a real database.
  Apply the schema and test one render before launch. Until the new functions exist the old in-process
  queue is used.
- **Voices under load.** Not load tested at all; Gemini TTS limits are unknown.

Render capacity is simple arithmetic: a reel renders in about 20 seconds on an 8-core machine, so one
machine clears about 3 reels a minute. 200 exports at once would take about 65 minutes on one machine,
about 16 minutes on four. Nobody fails; the last person waits. Add machines by running
`scripts/render-worker.ts` on them.
