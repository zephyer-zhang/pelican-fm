# P1 status · Last Call on Pelican FM

P1 is playable from the title through a three-call shift. The game runs at a fixed 60 Hz with modular ES files, procedural Canvas art and synthesized Web Audio. Runtime source is 2,171 lines across HTML, CSS and JavaScript.

## Implemented

| Call | Completion | Fee |
| --- | --- | ---: |
| Weather on Wax | Stop in the Pier Booth bay for half a second. The opening ratings gate adds one star. | $60 |
| Listener Number Nine | Start at two stars, or three on the final call. Lose the tuners and stop in the sign-off bay within 75 seconds. The caller’s dedication appears with the two-note ident. | $90 |
| Sponsored Silence | Park at the billboard, walk to the sponsor button and hold E for one second. The advert flips to Pelican FM, a squawk plays and two stars are added. Return to the driver’s door and get in to collect the fee. | $80 |

- The seeded director opens at the pier. REPLAY use on the opening call makes Sabotage four times as likely as Escape to come second. Skipping REPLAY reverses those weights. Call three uses the remaining type in the remaining district.
- Eight civilian cars follow directed lanes, slow behind traffic and yield at junctions by arrival tick and vehicle ID. Twelve walkers shuttle along sidewalks, sidestep the player and hop when touched. Mission sockets are kept clear. Off-camera agents continue to move.
- The dial caps at three stars. Four continuous seconds clear of live pursuit remove one star. Two seconds of continuous close contact cause a bust. A bust or timeout restarts the call from its curb, preserves fees and upgrades, and adds one recovery. Sabotage heat carries forward. REPLAY diverts one in-range tuner for the six-second take or until that tuner clears from the dial.
- After the pier call, spend $50 on sticky tires (braking 230 → 299 px/s²), buy the long aerial (capture radius 240 → 320 px), or bank the fee. The receipt shows the changed value and the cash balance. Results show gross fees, active time, recoveries, grade, completed playlist and seed. Gold requires zero recoveries, Silver one, and Bronze covers two or more.

## Controls

| Input | Action |
| --- | --- |
| WASD or arrow keys | Accelerate, brake/reverse and steer. On foot, move at 78 px/s with normalized diagonals. |
| Space | Handbrake |
| E | Exit below 12 px/s beside a clear sidewalk cell. Re-enter within 24 px of the driver’s door. Hold E at the sponsor button. |
| R | Broadcast a full moving take while driving. |
| Enter or click | Start, accept a call, select a pit-stop option or restart the seed. In the pit-stop menu, use arrows or Tab to choose a button. Enter defaults to banking. |
| Esc / M | Pause or resume / mute or unmute |

## Run and capture

```powershell
Set-Location 'D:\deepseek-harness\earn\starfield-game\repo'
python -m http.server 8000
```

Open [the title](http://localhost:8000/) or add `?seed=7` to choose a seed. Debug options require `debug=1`. Use `call=escape` or `call=sabotage` for a practice start, `district=works` to switch from the default Motel Mile socket, or `final=1` to practice call three. The `autodrive=1` option demonstrates the opening in real time. The `manual=1` option starts from the station and exposes `window.__step(inputs)` for fixed-tick verification. Debug pages expose `window.__pelican()` for state inspection. Capture scenes freeze on their prepared frame. The results capture uses a preview populated with seed 7’s measured play time.

All six PNGs are fresh Edge headless renders at 1280 × 720. Each decoded successfully and exceeds 20 KB.

| Image | Query string | Bytes |
| --- | --- | ---: |
| [Title](../shots/p1-title.png) | Default URL | 447,026 |
| [Pier delivery](../shots/p1-delivery.png) | `?debug=1&seed=7&scene=delivery` | 156,071 |
| [On foot at the billboard](../shots/p1-billboard.png) | `?debug=1&seed=7&call=sabotage&scene=billboard` | 124,680 |
| [Escape with two stars](../shots/p1-escape.png) | `?debug=1&seed=7&call=escape&scene=chase` | 79,948 |
| [Escape REPLAY diversion](../shots/p1-replay.png) | `?debug=1&seed=7&call=escape&scene=replay` | 93,955 |
| [Shift results](../shots/p1-results.png) | `?debug=1&seed=7&results=1` | 69,229 |

With the server running, use a fresh Edge profile for each capture. For example, from the repository root, regenerate the REPLAY image with the following command.

```powershell
$edge = 'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
$pelicanProfile = Join-Path $env:TEMP ('pelican-p1-' + [guid]::NewGuid())
& $edge "--user-data-dir=$pelicanProfile" --headless=new --disable-gpu --no-first-run "--screenshot=$PWD\shots\p1-replay.png" --window-size=1280,720 'http://localhost:8000/?debug=1&seed=7&call=escape&scene=replay'
```

## Verification

Run `node tests/p1.mjs --matrix --edge` with Node 24 and the local server running. The script uses the playable input path for steering, braking, REPLAY, walking and interacting. It compares repeated simulation runs and the full Edge runs by playlist, call ticks, fees, cash and recoveries. Tests also check the exact bust and timeout boundaries, fee and upgrade preservation, normalized walking, curb rejection and the 60-tick sponsor-button hold.

| Seed | Calls in order with active ticks | Total ticks | Gross fees | Purchase and remaining cash | Recoveries / grade |
| --- | --- | ---: | ---: | --- | --- |
| 7 | Pier Delivery 455 → Works Sabotage 445 → Motel Escape 985 | 1,885 | $230 | Long aerial / $180 | 0 / Gold |
| 3 | Pier Delivery 455 → Works Escape 1,075 → Motel Sabotage 579 | 2,109 | $230 | Sticky tires / $180 | 0 / Gold |

- Edge 158.0.4370.61 reported zero browser exceptions, console errors and `window.__errors` entries across the six views and both full shifts. Enter reset the completed shift to stock with $0 in fees.
- The opening tuner locked to the echo at simulation tick 363, about 6.1 seconds from Start. The real-time Edge opening showed the diversion at the first sampled tick 366 and paid $60. The separate Escape capture shows the pink tether with another tuner still tracking the live coupe.
- Fixed-tick runs across seeds 0–9 completed all contracts and all four call/district orderings. Each banked $230 with zero recoveries and took 1,650–2,461 active ticks. A clean Escape at three stars used a longer road loop to cool down before parking.

## Known issues and P2 proposal

- Verified on Windows Edge. First-time timing was measured with scripted controls and still needs an uncoached player test. The free-driving camera retains P0’s fixed zoom. Driving requires a keyboard.
- District geometry and ambient routes are authored. Traffic bumps reduce speed and can briefly overlap visually. P2 should add cover art, refine procedural sprites and movement, and vary traffic silhouettes, routes and pacing.
- P2 should add versioned local persistence for settings and per-seed best grades/times, then record a reproducible demo script showing the opening diversion, upgrade receipt, sponsor flip, final Escape and sign-off. The P1 results screen offers same-seed replay in the current session.
