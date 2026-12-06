# P2 visual polish · Last Call on Pelican FM

Presentation-only art pass. Simulation rules, fixed 60 Hz updates, RNG streams, timers, physics, call logic, grading, and test fixtures are unchanged. All artwork remains procedural Canvas 2D/CSS; no assets or dependencies were added.

## Changes by file

### `src/view.js`

- Rebuilt the cached city layer with shallow southeast building facades, roof bevels, warm windows, AC units, vents, water tanks, district signs, striped awnings, and a more detailed motel pool.
- Added pavement seams, layered curbs, drain grates, benches, parked cars, warmer street-light pools, and additional dock detail. Water now has a coastal gradient, wave marks, shallow shoreline bands, and broken foam on every exposed edge.
- Reworked palms with trunks, shadows, and two layers of fronds. Booths have small roofs, windows, trim, aerials, and a restrained objective glow.
- Refined procedural cars with separate body, hood, roof and glass planes, wheels, mirrors, trim, headlights and tail-lights. The live coupe has cyan edge lighting; tuners have a two-color light bar; echoes use translucent pink chevrons.
- Added echo afterimages, a pink tuner spotlight/tether treatment, cyan driver-door cues, stronger headlight cones, and bounded skid/dust/spark effects. Skid history caps at 128 segments and particles at 56.
- Improved pedestrians with shirt variation, skin/hair colors, arms, alternating feet, and player headphones.
- Reworked HUD panels, six-segment REPLAY fill, wanted/cooling presentation, objective pinning support, and the minimap. The map now distinguishes terrain, roads, coast, camera viewport, player, echo, tuners, and objectives with outlined shapes.
- Added a cached vignette/grain layer and a short bust flash. Terrain, minimap, and atmosphere remain cached; moving actors are still camera-culled.

### `style.css`

- Tightened title typography and composition while retaining the original title layout and controls.
- Added subtle button/card easing with reduced-motion support, a coastal cabinet background, and more consistent panel borders and shadows.
- Reworked the Sign-off card with receipt dividers, numbered playlist rows, a highlighted caller sign-off, and clearer seed/restart hierarchy. Card motion no longer fades its contents, keeping captures and transitions readable.

## Verification

- `node tests/p2.mjs` — passed all adversarial simulation checks.
- `node tests/p1.mjs` — passed both deterministic reference shifts: seed 7 / 1,885 ticks and seed 3 / 2,109 ticks, $230 and zero recoveries.
- `node tests/p1.mjs --edge` — passed interactive browser checks, both full shifts, restart checks, and the real-time opening diversion. Edge reported zero exceptions, console errors, or error-level logs.
- `node --check src/view.js` — passed.

## Captures

All images are fresh 1280 × 720 headless Edge captures and were visually inspected after generation.

| Scene | File | Query |
| --- | --- | --- |
| Title | [p2p-title.png](../shots/p2p-title.png) | Default URL |
| Pier delivery | [p2p-delivery.png](../shots/p2p-delivery.png) | `?debug=1&seed=7&scene=delivery` |
| Sabotage on foot | [p2p-sabotage.png](../shots/p2p-sabotage.png) | `?debug=1&seed=7&call=sabotage&scene=billboard` |
| Escape with two stars | [p2p-escape.png](../shots/p2p-escape.png) | `?debug=1&seed=7&call=escape&scene=chase` |
| REPLAY diversion | [p2p-replay.png](../shots/p2p-replay.png) | `?debug=1&seed=7&call=escape&scene=replay` |
| Sign-off results | [p2p-results.png](../shots/p2p-results.png) | `?debug=1&seed=7&results=1` |

## Performance

A 1280 × 720 headless Edge real-time opening sample recorded 299 frames, all during play: 16.67 ms average frame interval, 16.70 ms p95, approximately 60 fps, and no page errors. This was a short local smoke measurement, not a 60-second low-end GPU benchmark.

Static detail is painted once into the terrain/minimap canvases. Per-frame additions are limited to visible actors, small gradients, the cached atmosphere draw, and the two bounded effect pools. The pass adds no external requests or image decoding, and its effect storage does not grow over time.

## Intentionally left / remaining risks

- Water and window lighting are static so the richer city remains inexpensive; there is no animated shoreline or day/night cycle.
- Camera smoothing and zoom were already stable and were not changed.
- No gameplay, audio, persistence, or browser-architecture work was included in this pass.
- Firefox/WebKit, an uncoached human playtest, and a long measurement on low-end physical GPU hardware remain outside this verification.
