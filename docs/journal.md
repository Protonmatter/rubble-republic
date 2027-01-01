# Project journal

[Handbook](README.md) · [Current build and evidence](company-line.md) · [Player walkthrough](player-walkthrough.md) · [Developer walkthrough](developer-walkthrough.md)

## Merged history

Read down the table for integration order. Two changes landed through another branch. PR #2 went into #1, and #7 went into #6. All seven are included in [main at 45b5056](https://github.com/Protonmatter/rubble-republic/commit/45b5056d170f68c3162ee36d7343e6196addd45b).

| Pull request | Merge commit and destination | What reached the game |
| --- | --- | --- |
| [#2](https://github.com/Protonmatter/rubble-republic/pull/2) | `0c64b7e` → #1 | Repaired co-op credit and checkpoint recovery. Introduced demolition contracts, a test yard and two standalone Docklands jobs. |
| [#1](https://github.com/Protonmatter/rubble-republic/pull/1) | `818f1e5` → main | Imported the game and folded in #2. The starting campaign had 32 sites, one simulation, a relay, an offline build and desktop packaging. |
| [#3](https://github.com/Protonmatter/rubble-republic/pull/3) | `9c105be` → main | Added turning structures, chain reactions, panicked staff, throws, hero-specific melee, backflips and new sound effects. Hardened rollback and level completion. |
| [#4](https://github.com/Protonmatter/rubble-republic/pull/4) | `81acadf` → main | Improved save recovery, personal progress, split views, contract feedback, site balance and delayed demolition credit after a player leaves. |
| [#5](https://github.com/Protonmatter/rubble-republic/pull/5) | `af66724` → main | Added the 40-site campaign, six specialists, equipment, Workshop, replay modes, illustrated profiles and room recovery. Adjusted the Auditor in NG+. |
| [#7](https://github.com/Protonmatter/rubble-republic/pull/7) | `59a8198` → #6 | Added diggable service rooms, longer railway routes and more structures. Fixed rescue attribution, the final crane on 42 and mixed-build joins. |
| [#6](https://github.com/Protonmatter/rubble-republic/pull/6) | `45b5056` → main | Integrated the complete Company Line, 48 sites, 13 bosses, rank III choices, drills, circuits and synchronized crew play on protocol 12. |

The entries below preserve earlier measurements and contemporaneous limitations. Use the [latest verification](#company-line-integration) for the integrated build.

## Original build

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
| `tools/art/cards.ts` | Historical review exporter. For the expanded roster, see the [current art workflow](republic-art.md#5-rebuild-and-verify). |
| `tools/package.ts` | Desktop packages |

## Original build checks still open at the time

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

## 2026-12-29 weight and chaos

The [design](superpowers/specs/2026-12-29-weight-and-chaos-design.md) answers the note that shooting, reactions, impact, levels and chain reactions felt flat.

What changed:

- **Structures topple.** Cut the feet on one side and the whole thing turns about the last foot, sweeps through what is in the way and sets off the next one.
- **Chain props.** Loads on ropes, gas tanks that jet before they blow, pipe racks that roll, and a survey spire that falls after its charge.
- **People react.** Staff panic, trip, get thrown and hit each other. Office temps, porters and landlords are new.
- **Fourteen melees**, each with its own tool, reach and effect. Hold to lift, let go to throw.
- **Every mission** has a set piece, a crowd and, in several, a different goal. Mission 7 is now a hunt.
- **Picture.** Closer camera with look-ahead, distinct outlines for every hero and enemy, a run of their own for every hero, tumbling bodies, blood and soot that stay on the tiles, tracers, bigger muzzle flashes and explosions, camera punch, furniture and plants.
- **Interface.** Hero cards, drawn site plans, goal wording that names the thing to break, and a lower-profile mission banner.

Bugs found on the way:

- A billboard that broke by falling, or was hit late in a tick, vanished without being counted. That could leave a mission impossible to finish. Fixed, with a test.
- Only the first local player earned hero mastery on a shared screen. Fixed, with a test.
- Loose ceilings killed heroes who merely touched them. A straight fall must now drop 13 px first.
- The bot followed stale routes while bouncing on a cap. It now walks off and replans.
- Mission 19 asked for near-perfect jumps between its rest pylons. They are wider and closer, and three drones and a sniper are gone.

Measured on the build container:

- 115 tests pass. The bot finishes 32 of 32 missions at the CI settings, each on the first try.
- Normal with 3 lives, one bot, three seeds: 27, 24 and 26 of 32 on the first try. After four tries each seed missed one mission (21, 30 and 28). Two bots: 28 first time, all 32 within four tries.
- A step takes 0.15 ms or less at the 99th percentile. Rare single steps reach 20 to 35 ms with four processes running.
- In Chromium with software rendering, a three-tower collapse and twelve overlapping blasts both held 60 frames per second. No frame took longer than 34 ms.
- The menu playtest, the three-browser online run and two packaged Linux x64 copies playing together all pass. Ten shared state hashes matched.

Not verified: sound by ear, physical gamepads and phones, real internet play, the macOS, Windows and Linux arm64 packages, and how it feels to a person.

## 2026-12-29 backflips and blasts out of sight

Playtest notes: a special thrown and then left behind seemed to vanish without exploding, and heroes need a second jump.

- **What was wrong.** A survey threw every lobbed special from many spots in 31 missions while walking away. All 445 sticks of dynamite went off, but off screen there was nothing to see and the sound was faint. Three cases really did end in silence: bottles, bombs and rockets that ran out of flight time in the air, and anything that fell out of the bottom of the map.
- **Now** nothing explosive fizzles. Lobbed ones fall until they land, the rest burst where they are. Your own live charge shows at the edge of the picture with its fuse, and its blast lights up that edge, shakes the view and stays loud.
- **Backflip.** Every hero can jump once more in mid-air, drawn as a full backwards turn. Hook gets a third jump and Whisper a dash after the flip. A press just before landing still counts as a normal jump. Hold Down to skip the flip.
- The protocol is now 4. Six tests cover both changes.
- 121 tests pass. The bot finishes 32 of 32 at the CI settings, 29 on the first try (11, 17 and 32 took two). On Normal with 3 lives, one bot and one seed, it cleared 25 first time and missed two after four tries. Mission 11 failed 4 of 8 single tries against 3 of 8 before the change.

## 2026-12-29 PR 3 regression checks

- Cutting a crane rope no longer swallows an impact explosion. A porter's lit bottle survives the blast that releases it. Reinforcements arrive in time order, and distant debris is culled again.
- Hit freeze pauses hazard clocks and keeps short button presses through rollback. The practice targets can be grabbed, thrown and used again. Hosts, guests and the relay now use protocol 5.
- Missions 21, 30 and 32 have checkpoints on the approach to the fight. The lift in 28 moves faster and two overlapping drone attacks are gone.
- All 150 tests passed locally. On Normal with three reserves, the default seeds and up to four 300-second attempts per mission, solo bots went from 30 to 32 clears and pairs from 31 to 32. First attempts improved from 25 to 29 solo and from 29 to 30 in pairs. These runs measure bot completion. Human playtesting is still needed.

## 2026-12-29 PR 4 review fixes

- **Mission 32.** The new wall stood between the last ladder and the new one, so the only way out was to shoot through the roof. The last ladder now carries on to the roof, with the wall on its closed side for when it breaks, and the ledge is open again. The level, the arrow and the marker share one column (`FINAL_CLIMB`).
- **Mission 3.** The rescue ladder ended above spikes and cut a hole in the bridge. It now starts under the planks and ends on the captive's ledge. The sign says how to drop through.
- **Mission 1.** The cave shaft swallowed a guard and anyone walking past. A plank covers it. Down and jump opens it, up and jump leads out.
- **Saves.** Erase and New republic reported success over a damaged save that was never replaced. A confirmed fresh start now replaces it, keeps the original in `rubble-republic.save.damaged` and leaves the readable backup alone. An erase that cannot be stored says so and changes nothing.
- These bugs passed the bot runs, so the new tests walk each route with plain movement and no weapons.

## 2026-12-29 PR 4 regression pass

- Importing over damaged data keeps the last readable backup. Both a successful restore and a failed write have regression coverage.
- Checkpoint and rescue announcements wait for confirmed inputs. A late movement correction can cancel either event without playing a false cue.
- When a crane arm or mast collapses, the game credits the player who cut it if the falling section contains the load’s attachment. Tests cover M10, M29 and two cranes falling together.
- In Crane Strike, the bot frees both workers before shooting the tower. In the campaign, bots can jump to damaged ladders, climb through a plank and reconsider a nearby rescue on their next life.
- M11 has a safer recovery lane. M13 and M19 have places to land after a missed crossing. Movement tests cover the return jumps without weapons.
- The [Normal campaign rerun](playtests/next-build.md) finished all 320 cases. Crews cleared 311 on the opening attempt and 174 without a wipe.

## 2026-12-30 PR 4 credit, save and split-screen fixes

- **Contract credit.** Fires, blasts and props now carry `by`, the player who set them off. It is separate from `own`, which decides who a blast can hurt, so barrels stay dangerous to the crew. Burning the M5 scaffold and shooting the barrel beside the M13 chimney both count. Things that go off by themselves credit nobody.
- **Debris.** Stability checks from a crew cut run before ordinary ones, so rubble touching a crane on the same tick cannot take the credit.
- **Restore.** The undo copy is the progress on screen. After a failed save the disk is older, and clears earned since then used to be lost.
- **New republic.** When the new campaign cannot be saved, the screen says why and asks again before it starts.
- **Save & recovery.** Leaving Options cancels a half-confirmed erase. Its timer used to redraw the next screen and drop the chosen file.
- **Three and four player split.** Half-scale panels start on whole pixels. Odd camera positions used to show the background between map chunks. The browser check draws solid ground over two backgrounds and expects no difference.

## 2026-12-30 PR 4 follow-up and player controls

- **Collapse order.** Giving crew cuts priority changed which groups fell first on Mission 31. Restoring the original order let a pair on seed 11 finish in 78 seconds with no wipes. Each crane now remembers which cut severed its mast or arm until the hook falls or the stability check ends. Hitting the counterweight cannot take credit.
- **Delayed effects.** Fire cannot replace the shooter of an already destroyed barrel. Pending barrel blasts retain the source through a disconnect. The crew can still earn the contract and a replacement player gets no personal score for the previous player's crane cut.
- **Progress.** Play without saving disables all automatic writes for that session. The player can export or explicitly enable saving with a backup. Restore now preserves edits to the Test Yard even if its first save failed. The preview shows local and incoming counts and lets the player cancel.
- **Shortcuts.** Next mission and Find stamp show the brief before launching. The Test Yard now has a tile count, save status and a 50-edit history that includes clearing the grid.
- **Balance.** Both runs of the [Normal campaign matrix](playtests/next-build.md) finished all 320 cases in 334 attempts. Solo seed 37 on Missions 5 and 13 merits a human playtest.

## 2026-12-30 PR 4 restart and guest credit follow-up

- **New Republic.** When storage fails, compare the campaign on screen with the last saved copy before starting over. If progress would be lost, offer a direct export and require a separate discard confirmation. The export contains the latest progress and Back preserves the selected difficulty. A saved campaign with stamps earned out of mission order avoids a false warning.
- **Departing guests.** In Mission 1 the first three pipe kills used to give a replacement guest 15 points. Rolling pipes now keep moving without crediting the replacement. The same rule covers projectiles, delayed blasts and thrown enemies. Sticky charges and dynamite can still earn the crew a Mission 29 bonus after their owner leaves. Normal and Ironhard retain their own friendly fire rules.
- **Crane footing.** The tile directly below the mast is part of its support. Cutting it can earn the bonus even if debris queued the first stability check. The hook must still detach. Regression cases cover Missions 10 and 29, enemy cuts and restored snapshots.
- **Balance check.** All 320 Normal cases cleared. The 334 attempt records, including events, matched `f7eb50f` exactly. Crews cleared 311 cases on the first attempt and 174 without a wipe.

## Docklands and Republic Art

PR #5 extended the numbered campaign to sites 33–40. This is distinct from the two Docklands side jobs that shipped with #2. The [implementation record](superpowers/plans/2026-12-30-docklands.md) covers the presentation settings, belt, four-player play, Docklands builders, challenge rules, events and Workshop. Six recruits brought the roster to 18. The original [illustration pass](republic-art.md) covered 11 bosses and the dispatch radio, with local Night shift outfits, prints, combat portraits and a printable guide.

The final review fixed roster redraws with quoted names, Derby scoring on player-built concrete, stale relay batons, idle hosts with spectators and reconnecting to a full room. The Auditor's solo NG+ pressure prompted a longer escort interval. The current interval also applies at site 48. Saved progress remained at version 1.

## Company Line integration

The six updates added objective and danger cues, controllable demolition and bracing, alternate specials, crew coordination, the eight-site railway and repeatable endgame jobs. The underlying simulation now has a two-chapter boundary. Site 40 ends the original campaign and 48 ends the railway. The original NG+ gate checks all of 1–40. Three drills, phase practice, Workshop tests and replay jobs have distinct credit rules.

**Review findings and fixes**

- [PR #6](https://github.com/Protonmatter/rubble-republic/commit/9a0684e) retained the first freight route on 46, kept the pursuing rig on 47, refreshed host-only controls during migration, reset countdowns on destination changes, restored selected practice phases and preserved failed light and ladder contracts across retries.
- [PR #7](https://github.com/Protonmatter/rubble-republic/commit/a0e2f13) isolated the operator rescue on 42, used required passengers for 45 and moved the last obstruction out of the crane drop on 42. Both preview builds had shared protocol 10 even though the maps differed. The corrected base used 11. The expanded maps use 12. Mismatched guests and spectators are refused in both directions.
- The eleven new regressions cover six simulation cases in [line-retries](../tests/line-retries.test.ts), three in [railway](../tests/railway.test.ts), one in [net](../tests/net.test.ts) and an open-roster host transfer in [line-check](../tools/line-check.ts). The browser case is separate from the Node test count.
- The solo NG+ boss retry rule keeps reached phases and defeated bosses outside Ironhard. It helps when a player beats a boss without a flag and falls on the way to extraction. An additional 100-case check on site 46 produced 99 opening clears. The solo NG+ bot at seed 212 timed out in a trench and won on attempt two. Keep this separate from the standard seeds.

**Evidence for the merge**

Both pull requests passed their checks before #7 joined #6. The combined commit passed all ten jobs before #6 joined main. GitHub reported zero changed files between `a0e2f13` and `59a8198`, and again between `59a8198` and `45b5056`.

| Check | Observed result |
| --- | --- |
| [Combined CI](https://github.com/Protonmatter/rubble-republic/actions/runs/53055940647) | 356 Node tests, browser scenarios and server image passed |
| [Campaign and network](https://github.com/Protonmatter/rubble-republic/actions/runs/53055940646) | 480/480 Normal and 480/480 NG+, with zero resyncs in 108,000 four-client ticks |
| [Desktop rehearsal](https://github.com/Protonmatter/rubble-republic/actions/runs/53055940651) | All six application launches passed, covering macOS, Windows and Linux on x64 and arm64 |
| [Main after merge](https://github.com/Protonmatter/rubble-republic/actions/runs/53057116036) | CI passed on `45b5056` with 356 passed, zero failed and zero skipped |

See the [matrix breakdown](company-line.md#balance-and-validation) for first attempts and wipes. The [human test sheet](playtests/company-line.md) keeps controller, touch, onboarding and real-network observations separate. A tagged release has its own workflow.
