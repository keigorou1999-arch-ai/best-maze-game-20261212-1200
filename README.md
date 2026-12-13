# best-maze-game-20261212-1200

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/keigorou1999-arch-ai/best-maze-game-20261212-1200/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/keigorou1999-arch-ai/best-maze-game-20261212-1200/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

**Ebbway** is a tide maze. Five sea caves, each a maze whose floor has a height from 0 to 9. The sea rises and falls on a clock, so low passages flood and drain while you walk. Your chart inks itself in as your lantern shows the rock, tinted by height so you can read what floods first. If deep water catches you, the sea sweeps you back to the last cairn and adds 10 seconds. A pick breaks cracked walls; a driftwood plank lifts one floor cell 3 units clear of the tide. Each run is timed per cove against par, with steps, sweeps and tools counted.

- Keyboard: WASD or arrows to walk, Q pick, E plank, R retry the cove, Esc pause, M mute.
- Mouse: click a charted cell (in the view or on the chart) to walk there along a route that is open now; click a cracked wall beside you to break it; right-click floor beside you to lay a plank.
- Coves: Limpet Steps (19×19), Gullwing Cut (23×23), Brine Hollow (27×27), Kelp Cathedral (31×31), Drowned Bell (35×35). Each is larger, with a quicker tide that climbs higher.

Everything is plain ES modules under `game/` with no build step and no network request; the sounds are synthesised with Web Audio.

## Run it

```sh
node serve.ts    # then open http://localhost:8080
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts    # write the hand-in
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>
