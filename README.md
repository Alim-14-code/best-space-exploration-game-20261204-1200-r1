# ASTRAEUS DRIFT

[![Best Space Exploration Game](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![Rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/Alim-14-code/best-space-exploration-game-20261204-1200-r1/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![Reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/Alim-14-code/best-space-exploration-game-20261204-1200-r1/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

Pilot the survey ship **Kestrel** and chart the uncharted **Veil Reach**. Seven
named worlds — Cinder, Verdant, Ferrum, Glaciem, Aurelia, Nimbus and Umbra —
each hide a different resource (Helion crystals, Ferrite, Xenodata) and a
different hazard. Thrust is Newtonian and burns fuel, so every route is a
decision: scan to reveal a world, fly close, and survey it to fill the Atlas.
Dodge the asteroid belt and the solar-flare zones — hull 0, or stranded on
empty tanks, ends the run. Complete the Atlas (all seven worlds) to win.

## How to play

- **W / ↑** — thrust (burns fuel, ship steers toward the mouse)
- **A / D / ← / →** — turn
- **S / ↓** — brake
- **E or click** — scan pulse: reveals nearby worlds' data (costs 2 fuel)
- **F** — survey a world in range, collect its resources
- **P** — pause · **M** — mute · **R** — restart · **Enter** — launch

The HUD shows fuel, hull, resources, the current sol and the Atlas count;
the discovery log lists every find, and the minimap charts the whole Reach.

## How to run

```sh
node serve.ts
```

Then open <http://localhost:8080> in a desktop browser. No build step, no
network — every script, image and sound is a file under `game/` (all art is
drawn on canvas, all sound is synthesized in code).

Screenshot scenes: open `http://localhost:8080/?demo=launch`,
`?demo=scan`, `?demo=discovery` or `?demo=atlas`.

## Layout

- `game/index.html` + `game/style.css` — page shell
- `game/src/config.js` — tuning constants
- `game/src/world.js` — world generation: stars, planets, hazards
- `game/src/ship.js` — ship physics and input
- `game/src/scan.js` — scan, survey and the discovery log
- `game/src/render.js` — all canvas drawing
- `game/src/audio.js` — synthesized sound effects
- `game/src/shots.js` — demo staging for screenshots
- `game/src/main.js` — game loop and state
- `main.ts` — hand-in program (copies `game/` + `screenshots/`, writes `dossier.json`)
- `serve.ts` — local static server for development
