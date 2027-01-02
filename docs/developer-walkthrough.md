# Developer walkthrough

[Documentation](README.md) · [Player walkthrough](player-walkthrough.md) · [Campaign reference](campaign-walkthrough.md) · [Engineering journal](journal.md)

The examples use the Company Line merge [45b5056](https://github.com/Protonmatter/rubble-republic/commit/45b5056d170f68c3162ee36d7343e6196addd45b). The game, bots and network peers share one deterministic TypeScript simulation. You can run and test it without a graphics toolchain or a published release.

## Run a local game

Use Node.js **22.18 or newer**, npm and Git. Run commands from the repository root. The longer shell examples use Bash. In an existing checkout start with `git status` and keep local edits.

```sh
git clone https://github.com/Protonmatter/rubble-republic.git
cd rubble-republic
node --version
npm ci
npm run build
npm run serve -- --host=127.0.0.1 --port=7777
```

Open [the local game](http://127.0.0.1:7777/) and [the health endpoint](http://127.0.0.1:7777/healthz) while the server runs. A fresh server reports `{"ok":true,"rooms":0,"players":0}`. The players count includes connected room members, including spectators. Stop the server with Ctrl+C.

| Goal | Command or file | Expected result |
| --- | --- | --- |
| One-file offline test | Open `dist/rubble-republic.html` | Start digging works without a server |
| Web client and relay | `npm run serve` after building | Serves `dist/web` and WebSockets on one port, all interfaces by default |
| Desktop | `npm start` | Rebuilds and launches Electron |
| Headless installation | `ELECTRON_SKIP_BINARY_DOWNLOAD=1 npm ci` | Installs dependencies without the local Electron binary |
| Restore desktop development | Run `npm ci` with the skip variable unset | Electron can download its binary again |

Rebuild after source changes. The build recreates `dist/`, including the single-file HTML, `web/`, `server/server.mjs` and `electron/main.cjs`. Copy any manual reports out first. A browser profile, a different origin or a desktop installation can each have different progress. Use a throwaway browser profile for destructive save tests.

## Trace one mission

Use **46 · Change Here** to see how a level, a player action, a checkpoint and an automated check fit together.

1. Find the name, brief and reward in [campaign.ts](../src/content/campaign.ts). The chapter and region boundaries live in [sites.ts](../src/content/sites.ts). Site IDs are persistent save identifiers.
2. Follow `LEVELS[46]` from [missions.ts](../src/content/missions.ts) into [railway.ts](../src/content/railway.ts). The builder uses tile coordinates. The two switch props carry stable high and low tags. The two carriages have different initial paths.
3. In [step.ts](../src/sim/step.ts), `loadMission` creates the live state. The simulated positions are in pixels, with 16 pixels per tile. [props.ts](../src/sim/props.ts) handles a destroyed target. The first switch sets `s.route`. Both switches count toward `s.done`.
4. `routeFreight` sets the endpoints. A switch reverses movement. A checkpoint restore sets the destination and speed without throwing a new switch. Preserve that distinction when changing the route.
5. [contracts.ts](../src/content/contracts.ts) checks for completed targets and the whole living crew at the signal box within 3,600 gameplay ticks. Boarding is separate. [progress.ts](../src/client/progress.ts) writes eligible results to the local book.
6. Read [the retry test](../tests/line-retries.test.ts). It checks both orders, a retry after one switch and one after two. Run it before editing the level.

```sh
node --test tests/line-retries.test.ts tests/railway.test.ts
node tools/bot-run.ts 46 --players=1 --lives=3 --seed=37 --plus --jsonl
```

The tests arrange specific positions and damage. The bot makes its own movement decisions. Use both to distinguish an incorrect state transition from a navigation problem.

## Exercise the simulation without a browser

Run this read-only probe from the repository root. It advances two independent copies through the same first second and checks snapshot serialization. The printed hash may change as gameplay changes. Equality within the same build is the invariant.

```sh
node --input-type=module <<'JS'
import assert from 'node:assert/strict'
import { newGame, applyCmd, loadMission, step } from './src/sim/step.ts'
import { B, cloneState, hashState, packState, unpackState } from './src/sim/state.ts'
const a = newGame(11, { diff: 1, lock: true, lives: 3 })
applyCmd(a, { c: 'join', slot: 0 })
loadMission(a, 46)
const b = cloneState(a)
for (let frame = 0; frame < 60; frame++) {
  const keys = [frame < 30 ? B.R : 0]
  step(a, keys)
  step(b, keys)
  assert.equal(hashState(a), hashState(b))
}
assert.equal(hashState(a), hashState(unpackState(packState(a))))
console.log({ mission: a.mission, tick: a.tick, hash: hashState(a) })
JS
```

For a new state field, inspect initialization, fresh launches, retries, cloning, hashing and snapshot round trips. Never mutate a shared nested record after capturing it in a rollback snapshot. Keep wall time, rendering and browser storage outside the simulation. See [RR-0001](rfc/RR-0001-simulation.md).

## Make a change and prove it

**Try adding a railway rescue.** Decide whether a new captive is required, optional or the subject of a timed contract. Add a test for the incorrect rescue first. On 45, an optional underground worker plus two passengers must still display **2/3**. On 42, freeing a different worker before opening the span must leave the bonus incomplete.

1. Add the case in [railway.test.ts](../tests/railway.test.ts). Check the visible progress label, `contractStatus` and the actual exit condition.
2. Use the builder's `s` tag to identify the role. Keep `s.saved` for all rescues and `s.done` for required work. A role-specific bonus can need its own condition at the moment of release.
3. Keep builder order stable when an existing checkpoint depends on object IDs. Test a retry before and after the event. A fresh launch must clear temporary state.
4. If the simulation changes, decide whether older peers would now diverge. Follow the [protocol rules](rfc/RR-0002-netcode.md) and test a mismatched join as both guest and spectator.
5. Match changed goals with the briefing, marker, contract label, story, bot target and [campaign walkthrough](campaign-walkthrough.md). Check the board in the built client.

| Change | Start here | Focused evidence |
| --- | --- | --- |
| Terrain, debris or attribution | [world.ts](../src/sim/world.ts), [combat.ts](../src/sim/combat.ts) | `node --test tests/world.test.ts tests/contracts.test.ts` |
| Heroes, tools or rank III | [heroes.ts](../src/content/heroes.ts), [tools.ts](../src/sim/tools.ts), [specialists.ts](../src/sim/specialists.ts) | `node --test tests/rules.test.ts tests/line.test.ts` |
| Board, records or imports | [ui.ts](../src/client/ui.ts), [storage.ts](../src/client/storage.ts), [studio.ts](../src/client/studio.ts) | `node --test tests/storage.test.ts tests/progress.test.ts` and the browser checks |
| Co-op or reconnection | [protocol.ts](../src/net/protocol.ts), [session.ts](../src/net/session.ts), [server.ts](../src/server/server.ts) | `node --test tests/net.test.ts tests/rollback.test.ts` and a relay soak |
| Art, sound or feedback | [render.ts](../src/client/render.ts), [foley.ts](../src/client/foley.ts), [clips.ts](../src/client/clips.ts) | `node --test tests/art.test.ts tests/audio.test.ts tests/presentation.test.ts` |
| New sites or special jobs | [builder.ts](../src/sim/builder.ts), [operations.ts](../src/content/operations.ts), [series.ts](../src/content/series.ts) | `node --test tests/content.test.ts tests/operations.test.ts` and both matrices |

## Run the checks

```sh
npm run check
npm run build
export CHROME=/usr/bin/chromium
node tools/playtest.ts
node tools/dock-check.ts
node tools/line-check.ts
node tools/online.ts
node tools/room-check.ts
node tools/coop-check.ts
```

Set `CHROME` to an installed Chromium executable. The project uses `playwright-core`. Run the browser checks sequentially so online timing measurements have a quiet machine. A display is unnecessary for the headless checks. Desktop startup needs the packaged Electron executable. For a display-free Linux rehearsal use `RR_HEADLESS=1 node tools/desktop.ts /path/to/rubble-republic`. Test a normal launch separately.

- `npm run check` runs type checking, Node tests and a bot completion sweep with 60 reserves. Use the three-reserve matrix for balance.
- `playtest.ts` covers core menus, sound, saves, local views and personal credit. `dock-check.ts` covers the offline field guide, Docklands, Workshop and events. `line-check.ts` covers the railway, practice, host transfer, seat promotion and NG+ voting.
- `online.ts` exercises three browser clients, agreement and host transfer. `room-check.ts` covers focus, timeouts and concurrent rejoin. `node tools/frame-check.ts` is a separate performance probe.

### Reproduce a campaign case

```sh
node tools/bot-run.ts 46 --plus --players=1 --seed=212 --lives=3 --max=300 --tries=4 --jsonl
node tools/bot-run.ts 46 --plus --players=1 --seed=212 --lives=3 --max=300 --attempt=1 --jsonl
```

On the merge baseline the first command times out once and wins on attempt two. The second isolates the timeout. Its row shows `reason: "timeout"`, `done: 2`, `need: 2` and `extractionTick: null`. The bot completed the objective but stayed in a service trench.

**Both commands exit 0.** With `--jsonl`, a timeout appears in the output. Check the last row for each case to see whether a retry succeeded. For a single replay, omit `--jsonl` to get exit code 1 if the bot fails to finish. For a full matrix, use `tools/balance-report.ts` to flag exhausted or incomplete cases.

The input seed is 212. [trial.ts](../tools/trial.ts) adds the site number and 100 per prior attempt to produce the simulation seed, so passing the output `trialSeed` back as `--seed` changes the run.

For the full Normal and NG+ matrices use the [tested Bash loop and comparison figures](company-line.md#balance-and-validation). Keep the modes in separate report directories. Each contains 48 sites × 2 crew sizes × 5 seeds, or 480 cases. Each case gets at most four 300-second attempts. Check both `exhausted` and `incomplete`. A first-attempt win can include checkpoint wipes.

### Verify a network change

Run `node tools/soak.ts --hz=180`. Four clients use the WebSocket relay over 108,000 simulation ticks. The argument speeds up test pacing. Gameplay stays at 60 Hz. Check for a successful rejoin, no failures, zero resyncs and wins for every returning client.

For a manual test start the relay and open two independent browser profiles. Create a room in one, join by code in the other and keep **Roster & voting** open on the guest. Close the host tab. The promoted guest should see **Launch vote** and the Workshop sharing control without reopening the menu. A desktop host that closes its built-in relay cannot hand off that room.

For a private deployment, bind the relay to the intended interface. Use TLS and `wss://` for internet access. Keep the front end and relay on **protocol 12** together. Old previews on 10 or 11 must receive a version error before occupying a seat. See [hosting settings](../README.md#host-a-lobby) and the [operator runbook](hosting.md).

## Package and review

Run `npm run guide` after building the game. It turns [player setup](play-together.md) and the [operator guide](hosting.md) into a standalone, script-free `dist/play-together.html` with the deployment examples included. The game build clears `dist/`. After moving referenced code, [refresh the Archify evidence](archify/README.md) and review changed citations before committing.

- `npm run art` rebuilds the atlas and sheets. Inspect `git status` and compare the art output with [the art notes](republic-art.md). After `npm run build`, `node tools/art/guide.ts` writes `dist/field-guide.html` with the 31 profiles. The game embeds the sound bank from `assets/yard.mp3`.
- For one local package after building, run `node tools/package.ts linux-x64` with the appropriate target. `npm run dist` stages all six under `release/`. Cross-building macOS on Linux requires `rcodesign` for signing. Rehearse on the target architecture.
- [CI](../.github/workflows/ci.yml) runs on pull requests and pushes to main. [Campaign balance](../.github/workflows/balance.yml) and [Desktop rehearsal](../.github/workflows/native.yml) have path filters. A documentation-only PR can legitimately have just CI.
- The [release workflow](../.github/workflows/release.yml) starts on a `v*` tag. It calls CI, checks the version and dependency audit, packages the game, guide and six desktops, exercises the applications on matching runners and verifies the checksum manifest. It creates a draft for [release review](release-readiness.md). Merging a PR alone leaves Releases unchanged.
- Include the exact commit, commands, failed seeds, hardware tested and human checks still open in the review. Keep generated binaries, local profiles and per-run traces out of the source diff.
