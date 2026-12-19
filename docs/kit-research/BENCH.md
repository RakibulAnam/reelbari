# Render benchmark (Phase 0, item 9)

Measured by `npm run bench:render -- --write` (scripts/bench-render.ts) on 2026-12-18.
Each row renders a fixed showcase timeline (scripts/fixtures/showcase/<style>.timeline.json), trimmed to
10 s, through the app's own `renderTimelineToFile` (H.264, CRF 20 at the time, AAC, then loudness normalisation; see the round-2 correction at the end for real reels).

## Machine

| | |
|---|---|
| CPU | Apple M1 Pro, 8 cores |
| RAM | 16 GB |
| OS | macOS 27.2 (arm64) |
| Node | v23.7.0 |
| Remotion | 4.0.549 |
| Render concurrency | Remotion default (half the cores) |

Webpack bundle build (once per server process, not counted below): **3.4 s**.

## Results on real reels (2026-12-19, audit round 3: these are the numbers to plan with)

Measured with the app's own `renderTimelineToFile` on real saved timelines (test-videos/wave-c-r1: flatCartoon,
notebookDoodle and toonWorld in Bangla; audit-r1-en: stickman), GL angle, 12 s of each, bundle cached, load average
about 4. The Phase 0 showcase table further down understates real reels by up to 2.7x.

| Style | Render s per video s (real reel) | Phase 0 showcase | Peak RSS (process tree) |
|---|---|---|---|
| stickman | **0.84** | 0.68 | 2227 to 2407 MB |
| flatCartoon | **1.14** | 0.98 | 2227 to 2407 MB |
| notebookDoodle | **1.70** | 0.62 | 2227 to 2407 MB |
| toonWorld | **1.47** | 0.99 | 2227 to 2407 MB |

- **A 90 s reel**: about 1.3 min (stickman) to **2.5 min (notebookDoodle**, the slowest style: its paint and filter
  path is the next thing to profile).
- **Concurrency**: two renders at once (flatCartoon + toonWorld) took 29.0 s wall for 24 s of video, each job at about
  2.4 s per video second, 3454 MB peak; the same two one after the other took 31.2 s. A second parallel render buys
  about **7%** throughput for about **1.2 GB** more peak memory and doubles each user's wait, so
  **RENDER_CONCURRENCY=1 is the right default on an 8-core host** (src/lib/render/job.ts; .env.example).
- **Output, all to spec**: 1080x1920 H.264 High yuv420p 30 fps; AAC-LC 48 kHz stereo about 190 kb/s; moov before mdat
  (faststart); -13.64 to -14.32 LUFS; -2.35 to -2.44 dBTP; 4.5 to 6.7 MB per 12 s. Average video bitrate can run
  slightly over the 4000k ceiling (notebookDoodle 4257k), which still fits the upload cap at 90 s. Bangla captions
  render in Hind Siliguri.
- **Failure path**: a render forced to fail at 30% rejected with the error, left no output file and no new
  react-motion-render folder. Each run leaves one remotion-v4.0.549-assets folder of 5 to 7 MB, swept after 6 h.

## Phase 0 results (showcase fixtures, not real reels)

| Style | Kind | GL | Video s | Frames | Wall s | Wall s per video s | Peak MB | File KB |
|---|---|---|---|---|---|---|---|---|
| flatCartoon | 2D | angle | 10.1 | 303 | 9.9 | **0.98** | 2378 | 2787 |
| notebookDoodle | 2D | angle | 10.1 | 303 | 6.2 | **0.62** | 2158 | 1758 |
| stickman | 2D | angle | 10.1 | 303 | 6.8 | **0.68** | 2086 | 2064 |
| toonWorld | 3D | angle | 10.1 | 303 | 10.0 | **0.99** | 1988 | 3590 |
| toonWorld | 3D | swangle | 10.1 | 303 | 541.3 | **53.60** | 3606 | 3601 |

SwiftShader (swangle) is **54.1×** the GPU (angle) time for the 3D style.

## Findings from this run (written by hand; a re-run with --write replaces this file)

1. **The 3D style on SwiftShader is the cost driver.** Toon World took about 54 s of wall time per rendered second on
   swangle against about 1 s on angle. A 60 s reel would take roughly 50 minutes on a GPU-less host. The 3D style
   needs a GPU render host (or this Mac) for production, or its budgets (T8: rigs, triangles, lights, particles)
   must be cut hard before SwiftShader is viable. MASTER's talk tier, provisional until this benchmark, should
   assume GPU-only for 3D until a cheaper path is measured.
