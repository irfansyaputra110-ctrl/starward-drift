# starward-drift

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/irfansyaputra110-ctrl/starward-drift/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/irfansyaputra110-ctrl/starward-drift/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

**Starward Drift** is a complete, original space exploration game that plays offline in a
desktop browser from static files. You pilot the survey ship *Wayfarer* with real thrust and
drift across a procedurally generated star sector: nine worlds to find and scan, each hiding
its own discovery, a banded gas giant to scoop fuel from, the Kepler Gate station to dock at
for fuel and repairs, asteroid belts that punish careless flying, and derelict probes to
recover. Every scan fills the ship's discovery log; survey all nine worlds to complete the
sector. Fuel and hull are always ticking down, so every route is a decision.

- **Move:** W / ↑ thrust, A D / ← → turn, S / ↓ brake, Shift boost
- **Scan:** hold E or Space inside a world's scan ring
- **Star chart + full discovery log:** M or Tab — **Pause:** P or Esc
- **Waypoint:** click anywhere in space

## Run it

```sh
node serve.ts          # serves game/ on http://localhost:8080
node main.ts           # hands the game in: copies game/ + screenshots/ to /output with dossier.json
```

No build step and no dependencies: `game/index.html` and its ES modules are the whole game.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
