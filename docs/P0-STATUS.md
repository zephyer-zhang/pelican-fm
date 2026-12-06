# P0 status · Last Call on Pelican FM

The playable slice runs as a static site. A shift has three cassette deliveries worth $180 in total. The opening run passes a tuner gate on the way to the pier. A full REPLAY broadcasts six seconds of player movement, draws the pink tether and diverts nearby tuners. Finish the shift to see the fees, active time, recoveries, grade and playlist. Enter starts a fresh shift.

## Implemented

- Keyboard and click title controls, a controls overlay, pause on Esc and focus loss, and Web Audio unlock on Start. M toggles audio. Each delivery plays a two-note station ident.
- Authored 48 × 36 tile belt road with two cross streets, three districts and a pier. The north-up camera follows the coupe in a letterboxed 640 × 360 logical view. The seed changes cosmetic details and the order of the last two calls.
- A 60 Hz fixed step for acceleration, braking, reversing, steering, slip and tile collision. Pavement is traversable. Buildings and water are solid.
- A 10 Hz ring recorder that requires 60 samples and 48 px of travel. Playback interpolates the captured path, diverts tuners within 240 px of the echo and clears the recorder after 360 simulation ticks.
- Up to three wanted stars and patrol tuners. Four seconds clear of live pursuit within 96 px removes one star. A continuous two-second live contact resets the current call, preserves earned fees and counts one recovery.
- Procedural scenery, vehicles and effects. HUD with the objective pin and distance, bay hold feedback, fees, wanted stars and cooling ring, replay bars and a north-up minimap.

## Run and capture

Start the local server in one PowerShell window.

```powershell
Set-Location 'D:\deepseek-harness\earn\starfield-game\repo'
python -m http.server 8000
```

Open [the title](http://localhost:8000/), [the pier debug start](http://localhost:8000/?debug=1&seed=7), or [the automatic opening run](http://localhost:8000/?debug=1&autodrive=1&seed=7).

Use another PowerShell window for the title and gameplay captures.

```powershell
Set-Location 'D:\deepseek-harness\earn\starfield-game\repo'
$edge = 'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
& $edge --headless=new --disable-gpu --screenshot="$PWD\shots\p0-title.png" --window-size=1280,720 'http://localhost:8000/'
& $edge --headless=new --disable-gpu --screenshot="$PWD\shots\p0-game.png" --window-size=1280,720 'http://localhost:8000/?debug=1&seed=7'
```

The third image was captured through Edge DevTools Protocol at simulation tick 398. From the pier debug start, idle five seconds, hold S until the tape is full and the tuner arrives, then press R while reversing. Capture when the HUD reads **ON AIR / TUNER DIVERTED**.

| Image | Dimensions | Bytes |
| --- | --- | ---: |
| [Title](../shots/p0-title.png) | 1280 × 720 | 446,192 |
| [Pier gameplay](../shots/p0-game.png) | 1280 × 720 | 149,575 |
| [Active REPLAY diversion](../shots/p0-replay.png) | 1280 × 720 | 159,357 |

## Verification

- Edge 158.0.4370.61 loaded the title and game, with zero browser exceptions or console errors. The page collects exceptions and unhandled promises in `window.__errors`.
- Scripted keyboard input through the Edge game loop cleared both call orders. Seed 7 finished Pier → Motel → Works in 2,067 active ticks. Seed 3 finished Pier → Works → Motel in 2,259 ticks. Both paid $180 and received Silver after one recovery. Enter restarted from the station with $0.
- Edge checks covered controls, title Start, pause and resume, mute, AudioContext unlock, a live tuner switching to the echo, the full playback ending, and the tape clearing. The playback continued with Edge offline and issued zero gameplay requests.
- A separate run using Edge's normal frame timing verified click-to-start and the automatic opening run through tuner diversion and the first $60 delivery.
- Node checks covered collision slide, stationary take rejection, the 360-tick playback boundary, the 120-tick bust boundary, fee preservation, parking and grade thresholds.
- All three PNGs decoded at 1280 × 720, were visually inspected and exceeded 20 KB. The game source is about 1,580 lines and 56 KB before HTTP compression.

## Deferred and known limitations

- P0 uses one contract template for all three tapes. District geometry is fixed. Traffic, walkers, on-foot interaction, upgrades and persistence are deferred.
- Keyboard input is required for driving. Browser verification covers Edge on Windows. Cross-browser testing and first-time player timing remain open.
- Cover art, the sprite atlas, release footage and submission packaging remain separate production work.

## P1 proposal

Add Escape and Sabotage to the shift alongside Delivery, with a cold-dial sign-off and the exit, interact and re-entry loop. Add lane traffic and curb walkers while protecting mission bays. Offer a single between-call purchase of sticky tires or the long aerial. Verify all three calls, recovery paths and both upgrades across multiple seeds.
