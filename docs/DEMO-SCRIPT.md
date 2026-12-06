# Demo video script — Last Call on Pelican FM (~2:40)

Target: MP4/WebM, 1280×720, 2:35–2:50, under 300 MB, captions burned in (no voiceover needed; judges may watch muted). Music: synthesised retro synth bed (own asset, generated with numpy/WebAudio export). All gameplay footage captured from the real build (debug showcase seeds), never composited fake UI.

## Shot list

| # | Time | Picture | Caption / intent |
|---|---|---|---|
| 1 | 0:00–0:08 | **Title card**: key art + typed title "LAST CALL ON PELICAN FM", subtitle "a top-down pirate-radio getaway". | Hook: name + mood. |
| 2 | 0:08–0:22 | Live title screen → press Start → car at the pier, cassette in passenger seat, HUD appears. | "You're the overnight driver of a pirate radio station." |
| 3 | 0:22–0:45 | **The REPLAY turn**: drive the boulevard, six-bar recorder fills, turret appears, press R → pink echo car retraces the road, patrol's pink beam locks the echo. Split-second slow-mo highlight on the tether. | Core mechanic explained visually in 20 s. "Record six seconds. Broadcast a decoy." |
| 4 | 0:45–1:05 | Delivery call completes: park in the pier bay, 0.5 s hold, tape goes on air, station ident, +$60 receipt, next call card. | "Three calls per shift. Deliver the weather tape." |
| 5 | 1:05–1:25 | **Sabotage**: park by the billboard, step out (E), walk to the sponsor button, hold E — mouth snaps shut, pelican squawk, two stars light up, dash back to the car. | "Or take the sponsor off the air — on foot, with two new stars on you." |
| 6 | 1:25–1:50 | **Escape**: two/three stars, patrols converging; use REPLAY to divert one, thread a junction, park in the sign-off bay with a cold dial; caller dedication line, +$90. | "Escape is the payoff: cold dial, no contact." |
| 7 | 1:50–2:05 | Between calls: upgrade card (sticky tires / long aerial), buy, receipt shows old→new values. | "Spend the first fee on the car." |
| 8 | 2:05–2:25 | Sign-off screen: fees $230 / active time / recoveries / Gold / playlist / seed; press Enter → fresh shift, new seed changes street order. | "Every shift ends with a playlist and a seed to replay." |
| 9 | 2:25–2:40 | Montage of city details (autumn nocturne, echo trails, wanted stars, minimap) + end card: Play URL, repo URL, "built with Codex + Kimi + image generation, no runtime AI". | Call to action, honest tech credit. |

## Production notes
- Capture: headless Edge, `?debug=1&seed=<n>` hooks from the build; drive inputs with a CDP input timeline (the QA harness `tests/p1.mjs --edge` shows the pattern). Capture frames at 20–24 fps via CDP screenshots, or record the canvas in-page and export WebM.
- Encode: ffmpeg (H.264/AAC MP4) with drawtext captions using the game palette; crossfades only between major beats; no fabricated gameplay.
- Audio: a 3-minute synth bed generated locally (allow-listed in the hackathon rules as original work), ducked under UI calls.
- Captions must be readable at 720p and cover all key claims.
- Verify: play the final file end-to-end once, confirm duration/bitrate/size, and confirm the gameplay shown matches the submitted commit (record after final build; note commit SHA in description).
