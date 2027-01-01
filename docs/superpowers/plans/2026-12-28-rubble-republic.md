# Rubble Republic Implementation Plan

**Original implementation record** · [PR #1](https://github.com/Protonmatter/rubble-republic/pull/1) merged at `818f1e5` with the playtest changes from #2. The 32-site gate and filenames below describe the first plan. Combat now lives in [combat.ts](../../../src/sim/combat.ts). Start new work with the [developer walkthrough](../../developer-walkthrough.md) and [current content rules](../../rfc/RR-0003-content.md).

**Goal:** Ship an original co-op destructible platformer for macOS, Windows and Linux on arm64 and x64.

**Architecture:** One deterministic simulation shared by client, tests, bots and peers. A relay server for lobbies. Presentation reads state and events only.

**Tech Stack:** TypeScript (Node 22 type stripping), esbuild, Canvas 2D, Web Audio, ws, Electron.

**Spec:** `docs/superpowers/specs/2026-12-28-rubble-republic-design.md` and `docs/rfc/*`

**Execution:** inline, in order, each task ending with its gate.

| # | Task | Files | Gate |
|---|---|---|---|
| 1 | Maths, tiles, state, clone, hash | `src/sim/{math,tiles,state}.ts` | `tests/core.test.ts` |
| 2 | Bodies, destruction, collapse, fire | `src/sim/{physics,world}.ts` | `tests/world.test.ts` |
| 3 | Heroes, weapons, pickups, damage | `src/sim/{players,shots}.ts`, `src/content/{heroes,weapons}.ts` | `tests/rules.test.ts` |
| 4 | Enemies and bosses | `src/sim/{enemies,bosses}.ts`, `src/content/enemies.ts` | `tests/rules.test.ts` |
| 5 | Level builder, missions, hub, story | `src/sim/builder.ts`, `src/content/{missions,story}.ts` | `tests/content.test.ts` |
| 6 | Bot and mission runner | `src/bot/bot.ts`, `tools/bot-run.ts` | 32 of 32 clears |
| 7 | Art generator | `tools/art/*` | contact sheets reviewed |
| 8 | Client | `src/client/*` | screenshots, frame time |
| 9 | Protocol, rollback, server | `src/net/*`, `src/server/*` | `tests/net.test.ts` |
| 10 | Electron, packaging, CI | `electron/*`, `tools/package.ts` | six packages, Linux launch |
