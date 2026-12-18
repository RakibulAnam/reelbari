# Render benchmark (Phase 0, item 9)

Measured by `npm run bench:render -- --write` (scripts/bench-render.ts) on 2026-12-18.
Each row renders a fixed showcase timeline (scripts/fixtures/showcase/<style>.timeline.json), trimmed to
10 s, through the app's own `renderTimelineToFile` (H.264, CRF 20, AAC, then loudness normalisation).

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

## Results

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
2. **The 2D styles render near or faster than real time** on this machine (0.6 to 1.0 s per second) and do not use
   WebGL, so they run the same on any Chrome-capable host.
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
