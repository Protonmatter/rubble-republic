# Project journal

Date: 2026-12-28. This file records the steps, the reasons behind them, and what is still untested.

## Steps

1. Wrote the design spec, the plan and four RFC-style documents before the code.
2. Built the simulation with no browser in it, so tests and bots can run it thousands of times faster than play.
3. Wrote the 32 missions as code, then a bot that plays them.
4. Drew all art from code and reviewed it as contact sheets on a design canvas.
5. Built the client, sound, input, menus, rollback netcode, server and desktop shell.
6. Tested through the real menus with three browsers, and with two copies of the packaged Linux app.
7. Packaged for six targets.

## Decisions and why

| Decision | Reason |
| --- | --- |
| TypeScript and Electron | One code base for desktop, browser and server. Both CPU types are supported on all three systems. |
| Rollback, not a server simulation | Movement answers at once at any ping, and a lobby server costs almost nothing because it only relays inputs. |
| Own sine table, seeded random numbers, no clock | Players on different CPUs must compute the same world bit by bit. |
| Lobby server assigns the tick of each join and command | Everybody applies it at the same moment without a vote. |
| Art from code | The style stays the same across 856 sprites, and any change is one command. |
| A bot as the release gate | "Can each mission be finished?" is a question for a machine, not an opinion. |

## Problems found by testing

| Found by | Problem | Fix |
| --- | --- | --- |
| Bot | Metro alcoves could not be reached, and trains came too often | Ladders and a longer period |
| Bot | Burnt bridges could leave players with no way across (mission 3) | The gorge has a floor |
| Bot | The final arena could lock players out (mission 32) | Bedrock ledges and slower lava |
| Bot | The pyramid fell in on itself (mission 14) | Narrower halls and bedrock posts |
| Bot, 4 players | A tower that fell on the escort cart blocked it for good (mission 13) | The cart grinds through what lands on it |
| Bot | Two riot shields facing a hero never ended | A guard breaks after 10 blocked damage |
| Test | The mech pickup gave its gun but no mech | Order of checks in `grant` |
| Three browsers | One press on Host opened two rooms, because the click also submitted the form | Plain buttons, and Enter handled on its own |
| Netcode test, some runs | A snapshot could be sent before its history was repaired, and a replay forgot the inputs of a player who had just left. Both led to a short desync that the hash check then repaired | `confirmed` now stops at unrepaired history, and old inputs stay valid. `tests/rollback.test.ts` compares 40 random arrival patterns with a straight run |

## Scripts for repeated steps

| Script | Use |
| --- | --- |
| `tools/bot-run.ts` | Plays missions with bots. `node tools/bot-run.ts 13 --players=4` |
| `tools/bot-trace.ts` | Prints a mission as text while a bot plays, to see where it is stuck |
| `tools/online.ts` | Three browsers host, join, play, chat and lose their host |
| `tools/desktop.ts` | Starts two copies of a packaged build and plays online between them |
| `tools/shots.ts` | Screenshots of any mission, menu or cutscene |
| `tools/art/cards.ts` | Review sheets for the design canvas |
| `tools/package.ts` | Desktop packages |

## Not verified

- The macOS, Windows and Linux arm64 packages were built but never started. Only Linux x64 ran. `release.yml` starts each package on a matching machine when a `v*` tag is pushed.
- The two GitHub workflows and the Docker image have not run yet. The build container could not reach the npm registry.
- Sound was checked for errors, not by ear.
- Physical gamepads and phones.
- Play over the real internet. Lag, jitter and rejoining were simulated up to 180 ms.
- Balance and fun with human players. The bot proves that missions can be finished, not that they feel right.

## 2026-12-29 demolition playtest

The [implementation plan](superpowers/plans/2026-12-29-demolition-playtest.md) records the design, acceptance criteria, reproduction commands and next playtest. The reviewed baseline was the source in draft PR #1 at 0a668da. The playable update preserves the 32 mission IDs and adds separate special jobs. The network protocol changed to 2. The profile still reads version 1.

- Automated tests cover flag restoration, Ironhard, a predicted win reversed by rollback, personal guest credit, collapse contracts, the weekly boundary, survival, all eight rush stages, Docklands, editor isolation and release ordering.
- The reachability runner cleared 32 missions. Using three reserves per player, the solo runner cleared 29 and the pair cleared 32. Solo missions 11, 19 and 28 are investigation targets. Human playtests should guide balance changes.
- Local Chromium checks covered two host histories, a fresh guest profile, keyboard rebinding, F2, vertical and horizontal separation, four views, touch emulation and dedicated server host transfer. The three-browser rate fell to 45 ticks per second during competing verification work and returned to 60 in isolation. No shared hash differed.
- Two packaged Linux x64 instances joined the same room. Leaving the built-in server closed the session and returned the guest to the title. The five other native platforms still need their matrix runs.
- A clean Docker build failed during the npm install step here. Mounting the local package cache for an offline install allowed the same build and runtime to be tested. The health endpoint initially worked while root-owned assets returned 404 under the unprivileged server. The runtime now grants read access. The page, script, stylesheet, atlas and font all returned 200.
- Both workflow files were parsed locally. Tagged builds now stage artifacts before the six native checks. Only the final publish job has write permission. GitHub Actions, real internet sessions, hardware input, listening tests and human playtests remain outstanding.
