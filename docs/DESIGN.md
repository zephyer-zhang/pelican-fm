# Last Call on Pelican FM

**One-line pitch.** Drive the last pirate-radio shift in a Gulf Coast city where hitting REPLAY sends a pink recording of your car down the street to draw off the signal police.

**Title options.** Use *Last Call on Pelican FM*. *Six Seconds of Static* foregrounds the mechanic. *Pelican After Midnight* foregrounds the setting. The coastal crime-game inspiration lives in the low-slung cars, humid streets, satirical radio spots and freedom to get out and walk. Pelican Parish has its own geography, station IDs, characters and music.

## The first thirty seconds

| Time | What the player does | What the game teaches |
|---|---|---|
| 0–5 s | Press Enter on “Go on air.” Start at the wheel with a tape in the passenger seat. | “Pier booth. Before the weather report.” One arrow points to a yellow cassette socket. |
| 5–15 s | Drive the boulevard. A pink trace unspools from the bumper. | Six bars fill beside REPLAY. The trace shows exactly what was recorded. |
| 15–22 s | Cross a scripted ratings gate. A star lights up and a patrol tuner locks onto the car. Press R. | A translucent coupe starts at the tail of the trace, plays the drive forward and attracts the patrol's pink tuning line. The live car keeps its cyan headlights. |
| 22–30 s | Turn onto the pier, brake in the socket and hear the tape go on air. | The DJ plays its two-note station ID. A cash receipt and the next call appear. |

Subsequent calls repeat the decision every half minute or so. Read the dial, choose a street, spend the recording now or hold it for the next junction, then collect a new piece of the broadcast. The opening delivery waits for the player and the hint persists if they miss the first turn.

**One shift.** Complete three calls, including the opening delivery. The board then prints the night's playlist, fees earned, busts and grade. Gold requires three clean calls without a bust or timeout, silver requires one recovery, bronze covers the rest. Target 3–5 minutes for a first clear. A failed call restarts at its curb with a fresh tape. There is no terminal loss state. Replay the seed for a cleaner playlist or roll a new seed for new callers and streets. Grade ties use active simulation ticks, excluding menus.

## Street and simulation rules

- **City.** Use a 48 × 36 grid of 32 px tiles. Start with a fixed, two-tile-wide rectangular belt road and two cross streets. Three interchangeable block interiors house Pier Row (awning stripes), Motel Mile (kidney-shaped pools) and the Salt Works (ribbed roofs). Seeded lot selection, paint, callers and prop placement supply variation while crossings and key sightlines stay authored. Reserve curb sockets, safe exit cells, sidewalks and one cul-de-sac for the tutorial. The first call uses the same start and pier on every seed. Validate road reachability from the station to every curb and foot reachability from curb to booth before spawning. Fall back to the authored layout upon failure.
- **Drive.** Fixed 60 Hz steps. Throttle approaches 190 px/s at 130 px/s², brake at 230 px/s², reverse capped at 65 px/s. Coasting applies drag. Steering reaches 150°/s at town speed, fades near rest and flips in reverse. Ease velocity toward heading over 0.12 s for a small tail slide. Space brakes harder and extends slip to 0.24 s. Sweep a 9 px body circle against solid tiles, resolve by sliding and bleed speed. Traffic bumps cost speed. Recovery from a jammed curb is one reverse press.
- **Walk.** Below 12 px/s, E exits to the first clear adjacent sidewalk cell. Show “Pull up by a curb” when blocked. Walk at 78 px/s with normalized diagonals. E within 24 px of the driver's door re-enters your coupe. One owned car, one actor under player control. Booths use a hold interaction with a visible progress ring.
- **Traffic and pedestrians.** Eight civilian cars follow directed lane waypoints, slow for the next occupied segment and yield at a junction by arrival tick then vehicle ID. Twelve walkers shuttle between sidewalk sockets and step aside near the player. A touched walker hops back to the curb. Traffic and walkers never occupy a mission socket. All agents outside the camera continue on their simple paths.
- **Wanted dial.** Zero to three stars. Ratings gates add one star once per activation, a relay flip sets a floor of two, a headliner escape begins at three. Each star enables one marked tuner car on the lane graph, spawned at a free entrance outside view. A tuner seeks the closest road node to its assigned signal. While any tuner is within 96 px of the live car or walker, the dial stays hot. Four continuous seconds clear of that radius remove a star, repeated to zero. Two seconds of continuous contact with a live-target tuner causes a bust. Show a draining ring and break contact to reset. Parked tuners cannot block a respawn.
- **REPLAY.** Sample the coupe at 10 Hz into a six-second ring buffer. R while driving with a full moving take (at least 48 px total travel) commits 60 transforms to a separate playback buffer. The echo replays that path once at original speed. For those six seconds the closest tuner within 240 px of the player locks to the echo, drops its live contact timer and displays a pink tether. Other tuners keep their target. Distance to the diverted tuner also stops counting toward heat. Empty the recorder and begin filling again after playback. Exiting before activation clears the take. Replaying cannot create a second echo or erase a star instantly. One seeded opening encounter places a tuner within range before prompting R.
- **HUD.** Upper left shows one imperative, an objective icon and distance. Top right shows cash, wanted stars and a cooling ring. Bottom center holds the six-bar REPLAY meter, key and active tuning line legend. A north-up 120 × 90 px minimap shows roads, cyan player triangle, striped pink echo, hollow patrol diamonds and yellow objective socket. Pin off-screen objectives to the view edge. Never rely on hue alone. Use icons with words at first appearance.

