# Rubble Republic demolition playtest implementation plan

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

- [ ] Reproduce a replay, manual retry, timed wipe, Ironhard flag and both finale flags. Run `node --test tests/progress.test.ts`. The old build revives the boss, forgets depots and uses a flag on Ironhard.
- [ ] Give each original object a stable identity from the deterministic builder order. Rebuild fresh terrain and enemies, then apply completed keys, gates, rescued workers, depots, spires, nests, escort and escape phase when restarting from a flag. Preserve elapsed time and counters to prevent farming records. A new mission resets them.
- [ ] Use zero reserves on Ironhard and bypass flags, extra-life perks and reserve awards. Allow a teammate to rescue an eliminated friend. Keep the original full restart on a wipe.
- [ ] Settle the win exactly once and track who was there. Keep room unlocks shared and profile writes separate. Exercise pack/unpack and re-simulation. Verify both flags yield one ship, no boss and a safe lava gap. Commit the simulation and tests.

## Task 2 — Give destruction and rescue a score

**Files** — src/content/{missions,campaign}.ts, src/sim/{world,step,props,state}.ts, src/client/progress.ts, tests/contracts.test.ts.

- [ ] Exercise a real support collapse, near miss, rescue, retry and repeat win. Confirm a record never replaces a faster run and an old save still loads. Use `node --test tests/contracts.test.ts`.
- [ ] In Break Room put a guard above a tunnel. In Timber! mark the legs of the first tower and reward crushing the marked target. In Swing Shift put an optional worker under the fast route with a way back up. A missed optional contract must never prevent evacuation.
- [ ] Count broken tiles, largest collapse, rescues, revives and wipes in the simulation. Derive contracts per mission. Award bronze on a clear, silver for a contract or clean run and gold for both. Use campaign records to grow the hub and offer hero mastery cosmetics.
- [ ] Merge only a confirmed participant's result through the local profile. Distinguish assisted runs and difficulty in records. Replay with a different host history. Commit when all assertions pass.

## Task 3 — Make co-op readable

**Files** — src/client/{main,render,hud,input,ui,fx}.ts, src/client/style.css, tools/playtest.ts, tests/client.test.ts.

- [ ] Reproduce F2 separation and a keyboard player receiving a stick prompt. Check both axes, four seats, changed keys and guest progress through Chromium.
- [ ] Follow the living local crew with the shared camera. Beyond its useful range, switch to individual views, show numbered markers and directions, then reunite when close. Allow immediate regroup in the hub.
- [ ] Add Same screen setup, online invite copy, player identity above host/join, active control labels and a pause kit reference. Warn about continued online simulation and shutting down a local server. Protect a local crew from accidental removal.
- [ ] Teach the first route with actual bindings. Show swap instructions, rescue credit, attack-specific boss tells, rail warnings, more visible collapses and portrait feedback. Test title, new game, controls, pause, local co-op, hub and online saves. Commit after browser checks.

## Task 4 — Support repeat play and expansion

**Files** — src/content/operations.ts, src/sim/step.ts, src/client/{ui,main,hud,render,progress}.ts, tools/art, tests/operations.test.ts.

- [ ] Add deterministic scenario tests for each mode, campaign isolation and editor round trips. Check that the same UTC week produces identical parameters on two clients.
- [ ] Add a mission board with medals, contracts, per-mission best times, hero mastery and quick launch. Give rescued workers workshops in Home Turf. Reward performance with visible cosmetic equipment.
- [ ] Offer a weekly seeded job, wave survival and a boss rush using existing enemies. Make mode exits, retry and records explicit. On the rush, progress through the eight boss encounters including the twins.
- [ ] Build a bonus industrial district with multiple jobs, new specialist abilities, a drivable machine and terrain-driven objectives. Include a small local construction grid with play, save and reset. Keep user maps out of campaign progression.
- [ ] Test one through four local seats, restart, exit, unlocked and locked doors, profile reload, completion and an unchanged campaign count. Commit content, generated assets and tests.

## Task 5 — Verify and distribute

**Files** — .github/workflows/{ci,release}.yml, tools/bot-run.ts, README.md, docs/journal.md and this plan.

- [ ] Add a Normal diagnostic for solo and pairs. Record trials, elapsed time, deaths, wipes and stuck coordinates. Treat bot timeouts as playtest leads. Keep execution errors fatal.
- [ ] Stage the six desktop artifacts, verify each on its native runner, then allow the release job to publish. Test workflow ordering locally and keep tag creation separate.
- [ ] Run `npm run typecheck`, `npm test`, `npm run build`, `npm run test:missions`, the Normal diagnostic, `CHROME=/usr/bin/chromium node tools/online.ts` and the playtest runner. Expect zero assertion failures, all 32 reachability clears and identical shared state. Capture evidence for the delivered build.
- [ ] Review the full branch diff. Deliver the HTML game, source changes, test evidence and plan. Preserve the original draft and do not merge or release.

## Human playtest and tuning

Recruit five first-time pairs. Give them the title screen and record join time, first meaningful collapse, first rescue, deaths they could explain, and voluntary restarts. Aim for four pairs to join and evacuate without coaching. Observe mission 3 near column 73, 11 during the helicopter dive, 19 during the first transfer, 28 near the top and 32 after a wipe. Separate navigation trouble from combat difficulty before changing health. Check physical controllers, mobile reach, audio cues, the six desktop packages and actual internet sessions. Recheck the same seeds and control layouts after any tuning. Keep the previous build as the fallback and export a copy of the save before public migration.