2. **The 2D styles render near or faster than real time on a GPU** (0.6 to 1.0 s per second on angle), but they are
   NOT GPU-independent. Corrected later (cyclone-news, first 4 s, the app's renderTimelineToFile): flatCartoon took
   50.0 s on swangle (about 12.5 s per video second) against about 0.7 on angle, and toonWorld 155.7 s (about 39 s
   per video second) against 5.8 s. The 2D styles draw no WebGL, so the likely cost is Chrome's own compositing and
   raster of CSS/SVG filters (blur, drop shadows), which also go through SwiftShader under swangle; whether a
   software-raster Chrome flag set renders them faster on a GPU-less host is not measured yet. Until it is, every
   style needs a GPU render host for production.
3. **Memory:** every render peaked at about 2 to 2.4 GB for the whole process tree on angle, and 3.6 GB for
   SwiftShader. Size a render worker at 4 GB or more, one render at a time.
4. **File size:** about 170 to 360 KB per second of 1080x1920 H.264 at CRF 20, so a 60 s reel is roughly 10 to 22 MB.

## How to read it

- **Wall s per video s** includes the browser start, composition selection, encoding and the loudness pass, so
  short renders overstate the steady per-frame cost a little; a 60 s reel amortises the start-up.
- **Peak MB** is the summed resident memory of the Node process and every child (Chrome and its helpers, ffmpeg),
  sampled every 250 ms. Chrome helpers share pages, so it is an upper bound: size a server from it safely.
- **angle** uses the Mac's GPU through Metal; **swangle** is SwiftShader on the CPU, the backend a GPU-less server or
  Remotion Lambda would use. The 2D styles draw SVG and do not use WebGL, so they are measured on angle only
  (`--all-gl` measures them on both).
- Other processes on the machine (the dev server, other agents) were running, so treat the numbers as realistic,
  not best-case.

## Not measured yet (needs Phase 1+ renderers)

The v4 benchmark shots in MASTER §6 item 9 and §8.2 (8 talk-tier performers, VAT crowds on a rolling carrier, the
four-segment stitched oner K04, the 3D grapple on a rolling deck K02, and the pixel-identical replay from `seedKey`
K09) need the set transform, crowds, grapples and `seedKey`-keyed seeds to be drawn by Stage.tsx and Stage3D.tsx.
Their fields exist in the contract, but nothing renders them yet; add their fixtures to this script once they do.
Lambda was not measured (no paid services in this personal project).

## Correction (2026-12-19, audit round 1)

The numbers above came from short Phase 0-5 timelines on a quiet host and understate real Phase 6-7 reels. Measured
on the kabaddi-cow timeline with one bundle: notebookDoodle 1.56 s of render per second of video, flatCartoon 0.76 s
(doodle is about twice as slow: its paint and filter path is the next thing to profile). File sizes were also about
three times the figures above (4.9 to 7.7 Mb/s at CRF 20). Renders are now CRF 23 with a 4 Mb/s ceiling
(src/lib/render/remotion.ts), mastered in two loudness passes and written faststart. Re-run `npm run bench:render` on
wave-g timelines on an idle host before quoting new numbers.

## Correction (2026-12-19, audit round 2): real reels, the upload cap and loudness

Measured with ffprobe on four real 30-34 s reels rendered by the app (audit-r1 and audit-user runs, a loaded host):

| | |
|---|---|
| Size at CRF 23 with a flat 4 Mb/s ceiling | 587 to 624 KB per second of video, **35 to 37 MB a minute** (the average even ran slightly above 4 Mb/s) |
| Projected 90 s reel at that rate | 52.9 to 56.2 MB, over the 50 MB upload cap (RENDER_MAX_UPLOAD_MB); the overflow started near 80 s |
| Render speed | 1.18 to 1.79 s of render per second of video, one at a time (machine busy); about 1.6 s each with two at once, 4.4 GB peak for both |
| Loudness before the fix | -14.0 to -14.2 LUFS, true peak -0.4 to -1.2 dBTP (over the -2 dBTP ceiling) |

What changed (src/lib/render/remotion.ts):

- **Bitrate sized from the reel's length.** The video ceiling is min(4 Mb/s, what fits 85% of the upload cap with
  192 kb/s audio), never below 1.2 Mb/s: 4 Mb/s up to about 80 s, 3.77 Mb/s at 90 s, 2.78 Mb/s at 120 s (projected
  44.5 MB). If a file still comes out over 95% of the cap, the picture is re-encoded once at a rate that fits instead
  of failing the export after a full render.
- **True peak.** Remotion's ffmpeg has no limiter filter (no alimiter), so: loudnorm aims at -2.5 dBTP, the audio is
  encoded with Fraunhofer AAC (libfdk_aac, in Remotion's ffmpeg; it overshoots about 0.2 dB and predictably, where
  ffmpeg's own AAC overshot up to 1.3 dB and erratically; ffmpeg's AAC remains the fallback), and the result is
  measured again: above -1.5 dBTP it gets one more encode with the gain trimmed. Re-measured on five real reels:
  **-14.1 to -14.7 LUFS, -2.28 to -2.43 dBTP**.
- **Target: -14 LUFS** (the platforms' own normalisation level, kept on purpose). The audit spec asked for about
  -16 LUFS; changing TARGET_I is a one-line owner decision.

Done in round 3: the real-reel numbers are at the top of this file ("Results on real reels"). A re-run of
`npm run bench:render -- --write` on an idle host would rewrite the Phase 0 table; until then, plan with the top one.