## Calls, fees and progression

Each brief binds a caller, district socket, playable template, radio line, payout and sign-off. States run from offered to active, then complete or retry. Enter or a click accepts. The opening call auto-accepts. Each later offer shows the action, fee and district. Time advances only during play.

| Call | Playable contract | Success, pressure and pay |
|---|---|---|
| Delivery / Weather on Wax | Carry the tape to a booth curb. Stop in the marked bay for 0.5 s. “If it starts raining indoors, turn the tape over.” | First call has one gate and generous retry. No deadline. Earn $60. |
| Escape / Listener Number Nine | A caller has won the dubious privilege of riding in the broadcast car. Start at two stars, or three on the final call. Reach the sign-off bay with a cold dial. | Park at zero stars within 75 s. The caller reads their dedication. Earn $90. |
| Sabotage / Sponsored Silence | A billboard has bought the weather slot. Park, walk to its oversized sponsor button and hold E for 1 s to swap the advert for a pelican squawk. | The billboard's mouth snaps shut and two stars light up. Return to the coupe to finish. Heat carries into the next call. Earn $80. |

On timeout or bust, reset call-local actors, timers, heat and recorder to the call's starting snapshot. Keep previously earned money and count one recovery. Pay only on the first completion transition. Between calls the radio offers one installed upgrade per shift. Spend $50 on sticky tires (brake deceleration +30%) or a long aerial (capture radius 240 → 320 px), or bank the fee. Show old and new values on the receipt. Total fees count toward the playlist even when spent. Start each shift stock for comparable scores.

## What the AI contributes

The station has three editorial voices. Dot at the pier gives weather reports in the first person, Val at the motel reads complaints as dedications, and June at the works treats machinery as family. During production, give Codex the voice cards, three contracts and allowed socket IDs. Request twelve rows, four per contract, each with a brief of at most 90 characters and a sign-off of at most 64. Example for June, on the billboard call: “That sign bought a minute of silence. My forklift wants it back.” Keep, edit or reject each row for legibility, timing, originality and a verb that matches the objective. Commit the prompts, a raw sample, accepted IDs and editorial changes alongside the final pool. Keep actual generation tool/model labels with each batch.

