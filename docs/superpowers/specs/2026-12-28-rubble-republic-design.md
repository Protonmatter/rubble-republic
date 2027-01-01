# Rubble Republic: design

**Design history** · This proposal describes the original campaign. The [current handbook](../../README.md) covers both chapters. See [RR-0001](../../rfc/RR-0001-simulation.md) for simulation rules and [RR-0002](../../rfc/RR-0002-netcode.md) for the protocol 12 relay.

Approved by Proton on 2026-12-28. Engine: TypeScript + Electron. Tone: over-the-top action comedy. Delivery: files and a private GitHub repo.

**Premise.** MONOLITH Inc. is paving the planet into one continuous car park. The Rubble Republic, a nation of fired demolition workers, objects.

**Normative documents:** RR-0001 (simulation), RR-0002 (netcode), RR-0003 (content), RR-0004 (art).

**Pillars**
1. The level is the toy: shoot a route, drop a building, dig under the problem.
2. One hit kills you, one captive saves you.
3. Four friends, one bad plan.

**Units**

| Unit | Job | Depends on |
|---|---|---|
| `src/sim` | Rules, physics, AI, bosses, phases | `src/content` data |
| `src/content` | Heroes, enemies, weapons, missions, story | nothing |
| `src/net` | Protocol codec, rollback session | `src/sim` |
| `src/server` | Relay, rooms, static hosting | `ws`, protocol codec |
| `src/client` | Render, audio, input, menus | all of the above |
| `src/bot` | Path planning and play, for tests and AI teammates | `src/sim` |
| `tools/art` | Sprite, tile and font generator | nothing |
| `electron` | Desktop shell, in-app hosting | server bundle |

**Acceptance gates:** typecheck, unit tests, 32 of 32 bot clears, determinism and rollback equality tests, network soak with lag and drops, frame-time measurement, six packages built.
