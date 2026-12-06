# Last Call on Pelican FM

Drive the overnight shift in Pelican Parish. Your coupe can broadcast a pink echo of its last six seconds on the road. While the tuners follow the recording, get the tape to the booth.

## Play locally

Run this from the game folder, then open [http://localhost:8000/](http://localhost:8000/).

```powershell
python -m http.server 8000
```

Any static HTTP server works. The browser loads the HTML, CSS and relative JavaScript modules from that server. After loading, the shift runs locally with zero gameplay requests.

| Input | Action |
| --- | --- |
| Enter or **Go on air** | Start a shift |
| W / ↑ | Accelerate |
| S / ↓ | Brake, then reverse |
| A / ← and D / → | Steer |
| Space | Handbrake |
| R | Broadcast a full, moving six-second take |
| Esc | Pause or resume |
| M | Mute or unmute |
| Enter on results | Start a new shift |

Follow the cassette pin to a striped bay and hold the car still for half a second. Each tape earns $60. A tuner within 240 px of your echo switches to the recording. Break live pursuit for four seconds to drop a wanted star. Two continuous seconds of contact with a live-target tuner sends you back to the start of the current call. Finish three tapes for Gold with zero recoveries, Silver with one, or Bronze with two or more.

Use `?seed=123` to fix the order of the last two calls and the cosmetic variations. `?debug=1&seed=7` starts on the pier approach. Add `&autodrive=1` to run the first delivery and REPLAY from the garage for capture.

## Architecture

The game uses a north-up 640 × 360 Canvas 2D view, a 48 × 36 tile city and a 60 Hz fixed simulation. Terrain and the minimap base are painted once per load. Cars, props, trails and HUD are drawn in Canvas, and menus are HTML.

| Module | Responsibility |
| --- | --- |
| `src/main.js` | Boot, keyboard input, mode transitions and fixed-step loop |
| `src/world.js` | Authored grid, collision, road routing and camera |
| `src/sim.js` | Driving, replay ring, pursuit, heat, retries and shift progression |
| `src/calls.js` | Seeded delivery order, parking and grade |
| `src/view.js` | Procedural artwork, camera rendering and HUD |
| `src/ui.js` | Menus, focus, announcements and results |
| `src/sound.js` | Synthesized motor and radio cues |
| `src/util.js` | Seeded randomness and math |

Codex assisted with implementation, procedural art code, delivery copy and verification. The shipped game runs deterministic JavaScript rules and synthesizes its own audio. Cover art is a separate production asset.

[P0 build and verification notes](docs/P0-STATUS.md) · [MIT License](LICENSE)
