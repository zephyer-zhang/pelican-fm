# P2 QA · Last Call on Pelican FM

All 14 full shifts reached results in Windows Edge 158.0.4370.61. Each matched two Node 24.21.0 runs and restarted at the station. The browser reported zero uncaught exceptions, rejected promises, console errors or error-level logs. The two clean P1 reference runs retained their original times to the tick.

## Full-shift matrix

Every row includes Pier Delivery first, both remaining contracts, three playlist entries and $230 gross fees. The table shows the bank option, with $230 remaining cash. Even seeds used the opening REPLAY and odd seeds skipped it.

| Seed | Second call | Third call | Active ticks | Grade |
| ---: | --- | --- | ---: | --- |
| 0 | Escape / Works | Sabotage / Motel | 2,085 | Gold |
| 1 | Sabotage / Works | Escape / Motel | 1,884 | Gold |
| 2 | Sabotage / Motel | Escape / Works | 2,461 | Gold |
| 3 | Escape / Works | Sabotage / Motel | 2,109 | Gold |
| 4 | Escape / Motel | Sabotage / Works | 1,659 | Gold |
| 5 | Escape / Works | Sabotage / Motel | 2,079 | Gold |
| 6 | Escape / Works | Sabotage / Motel | 2,082 | Gold |
| 7 | Escape / Works | Sabotage / Motel | 2,086 | Gold |
| 8 | Sabotage / Motel | Escape / Works | 2,452 | Gold |
| 9 | Escape / Motel | Sabotage / Works | 1,650 | Gold |

| Additional full shift | Failure path | Cash | Active ticks | Results |
| --- | --- | ---: | ---: | --- |
| 7 · aerial | Clean · opening REPLAY | $180 | 1,885 | Gold |
| 3 · tires | Clean · skipped opening REPLAY | $180 | 2,109 | Gold |
| 7 · aerial | Overshot the pier, got caught at the sea wall, redid Delivery | $180 | 2,559 | Silver |
| 3 · tires | Timed out in Escape, then got caught on foot after flipping the Motel sign. Cleared each retry | $180 | 7,491 | Bronze |

The browser driver steers, brakes, walks, holds E and broadcasts through the fixed-step input hook. It clicks the purchase and acceptance buttons. Comparisons cover the ordered playlist, per-call ticks, payments, recoveries and, every 60 ticks, the active actor's position rounded to 0.01 px, heat and cash. Separate real-frame checks cover title-to-play, tab switching and the opening diversion.

## Adversarial checks

| Area | Check and result |
| --- | --- |
| Recovery | Bust exercised during all three contracts. Escape also reached tick 4,499 and timed out on 4,500. Sabotage reset the flipped sign, walker, button progress, recorder, patrols and street actors. Earned fees and the installed upgrade survived. |
| Priority at a boundary | A cold Escape with 29 parked ticks pays on the final allowed tick. With 28 ticks, or with heat, it times out. Two-second contact busts on tick 120. A last-tick REPLAY breaks the selected patrol's lock and retains the other patrol's own contact time. |
| Calls and rewards | Delivery can pay while wanted. Sabotage pays once on re-entry after the flip. Escape needs a cold dial. Stopped simulation in menus, repeated purchases, invalid choices and repeated accepts produced no additional fees or charges. |
| Recording | Held R before the tape filled, sent OS repeat, then released and pressed again. Only the fresh press broadcast. A full stationary tape and R on foot were rejected. Exit and retry cleared the take. Playback lasted 360 ticks, cooling removed a diverted patrol, and a fresh sample appeared six ticks after playback. |
| Driving and walking | Reversed clear of the pier wall. Tested exit while moving, exit from the middle of the road, normalized diagonal walking, far-door rejection and re-entry with the door facing into the station wall. At the sign, releasing E at 59 ticks reset progress. Parking elsewhere and walking to the button could not complete the flip. |
| Upgrades | Verified braking at 230 and 299 px/s², and inclusion exactly at 240 and 320 px with rejection just outside each radius. Banking preserved the entire fee. |
| Menus and audio | Clicked through title, controls, pause, pit stop and offer. Esc resumed, M toggled both ways, keyboard arrows selected tires and held Enter stopped at the receipt. Bringing a second tab to the foreground paused the normal game and suspended Web Audio. Resuming restarted audio. Tested quitting each call, both intermissions and a capture scene, then starting fresh. Enter restarted every earned results grade. |
| World and pursuit | All 280 road nodes were reachable on each of seeds 0–9, and all four later call/district combinations cleared by driving. Gate approaches from four headings and three-star practice spawns kept patrols clear of sockets. In 24,000 ambient ticks per seed, civilian centers stayed out of mission bays and all eight cars kept moving in the final observation window. |
| Numeric and RNG audit | Map, traffic and calls each construct a deterministic stream with a distinct seed salt. Walking normalizes after checking length, movement subdivisions have a minimum of one and minimap scaling uses fixed nonzero dimensions. A separate mixed-input run across 32 seeds and three starting contracts checked 518,400 ticks, including 436 busts and four timeouts. Actor positions, headings and the camera stayed finite, controlled actors and patrols stayed outside solids, and the patrol count matched the dial. |
| Storage | No runtime storage calls were found. A real-time title/start/pause/resume run also passed with a throwing localStorage getter. |