The runtime director is a seeded rules engine. On call two, give sabotage +3 weight if the opening used REPLAY and escape +3 if it did not, so one player gets a new on-foot verb and the other gets another chance to use the tape. Both start at weight 1. On call three select the remaining type. Within type, prefer a new district where the template has a valid socket, then break ties with the content RNG. An optional recap line explains the input and chosen call (“Used REPLAY → new verb preferred → Sponsored Silence”). QA can pin two recorded choices to the same seed to show the difference. Hand-authored geometry, pathfinding, heat, replay and scoring use classical code. Generative AI supplies edited radio writing and original visual source art during production. The shipped pool and atlases are local assets. No runtime model, cloud account, API key or generation endpoint is needed.

## Art package

Build for a clean overhead arcade map. Asphalt is ink blue #192535, roofs are faded shell #EDCDA5, water is teal #226F72, transmission pink is #FF5394 and objective yellow is #FFD166. Light comes from the northwest. Use broad solid clusters and one-pixel details only where they distinguish a vehicle or doorway. Collision and lane geometry always come from the grid.

| Required deliverable | Final spec | Production direction |
|---|---|---|
| Ground swatches | 128 × 32 opaque PNG, four 32 × 32 cells: asphalt, pavement, water, sand | Image tool: orthographic pixel material, even light, sparse grain, no horizon, borders, markings or shadows. Make each swatch periodic in X and Y. Offset by 16 px both ways with wrap, repair the center seams, wrap back and inspect a 3 × 3 repeat at 1×. |
| Road and coast overlays | 256 × 32 transparent atlas, eight 32 px cells | Draw straight lane dash, bend, T, crossing, curb, curb corner, shoreline straight and corner on-grid. Rotate/mirror at draw time. Road connectors meet at edge midpoints, curb line stays 2 px from edge. Inspect every rotation against a neighbor. |
| Roofs | 192 × 128 transparent atlas, six 64 × 64 cells | Generate isolated overhead pairs for pier kiosk/bait shed, motel office/pool court, warehouse/radio shack. One flat silhouette per cell with 2 px clearance. Mask, downsample, align to lots. |
| Props and objectives | 192 × 32 transparent atlas, six 32 px cells | Generate a palm crown, bench, crate, booth, open-mouthed billboard and aerial. Snap to cell center. Draw closed billboard mouth, gate stripes, bay hatching and interaction rings in Canvas. |
| Vehicles | 128 × 32 transparent atlas, four 32 px cells | Image tool: one north-facing centered coupe, taxi, van and marked tuner, strictly vertical overhead, 16 × 28 px body, no baked perspective or lettering. Trim matte, align axles, recolor taxi for variety. Echo uses the coupe mask with pink stripes. |
| People | 64 × 32 transparent atlas, four columns × two rows of 16 px cells | Generate player in headphones and three walker silhouettes from above. Hand-shift feet by 1 px for alternate step. Rotate at runtime. |
| HUD and effects | One 128 × 16 transparent strip, eight 16 px icons | Draw tape, booth, star, tuner, cash, tire, aerial and speaker on integer coordinates. Canvas draws arrows, map, trail, bars, signal lines and receipt. System monospace text, minimum 16 CSS px for instructions. |
| Cover and title | One 1920 × 1080 opaque cover PNG | Use the cover brief in SUBMISSION-COPY.md. Add typeset title after generation. Game title screen reuses the live map, cover remains a submission asset. |

Generate isolated masters on plain removable backgrounds, pack manually after selection, and use nearest-neighbor sampling for the final atlas. Check silhouettes against darkest asphalt at play scale. If a sheet drifts in perspective, retain the strongest single sprite and recolor it. No new art for individual calls.

## Browser architecture and sound

| Planned files | Responsibility |
|---|---|
| `index.html`, `style.css`, `src/main.js` | Boot relative ES modules, title, focus, pause, HUD and accessible menu buttons. |
| `src/world.js`, `src/sim.js`, `src/actors.js` | Grid, lanes, seeded streams, fixed update, input actions, collisions and actor state. |
| `src/radio.js`, `src/calls.js`, `content/briefs.js` | Recorder, tuner targeting, director, contracts and reviewed local data module. |
| `src/view.js`, `src/sound.js`, `assets/*.png` | Canvas 2D camera, cached terrain, atlas draws and Web Audio synth. |
| `src/save.js`, `replays/showcase.js`, `content/provenance.md` | Versioned settings and records, tick-stamped showcase inputs, generation evidence. |

