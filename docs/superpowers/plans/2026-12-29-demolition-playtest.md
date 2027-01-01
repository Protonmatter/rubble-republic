# Rubble Republic demolition playtest implementation plan

**Historical implementation record** · [PR #2](https://github.com/Protonmatter/rubble-republic/pull/2) merged at `0c64b7e` into #1 and then reached main at `818f1e5`. The initial Docklands jobs were Crane Strike and Deep Storage. The numbered sites 33–40 came later. Use the [current human checks](../../playtests/company-line.md) for physical devices and [the journal](../../journal.md#company-line-integration) for the latest native results.

**Goal** — Turn the reviewed build into a playable co-op update that rewards changing the level, keeps earned progress and supports repeat runs.

**Architecture** — Keep mission objectives, crew counters and challenge rules in the deterministic simulation. Use the confirmed timeline for personal credit. Store profile records on the device, never in the host’s unlock list. Render device prompts and extra camera views entirely on the client.

**Stack** — TypeScript, Node 22.18+, Canvas 2D, Electron, WebSocket relay, esbuild, node:test and Playwright Core.

**Design references** — [Original design](../specs/2026-12-28-rubble-republic-design.md), [simulation](../../rfc/RR-0001-simulation.md), [netcode](../../rfc/RR-0002-netcode.md), [campaign](../../rfc/RR-0003-content.md). Baseline is PR #1 at 0a668da. Run tasks in order. Each step includes a check before advancing.

## Global constraints

- The existing 32 campaign IDs and version 1 saves must keep working. Separate bonus runs and editor tests from campaign progress.
- Run all gameplay through the same 60 Hz step. A late join, a rollback and a restored snapshot must agree. Bump the network protocol when adding state so incompatible peers get a clear error.
- Keep one to four seats, offline single-file play, controller and touch controls. Preserve the 60-reserve reachability test. Use Normal's three reserves for a separate diagnostic.
- Keep original art and existing audio. No accounts, analytics service, external downloads at runtime or automatic public release during testing.

## Review focus

1. Losing the last life at either escape flag must preserve the escape. A wipe before victory must leave the boss alive.
2. A replaying host and first-time guest must see the same win but retain their own mission history. A speculative win must never be saved.
3. Four humans separated horizontally or vertically must be able to see their own characters. Bots must never pull a human's view away.
4. A player with custom keys or a controller must be able to join, learn the current hero and return home. The local crew must not silently lose members when opening a room.
5. Challenge completion, a stale weekly seed, a malformed save and a user-built map must never give campaign credit or erase existing progress.

## Task 1 — Restore objectives, difficulty and credit

**Files** — src/sim/{state,step,props,players}.ts, src/net/protocol.ts, tests/progress.test.ts, docs/rfc/RR-0001-simulation.md.

- [x] Reproduce a replay, manual retry, timed wipe, Ironhard flag and both finale flags. Run `node --test tests/progress.test.ts`. The old build revives the boss, forgets depots and uses a flag on Ironhard.
- [x] Give each original object a stable identity from the deterministic builder order. Rebuild fresh terrain and enemies, then apply completed keys, gates, rescued workers, depots, spires, nests, escort and escape phase when restarting from a flag. Preserve elapsed time and counters to prevent farming records. A new mission resets them.
- [x] Use zero reserves on Ironhard and bypass flags, extra-life perks and reserve awards. Allow a teammate to rescue an eliminated friend. Keep the original full restart on a wipe.
- [x] Settle the win exactly once and track who was there. Keep room unlocks shared and profile writes separate. Exercise pack/unpack and re-simulation. Verify both flags yield one ship, no boss and a safe lava gap. Commit the simulation and tests.

## Task 2 — Give destruction and rescue a score

**Files** — src/content/{missions,campaign}.ts, src/sim/{world,step,props,state}.ts, src/client/{profile,progress}.ts, tests/contracts.test.ts.

- [x] Exercise a real support collapse, near miss, rescue, retry and repeat win. Confirm a record never replaces a faster run and an old save still loads. Use `node --test tests/contracts.test.ts`.
- [x] In Break Room put a guard above a tunnel. In Timber! mark both load-bearing feet of the first tower and reward crushing the marked target. In Swing Shift put an optional worker under the fast route with a way back up. A missed optional contract must never prevent evacuation.
- [x] Count broken tiles, largest collapse, rescues, revives and wipes in the simulation. Derive contracts per mission. Award bronze on a clear, silver for a contract or clean run and gold for both. Use campaign records to grow the hub and offer hero mastery cosmetics.
- [x] Merge only a confirmed participant's result through the local profile. Distinguish assisted runs and difficulty in records. Replay with a different host history. Commit when all assertions pass.

## Task 3 — Make co-op readable

**Files** — src/client/{camera,main,render,hud,input,ui,fx}.ts, src/client/style.css, tools/playtest.ts, tests/client.test.ts.

- [x] Reproduce F2 separation and a keyboard player receiving a stick prompt. Check both axes, four seats, changed keys and guest progress through Chromium.
- [x] Follow the living local crew with the shared camera. Beyond its useful range, switch to individual views, show numbered markers and directions, then reunite when close. Allow immediate regroup in the hub.
- [x] Add Same screen setup, online invite copy, player identity above host/join, active control labels and a pause kit reference. Warn about continued online simulation and shutting down a local server. Protect a local crew from accidental removal.
- [x] Teach the first route with actual bindings. Show swap instructions, rescue credit, attack-specific boss tells, rail warnings, more visible collapses and portrait feedback. Test title, new game, controls, pause, local co-op, hub and online saves. Commit after browser checks.

## Task 4 — Support repeat play and expansion

**Files** — src/content/operations.ts, src/sim/step.ts, src/client/{ui,main,hud,render,progress}.ts, tools/art, tests/operations.test.ts.

- [x] Add deterministic scenario tests for each mode, campaign isolation and editor round trips. Check that the same UTC week produces identical parameters on two clients.
- [x] Add a mission board with medals, contracts, per-mission best times, hero mastery and quick launch. Give rescued workers workshops in Home Turf. Reward performance with visible cosmetic equipment.
- [x] Offer a weekly seeded job, wave survival and a boss rush using existing enemies. Make mode exits, retry and records explicit. On the rush, progress through the eight boss encounters including the twins.
- [x] Build a bonus industrial district with multiple jobs, new specialist abilities, a drivable machine and terrain-driven objectives. Include a small local construction grid with play, save and reset. Keep user maps out of campaign progression.
- [x] Test one through four local seats, restart, exit, unlocked and locked doors, profile reload, completion and an unchanged campaign count. Commit content, generated assets and tests.

## Task 5 — Verify and distribute

**Files** — .github/workflows/{ci,release}.yml, tools/{bot-run,desktop}.ts, tests/release.test.ts, README.md, docs/journal.md and this plan.

- [x] Add a Normal diagnostic for solo and pairs. Record trials, elapsed time, deaths, wipes and stuck coordinates. Treat bot timeouts as playtest leads. Keep execution errors fatal.
- [x] Stage the six desktop artifacts, verify each on its native runner, then allow the release job to publish. Test workflow ordering locally and keep tag creation separate.
- [x] Run `npm run typecheck`, `npm test`, `npm run build`, `npm run test:missions`, the Normal diagnostic, `CHROME=/usr/bin/chromium node tools/online.ts` and the playtest runner. Expect zero assertion failures, all 32 reachability clears and identical shared state. Capture evidence for the delivered build.
- [x] Review the full branch diff. Deliver the HTML game, source changes, test evidence and plan. Preserve the original draft and do not merge or release.

## What shipped in the playtest

The working branch is `codex/demolition-playtest`, based on the source commit in draft PR #1. The reviewed source is `0a668da`. The game build was verified at `eef4ca3`. Container permissions and CI asset checks were verified at `785db5d`. The final documentation commit leaves the built game unchanged.

| Change | Implementation detail | Why |
| --- | --- | --- |
| Escape and wipes | Rebuild terrain, reconcile stable IDs and restore post-boss hazards. A retry without a flag returns to the start. | Stops the finale putting a full-health boss below the crew. |
| Personal progression | Record the confirmed winning tick and each participant’s join tick. Version 1 profiles load field by field. | A replay credits guests without copying the host’s other clears. |
| Local play | Split at 865 horizontal or 400 vertical pixels of separation. Rejoin below 770 and 340. | Players can spread out without rapid camera switching at the boundary. |
| First missions | Break Room offers a climb or a dug shortcut. Timber marks both supports, since one is enough to hold the structure. Swing Shift adds a worker below the bridge. Barrel Roll asks for every rescue. | Teach movement, structural damage and rescue in sequence. |
| Rewards | The first completed contract lights the helmet. Three finishes with one campaign hero grant chevrons. Best worker counts restore scenery at 1, 4 and 8. | Repeated retries cannot multiply the Home Turf count. |
| Replay | Weekly starts Monday UTC. Last Shift lasts 120 seconds. Boss Rush includes both HR bosses and ends with the original escape. | The player can try repeatable missions without changing the campaign sequence. |
| Docklands | Pip lays six planks and withstands crushing. Etta bores a shaft and pilots a reinforced drilling rig. Crane Strike requires a collapse. Deep Storage has a buried vault and an exit ladder. | Two short jobs test how much new terrain mechanics add. |
| Editor | The device stores one 14 by 7 layout with air, wood, brick and TNT and fixed endpoints. | Keep the prototype playable offline and prevent campaign credit. |

## Verification record

The simulation ran on Node 24.22.3 on Linux. Browser checks used Chromium and local HTTP. Scripted scenarios positioned players to isolate failures. The guest tests used the actual lobby menus, boarding, tally and page reload. Scripted clears and seeded bots cannot measure enjoyment.

| Gate | Observed result |
| --- | --- |
| TypeScript, bundle, unit and integration tests | Passed. 98 tests. The standalone HTML reached mission 1 over HTTP. |
| 60 reserves, one bot | 32 of 32 reached evacuation. |
| Normal solo, three reserves | 29 of 32 in 51 trials. 21 on the first seed. Missions 11, 19 and 28 timed out on all four seeds. |
| Normal pair, three reserves per seat | 32 of 32 in 38 trials. 29 on the first seed. |
| Normal finale | Solo cleared the second seed in 197 seconds. The pair cleared the first seed in 146 seconds. |
| Simulated multiplayer | Replay and new-host guest profiles each stored only the participating mission. Three browsers agreed on all 10 shared hashes. Leadership transferred. |
| Timing | Isolated run reached 60 simulation ticks per second. A concurrent run under CPU contention reached 45 and failed the rate threshold. Recheck on lower-end hardware. |
| Native build | Two packaged Linux x64 instances joined and played at 58.3 ticks per second. The guest returned to the title when the host left. |
| Container | Ordinary image build stalled at `npm ci`. Using cached packages reproduced a 404 for the game even with a healthy relay. Granting read access to copied files fixed the page, script, stylesheet, atlas and font. Verify a clean network installation in CI. |
| Release | Parsed both workflows and asserted all six launch targets precede publication. No public release or tag created. |

### Reproduce the build

Use `ELECTRON_SKIP_BINARY_DOWNLOAD=1 npm ci` for web-only checks. Run the following from the repository root. The desktop smoke test also needs the platform package and a display.

```sh
npm run typecheck
npm test
npm run build
npm run test:missions
node tools/bot-run.ts --players=1 --lives=3 --report > normal-1.csv
node tools/bot-run.ts --players=2 --lives=3 --report > normal-2.csv
CHROME=/usr/bin/chromium node tools/playtest.ts
CHROME=/usr/bin/chromium node tools/online.ts
node tools/package.ts linux-x64
tar xzf release/RubbleRepublic-*-linux-x64.tar.gz
xvfb-run -a node tools/desktop.ts "$PWD"/RubbleRepublic-*-linux-x64/rubble-republic
```

Use the same probe seeds when comparing a change. Each mission gets up to four attempts of 18,000 simulation ticks. The player can wipe several times in one attempt. The runner stops at the first clear. The CSV counts elapsed ticks from first playable control. Divide by 60 for seconds. A timeout is a diagnostic. A thrown error, broken assertion or failed reachability check remains a CI failure.

## Human playtest and tuning

Recruit five first-time pairs. Give them the title screen and record join time, first meaningful collapse, first rescue, deaths they could explain, and voluntary restarts. Aim for four pairs to join and evacuate without coaching. Observe mission 3 near column 73, 11 during the helicopter dive, 19 during the first transfer, 28 near the top and 32 after a wipe. Separate navigation trouble from combat difficulty before changing health. Check physical controllers, mobile reach, audio cues, the six desktop packages and actual internet sessions. Recheck the same seeds and control layouts after any tuning. Keep the previous build as the fallback and export a copy of the save before public migration.

### Next release decisions

1. **Game design** — Observe where a new player first discovers the tunnel, the two supports and the rescue route. If two pairs miss one cue, move the cue and retry the same route before changing combat.
2. **Gameplay engineering** — Reproduce Rainmaker dives with seeds 22 and 122, the first cable transfer with 30 and 130, and the final lift approach with 39 and 139. Separate input timing, pathfinding, enemy positioning and legibility. Compare attempts, deaths and timeouts to the supplied CSVs.
3. **Content** — Ask returning players to choose an activity freely. Use repeat choices and interviews to prioritize a longer Docklands region, more construction materials or more contracts. Keep campaign IDs stable.
4. **QA** — Run a public-network session with a late join, packet delay, dedicated host migration and desktop shutdown. Check a real phone in each orientation, two keyboard seats with two pads, and audible train and boss warnings. Verify all six packages on matching OS and CPU runners.
5. **Release engineering** — Build from a clean checkout and check the server health endpoint. Use a tag only when ready to publish. A failed matrix run must leave no public release. Keep the previous web build and relay together for rollback. Back up the local profile first because an older client may omit newer fields on its next write.