## Bugs found and fixes

| Reproduction or player-visible problem | Fix location and behavior |
| --- | --- |
| Park at (450, 169), facing east under the station building. The nominal driver's door lies inside the solid tile. Every attempted re-entry failed. | `src/sim.js` · `byDoor`, and `src/world.js` · `clearPath`. Retain the 24 px door limit and check the walker's clearance to the accessible car body. |
| Drive straight past the booth into the sea wall. A live patrol could sit about 40 px away indefinitely, keeping the dial hot without ever making contact. | `src/sim.js` · `moveTuner`. Check the approach to the patrol's actual stopping distance. Scenery behind a reachable signal no longer blocks the direct approach. |
| Long-running traffic froze around (1152, 544). On seed 3, perpendicular queues blocked the junction owner and eventually all eight cars stopped. | `src/actors.js` · `junctionPriority` and `moveStreetActors`. Measure arrival and stopping distance from the shared crossing center, giving the owner room to clear turning traffic. Arrival tick and ID still settle priority. |
| A second patrol could inherit 119 ticks of contact from the patrol REPLAY just diverted. The following tick could bust the player immediately. | `src/sim.js` · `updateTuners`. Track continuous contact per live patrol, reset on diversion or separation and display the highest remaining contact time. |
| The recorder still contained the broadcast take while the echo played. Cooling could leave the echo holding a reference to a removed patrol. A failed opening take could influence the next call after a clean retry. | `src/sim.js` · `updateReplay`, `updateTuners` and `resetCall`. Transfer the path into playback, release the removed target and reset the opening director input on retry. |
| The spawn filter protected the player and other cars but allowed a socket as a patrol entrance. A player could also leave the coupe at a distant curb, walk to the sign and flip it. | `src/sim.js` · `summon`, `objective` and `interact`. Reserve 48 px around bay centers at spawn. The button requires the coupe in its marked bay, and the objective points back to the car when parked elsewhere. |
| Ending a shift mid-call required reloading the page. Holding Enter could activate the newly focused menu button. | `index.html`, `src/ui.js` and `src/main.js` · `quit`, `beginShift` and keydown. End shift is available from pause, pit stop and offer. It returns to the title. A fresh start clears shift state, including the debug capture freeze. Repeated Enter events cannot buy or accept. |
| A moving exit attempt had no feedback. Delivery taught the stop duration after parking had already started. The Escape timer disappeared on foot. The README still described three deliveries. | `src/sim.js` · `interact`, `src/view.js` · `paintHud`, Controls and README. The opening gives Dot's line, then the half-second parking instruction. Sabotage prompts distinguish approaching the bay, parking and exiting. Escape keeps its deadline beside the on-foot prompt. |

The rule corrections affect pursuit near walls, patrol spawn clearance, continuous contact, parking for Sabotage and the director's input after a retry. Traffic now queues farther back. Fees, upgrade parameters, deadlines, grade thresholds and the 60 Hz step retain the P1 values.

## Reproduction and captures

From the repo root, serve the game in one PowerShell window.

```powershell
python -m http.server 8000
```

In another window, run both suites. The optional `--shots` flag writes the four PNGs when used with the full browser matrix.

```powershell
node tests/p2.mjs
node tests/p1.mjs --matrix --edge --shots
```

The three call images use frozen seed-7 game frames. The results capture comes from the earned Silver run. All four decoded at 1280 × 720 and were visually inspected. [Delivery](../shots/p2-delivery.png) · [Sabotage](../shots/p2-sabotage.png) · [Escape](../shots/p2-escape.png) · [Results](../shots/p2-results.png)

## Remaining risks and next polish

The first-time walkthrough used deliberate reading pauses and browser mouse/keyboard input. An uncoached human playtest, Firefox/WebKit coverage and a low-end GPU frame-time measurement remain open. The scripted completion times measure an experienced route. The game currently keeps settings and scores in memory.

Ranked by expected impact for judges:

1. Make the instant of diversion readable with sound off. Briefly accent the single tuner that changes target and the start of its pink tether, especially when the live car and echo overlap.
2. Distinguish a booth bay, billboard button and driver's door at driving scale. Use the same shapes on the street, HUD and minimap so the on-foot return trip is legible at a glance.
3. Give each district a recognizable landmark on the approach. Keep the geometry around its curb visually quiet so signs, parking stripes and the coupe stay readable.