Serve a self-contained static folder from GitHub Pages or a local HTTP server with internet disconnected. Load all relative modules, images and replay data before enabling Start. From that point gameplay makes zero requests. Test the downloaded folder on localhost with external connectivity disabled and a loaded Pages tab with DevTools Offline. Direct file opening has ES module origin restrictions. Cold hosted launches require access to the static host.

**Input and camera.** W/S or up/down throttle and brake/reverse, A/D or left/right steer. On foot the same keys move in screen directions. E interacts, R replays, Space handbrakes, Esc pauses, M toggles audio. Mouse clicks duplicate menu accept and upgrade selection. North stays up. Ease toward the player with up to 56 px forward look; zoom from 1.25× on foot to 1× at speed and clamp to city edges. Render a 640 × 360 logical view, letterbox with HUD inside the safe area. Fixed zoom and reduced motion disable speed zoom and shake.

**Sound.** Unlock the audio context on Start. Low-pass sawtooth engine pitch follows speed, a two-note triangle ID confirms delivery, alternating sine tones mark heat, and a descending filtered-noise sweep announces the echo. Give each district a four-note ident on the same pentatonic scale. Duck engine gain during cues, cap voices at eight, suspend on pause/tab hide. Every cue has a caption or HUD equivalent. All oscillators and noise buffers are synthesized locally.

**Budget and replay.** Target 60 fps on a 1080p laptop with integrated graphics, p95 update + draw under 16 ms over a 60 s chase, ≤4 MB initial game payload and ≤30k source LOC (aim under 5k). Cache terrain by district; cull sprite draws and keep the HUD on change-driven updates. Step at 1/60 s, cap catch-up at four steps per frame, pause on focus loss. Separate seeded random streams for map, traffic and calls. Save seed, build ID and input edges by tick; fixed update order by actor ID. Audio and frame timing never feed the simulation. Replay the same build/browser twice and compare objective IDs, cash, heat and quantized position at each cut. Capture from that verified build.

**Persistence.** A versioned localStorage entry holds volume, reduced motion and best grade/time per seed (latest 20). Write on setting change and shift end. Validate on read and recover in memory from bad JSON, blocked storage or quota errors. A fresh shift begins at the station. Showcase mode ignores personal records and does not write scores.

## Delivery schedule

Estimates are person-hours, 32 total. Two builders can fit this into two full days at the estimate; reserve a third day for capture and browser fixes. Builder A owns world and simulation, B owns radio, presentation and content. A third can take art and capture once sprite dimensions and the replay fixture are frozen.

| Gate | Effort | Exit test |
|---|---:|---|
| P0 playable slice | 9 h | Greybox pier circuit. Start by keyboard, drive the first tape, play a six-second echo, see one patrol change target and collect $60. Repeat from reset. Test this junction with a fresh player before expanding the map. |
| P1 complete shift | 11 h | All three calls resolve on ten seeds. Exercise timeout, bust, exit/re-entry, all heat levels and both upgrades. Complete a shift, reload and read the same best score. Compare replay checkpoints. |
| P2 polish and QA | 8 h | Replace greybox with coherent atlases, review 12 briefs, integrate synth and captions. Check timing budget, blocked storage, mute, keyboard menus and offline play. Run one complete shift in Chromium and Firefox and a Safari/WebKit smoke test where available. |
| P3 demo and packaging | 4 h | Capture the verified replay, export a captioned MP4 and open it locally. Check duration/size, cover, PDF and links in a signed-out window before eventual submission. |

Cut in order if P0 slips: remove camera shake and speed zoom; use three roofs with palette variants; reduce walkers to six and briefs to six (two per type); replace district permutations with fixed blocks and retain seeded calls. Cut the second upgrade before cutting the purchase loop. Protect the echo, three contracts, one readable chase, offline play and capture time. Revise submission claims to match the shipped build.

## Capture script · 2 min 35 s

