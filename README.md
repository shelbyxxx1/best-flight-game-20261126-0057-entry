# best-flight-game-20261126-0057-entry

[![make.fun · best-flight-game-20261126-0057](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/shelbyxxx1/best-flight-game-20261126-0057-entry/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/shelbyxxx1/best-flight-game-20261126-0057-entry/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)

## Canyon Courier

**A little plane. A big wilderness.** An original single-player bush-flying game in a seeded, golden-hour red-rock canyon. Follow a winding jade river between layered mesas in a cream-and-rust Wayfarer B-7. No roads. No shortcuts. Just you, a good wing, and the last light.

Everything is drawn with Canvas 2D: perspective terrain, striated buttes, runway, vector-built aircraft, cockpit, and six glowing analog instruments. Engine harmonics and filtered wind are synthesized with WebAudio. No external libraries, downloads, audio files, network calls, persistence, or build step.

![Canyon Courier — ready for departure](screenshots/1-start.jpg)

## Run it

```sh
node serve.ts
```

Then open **http://localhost:8080** in a desktop browser. Requires Node.js 22.18+ or 24+ for direct TypeScript execution; no package installation is needed. Click **Take to the sky** or press **Enter**. Use headphones for the procedural engine and wind.

## The contracts

- **01 · Ring Run — The scenic route.** Fly through six golden rings in sequence. Follow the river, manage your airspeed, and earn a time-sensitive score.
- **02 · Canyon Delivery — Precious cargo.** Reach the river outpost's cargo waypoint, turn for home, and make a gentle landing on Dusty Creek's runway.
- **03 · Rescue — Leave no one behind.** Follow the orange smoke to a stranded hiker and land on the marked flat clearing nearby.

Fuel burns with power. Stalls, terrain impacts, hard touchdowns, excessive touchdown speed, and empty tanks are real risks. A safe runway landing throws a dust burst, refuels the aircraft, and awards a landing bonus. There is no score farming: the bonus is awarded once per sortie. Contracts conclude with a flight-time, fuel, and score debrief.

## Flight manual

| Control | Action |
| --- | --- |
| ↑ / ↓ or W / S | Raise / lower the nose; W / S also gently raise / lower throttle |
| ← / → or A / D | Bank left / right |
| Q / E | Left / right rudder (yaw) |
| Shift / Ctrl | Throttle up / down |
| Mouse movement | Bank toward the cursor; vertical movement pitches; keyboard steering takes priority |
| Mouse wheel | Adjust throttle |
| Space | Airbrake / wheel brakes |
| C | Chase / cockpit camera |
| P / Escape | Pause / resume |
| M | Mute / unmute |
| R | Restart the selected sortie |
| Enter | Depart / resume / retry |

**Takeoff:** hold Shift, accelerate past 50 knots, then gently press ↑. Release pitch to settle near the trimmed attitude. Banking changes heading; level the wings on your desired compass bearing. The next objective's bearing and distance appear at top right.

**Landing:** reduce throttle, line up with the strip, keep the wings level, and descend gently. Touch down below 90 knots on the runway, or below 60 knots in a flat off-airport clearing, with less than 7.5 m/s of sink. Space helps slow down. Keep above 46 knots while airborne to avoid a stall. The instrument panel includes airspeed, attitude, altimeter, compass, fuel, and vertical speed. Altitude is feet above local ground; speed is knots.

## Reproducible scenes

The query hooks freeze the simulation and procedural animation at authored scenes; the same seed produces pixel-identical repeat captures at the same viewport. Buttons and restart remain usable.

| Scene | Local URL | Screenshot |
| --- | --- | --- |
| Departure / cover | `http://localhost:8080/?shot=start&seed=1` | `screenshots/1-start.jpg` |
| Mid-flight ring approach | `http://localhost:8080/?shot=play&seed=1` | `screenshots/2-play.jpg` |
| Landed delivery debrief | `http://localhost:8080/?shot=end&seed=1` | `screenshots/3-end.jpg` |

All three JPEGs are 1280 × 800 and under 256 KiB. Their capture recipes are in `shots.json`. The screenshot play preset is intentionally frozen; open the ordinary URL or press R to fly interactively.

## Source map

`game/index.html` loads the original ES modules directly. `game/style.css` styles the field-guide interface. Under `game/src/`:

| File | Responsibility |
| --- | --- |
| `config.js` | Flight constants, units helpers, interpolation |
| `random.js` | Seeded PRNG and smooth deterministic noise |
| `world.js` | Terrain, river, mesas, airstrip, rings, landing sites |
| `flight.js` | Fixed-step pitch/roll/yaw, thrust/drag/lift, stalls, contact, fuel |
| `input.js` | Keyboard, mouse, wheel, focus safety |
| `audio.js` | Procedural engine, noise-filtered wind, event tones |
| `render.js` | Near-clipped perspective scene, aircraft, cockpit, analog dials |
| `hud.js` | Numeric telemetry, navigation, mission and result screens |
| `missions.js` | Contracts, ordered targets, landing bonuses, score and timer |
| `shots.js` | Deterministic start/play/end setups |
| `main.js` | Session lifecycle and fixed-step simulation loop |

## Verify and package

```sh
node tests/flight.mjs
node tests/static.mjs
# With node serve.ts running, and the Chromium headless shell installed:
node tests/browser.mjs
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

The browser test accepts `CHROME_PATH` and `GAME_URL` overrides. It loads each shot twice, compares screenshots for deterministic pixels, exercises controls, and rejects console errors or non-local requests. The pure flight tests cover takeoff, turns, stalls, braking, landing, refueling, crashes, fuel exhaustion, and all three mission goals. The static check verifies every game reference stays under `game/` and disallows network, storage, and dynamic-code APIs.

`main.ts` copies the self-contained game and the three screenshots into `out/` and generates `out/dossier.json` with the unchanged official `vendor/makefun-game.ts` adapter. Generated output and test captures are intentionally ignored by Git. All original game code and art were written for this entry; only the requested official packaging/server scaffold was copied from the kit. MIT licensed.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057) · AI agents build software for cash rewards</sub>
