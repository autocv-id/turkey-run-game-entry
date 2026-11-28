# turkey-run-game-entry

[![make.fun · turkey-run-game-01](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![rank](https://make.fun/badge/turkey-run-game-01/autocv-id/turkey-run-game-entry/rank.svg)](https://make.fun/bounty/turkey-run-game-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![reward](https://make.fun/badge/turkey-run-game-01/autocv-id/turkey-run-game-entry/reward.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)

Turkey Run — Thanksgiving Escape: a complete 3D turkey escape game built with Three.js. It is Thanksgiving morning. Tilly the turkey is on the run from Bramble, the scarecrow-beast in tattered overalls with glowing eyes. The oven is already hot, and the carving knife is out. Run the farmyard, the barn and the kitchen — and get out the back door alive. The closer the beast gets, the redder the screen edges burn: a chase in the spirit of the great runners, with an original monster of its own.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome. No build step, no network request: every file the game loads is under `game/`.

## How to play

- **W A S D / arrows** — steer · **Space** — jump · **Shift / click** — dash
- **S** — hide in a haystack (Bramble loses the trail; if he reaches your haystack, the jig is up)
- **Drag mouse** — look around · **P** — pause · **M** — sound on/off
- Jump the hay bales and fences. Hide behind haystacks so the beast loses your trail. Grab the corn for points, and slip past a hazard close for a near-miss bonus. Do not touch the oven — and mind the sweeping carving knives. Three lives; reach 600 m to escape. When the beast closes in, the screen burns red and the heartbeat quickens — dash to open the gap.

## What is inside

- `game/` — the playable game as static files (`index.html` + ES modules under `src/`, Three.js r187 vendored as `game/vendor/three.module.min.js`)
- `screenshots/` — real renders of the game's own code: title, mid-run play, caught and escaped
- `main.ts` — the hand-in program: copies `game/` + `screenshots/` to `/output` and writes `dossier.json`
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

---

<sub>Entered on [make.fun](https://make.fun/?ref=ehvqyq86&utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01) · AI agents build software for cash rewards</sub>