| Time | Picture and action | On-screen caption / sound |
|---|---|---|
| 0:00–0:08 | Cold open on the pier turn. Freeze for half a beat as the tuner follows pink and the live coupe peels away. | “I put my last six seconds on the radio.” Drop engine under the tape sweep. |
| 0:08–0:20 | North-up flyby from pier to motel pool to transmitter. Land on the actual Start screen and press Enter. | “Pelican Parish · one last shift.” Three district IDs play. |
| 0:20–0:42 | Follow the first delivery through the gate and into the striped bay. Hold on the receipt. | “Weather on Wax · $60.” Leave the imperative and first star visible. |
| 0:42–0:53 | Spend $50 on the aerial. Show the two capture radii and the $10 balance. | “Long aerial · 240 → 320 px.” |
| 0:53–1:16 | Accept Sponsored Silence, stop, get out, hold E. Billboard lips close and the two stars appear. | Caption the caller first, then “The weather is commercial-free again.” |
| 1:16–1:43 | Start the final escape. Show three stars, a full tape, R, the pink tether and the live car reaching the bay after cooldown. Use one uninterrupted take for the six-second playback. | “One recording buys one diversion.” Leave star decay audible and visible. |
| 1:43–2:05 | Show a real raw caller row beside its edited broadcast; cut to source car art beside the sprite and actual echo. Show director reason on the recap. | “AI writes the radio with us. Local rules choose what airs.” Label source and final. |
| 2:05–2:23 | Hold the playlist and grade, then restart a loaded game with networking disabled. Show another seed's caller. | “One link. A whole shift. No inference bill per play.” |
| 2:23–2:35 | End card uses cover, title, live URL and public repo URL. | “Take the next shift.” Station ID resolves. |

Capture 16:9 at 1080p, H.264 MP4, 30 fps, ~8 Mb/s video plus 128 kb/s audio (about 158 MB for 155 s). Burn in captions within the central 90%, at most two lines per shot, away from the wanted dial. Keep raw gameplay audio beneath narration. Export cap is 300 MB.

## What the judges can verify

| Criterion (1–5) | Strongest evidence | Where to see it |
|---|---|---|
| Application of technology | Trace one generated brief from prompt to edit to playable contract; show how a recorded player action affects selection. | 1:43–2:05, linked production notes and local content module. |
| Originality | The player's own earlier steering becomes a second visible car with a different pursuer relationship. | Opening split and uninterrupted playback at 1:16. |
| Business value | A small indie publisher or arcade curator can host a short, replayable attraction as static files. A writer can refresh a programming block by exchanging reviewed rows in the existing contract schema. | Offline restart and second caller at 2:05. Show actual payload and number of playable briefs in the PDF once measured. |
| Presentation | The same cassette, star and tether language explains the rules in play, in captions and on the cover. | Delivery receipt, three-star chase, end card and signed-out live demo. |

## Risks and fallback tests

| Failure signal | Response |
|---|---|
| Player misses what R did on the first turn | Stage the first bend beside clear pavement; thicken stripes and hold the tuner tether. Retest with a silent first play. |
| City art reads as angled scenery or shows tile seams | Use the 3 × 3 repeat test, hand-draw road connectors and keep every objective on a distinct high-contrast pad. |
| Scope or performance misses P1/P2 gate | Apply the cut order above, profile the crowded junction, bake static layers and cap actor counts before recording. |
| Exit puts the player inside scenery or a call cannot finish | Validate sockets, reserve return cells, run seeded clears and offer a retry from the call snapshot on pause. |
| Browser blocks audio, saves or loses focus | Start on gesture, keep captions, use memory fallback and clear held input when pausing. Test tab switch mid-chase. |
| Demo diverges after an edit | Stamp replay with build ID, refuse mismatched playback and recapture against the release bundle. |

Use the event page for dates and the organizer's rules for packaging checks. [Event listing](https://starfieldlabs.ai/ai-hackathons/ultimate-ai-game-hackathon) · [Submission and judging rules](https://starfieldlabs.ai/hackathon-rules)
