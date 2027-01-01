# Controlled demolition rehearsal

**Historical report for [PR #4](https://github.com/Protonmatter/rubble-republic/pull/4).** The 32-site branch was compared with `9c105be` and merged at `81acadf`. The CSV files below retain the original runs. Their 320 cases and frame samples apply to that build.

For the current release candidate, use the [48-site balance results](../company-line.md#balance-and-validation) and [human playtest sheet](company-line.md). All measurements below are automated.

## Normal campaign

Each row covers all 32 missions and seeds 11, 37, 73, 101 and 193. The trial uses three reserves, swaps enabled, up to four attempts and a 300-second limit per attempt. A team can wipe and restart from a checkpoint within an attempt. The wipe counts below are for opening attempts. These are scripted crews, so the results describe reachability and trouble spots.

| Crew | Revision | First clear | First clear without a wipe | Wipes | Cleared within budget | Attempts |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Solo | Main | 135/160 | 60/160 | 285 | 155/160 | 203 |
| Solo | Updated PR | 153/160 | 70/160 | 224 | 160/160 | 171 |
| Pair | Main | 146/160 | 96/160 | 95 | 160/160 | 176 |
| Pair | Updated PR | 158/160 | 104/160 | 80 | 160/160 | 163 |

[Per-mission counts](comparison.csv) compare the full rerun with the main baseline. The [reviewed PR run at `f70eea9`](https://github.com/Protonmatter/rubble-republic/actions/runs/52610030896) had 304 opening clears and 162 wipe-free opening clears. The updated build recorded 311 and 174 respectively. All 320 cases finished within budget, with no missing attempts. Each mission matched or exceeded the number of first clears on main for both crew sizes.

- **M1 and M24.** Bots can jump to the remaining cave ladder after the bottom rungs break. All ten M1 cases cleared on the first attempt without wiping. Giving a respawned bot a fresh rescue timer brought M24 solo opening wipes down from 15 on the reviewed PR to 4, matching main. Seed 193 went from nine wipes to zero.
- **M11.** Removing the fuel tank beside the recovery lane brought pair opening wipes down from 19 on the reviewed PR to 7. All five pairs finished on their first attempt. Boss health and attack patterns are unchanged.
- **M13 and M19.** A landing under the last cart bridge and two lower footholds at cable transfers let players recover with ordinary movement. Both missions cleared all ten opening attempts. M19 recorded 12 solo and 6 pair wipes, compared with 30 and 6 on main.

### Follow-up after `d13e3ee`

The new run restored the original order of collapse checks. The game now tracks which cut severed a crane separately. The [comparison table](comparison.csv) still matches the rerun. All 334 recorded attempt rows match the earlier `8ca28a6` baseline. Compared with `d13e3ee`, opening clears held at 311 and wipe-free opening clears rose from 173 to 174. Three opening attempts changed.

| Mission | Crew and seed | At `d13e3ee` | After the fix |
| --- | --- | --- | --- |
| 31 | Pair, 11 | 138 seconds, 25 deaths, 2 wipes | 78 seconds, 10 deaths, 0 wipes |
| 5 | Solo, 37 | 11 deaths, 2 wipes | 14 deaths, 3 wipes |
| 13 | Solo, 37 | 206 seconds, 7 deaths, 1 rescue | 269.9 seconds, 10 deaths, 2 rescues |

All three crews still cleared on their first attempt. Check M5 and M13 with a human solo player before adjusting those routes.

**Level design follow-up.** Watch solo deaths on M6, M8 and M16 and how players find the M19 recovery routes. All five solo M19 crews wiped at least once. In a separate solo trial on seed 127, the bot cleared M19 on the second attempt. On M11, only one of five pairs finished without a wipe. These samples measure scripted recovery. Human difficulty and the visibility of the routes still need playtesting.

## Reproduce the checks

Use Node 22.18 or newer. Set `CHROME` to a local Chromium executable. Run the following from the project root.

```sh
npm ci --no-audit --no-fund
npm run typecheck
npm test
node tools/bot-run.ts --max=300 --tries=4
reports=$(mktemp -d)
for players in 1 2; do
  for seed in 11 37 73 101 193; do
    node tools/bot-run.ts --players="$players" --seed="$seed" --lives=3 --max=300 --tries=4 --jsonl > "$reports/$players-$seed.jsonl"
  done
done
node tools/balance-report.ts "$reports"/*.jsonl
npm run build
node tools/playtest.ts
node tools/online.ts
node tools/soak.ts
node tools/frame-check.ts
```

- The **Campaign balance** workflow runs the Normal matrix, validates contiguous attempts with `tools/balance-report.ts` and exercises four WebSocket clients. For one diagnostic run use `node tools/bot-run.ts 11 26 --seed=37 --players=1 --lives=3 --jsonl`. Use `--start=mags`, `--start=ton` or `--start=sparks` and optionally `--lock` for a controlled starter comparison. Replay a route with `node tools/bot-trace.ts 19 80 4 15 --players=2 --seed=37 --lives=3 --attempt=1`. A diagnostic timeout is recorded in the output. The ordinary command exits nonzero on exhaustion.
- Local weekly replays sampled 40 consecutive weeks with two pairs of hub waits (0/1 and 30/31 ticks). No differences appeared in the sampled players, projectiles, enemies or terrain. Week 2989 is covered by a regression test. The new weekly record key keeps old results separate.
- Local Chromium checks exercised two players on one shared keyboard, F2, split and regroup, touch emulation, guest saves, recovery, mute, fallback synthesis and the offline HTML with requests blocked. One source was live after the restart audio probe. The three-browser relay test includes chat, late join, host migration, hash comparisons and a resync count. Delay and jitter fixtures run in the test suite. `tools/soak.ts` uses four automated network seats. Each client supplies bot-generated controller input. The actual AI teammate flag and assisted awards are tested separately in a local session. The optional `--hz=180` requests accelerated pacing for 108,000 simulation ticks.
- The Linux x64 desktop rehearsal restored and reversed progress, hosted a room, joined from a second packaged copy, entered M1 and handled shutdown. The **Desktop rehearsal** workflow builds and launches each OS/architecture on matching runners without posting binaries. Publication remains a separate tag-only workflow.

## Frame budget

These measurements predate the PR review fixes. The new campaign runs measure mission outcomes only.

[Raw percentiles](frames.csv) come from headless Chromium 156 on a shared Linux VM with an AMD EPYC 9V74 and a four-CPU quota. Each of 30 combinations used 120 sampled animation frames after warm-up at 960 × 540. The probe holds firing characters in staged positions. It measures local session updates, CPU work per frame and animation callback intervals separately. The two passes ran with different background loads, including regression tests. Use a dedicated reference system before making frame rate claims.

Median of the ten per-scene median CPU times was 18.1 ms for two views and 43.2 ms for four views using the previous intermediate canvas. Directly clipping each panel brought those figures to 5.6 and 10.1 ms. The median of the four-view p95 CPU times was still 65.3 ms. The proposed 16.7 ms p95 frame and sub-1 ms update targets are **unverified on player hardware** and were exceeded in the VM. Client engineering should profile lighting, sprite drawing and browser compositing on a dedicated reference laptop before release.

## Rollback and remaining release checks

- Stage the matching web directory and server together. Drain rooms, replace both, and reload clients. A local same-origin v5 → v6 → v5 rehearsal loaded the v1 profile and hosted a room at each step. Each mismatched client received an explicit version error. Export a save before rollback. The old client may discard unknown stamps on its next write. Restore the export after returning to the new build.
- QA should run a geographically remote group and a physical LAN group for 30 wall-clock minutes, with two gamepads and two keyboard players. Check disconnect/rejoin, separation, regroup, late join, chat, host migration and per-player extraction. Check both phone orientations. Listen for horn, rescue, boss, checkpoint and ship warnings on headphones, phone and laptop with four weapons firing. Repeat muted with shake disabled.
- Design should observe five new solo players, five first-time pairs and five returning groups. Record time to first intentional collapse, throw, rescue, wipe and extraction, the mandatory and optional M2 goals, and which activity returning players choose. Targets are four of five for the first deliberate collapse within 90 seconds, uncoached pair extraction and correct M2 reasoning, and three of five returning groups voluntarily taking another challenge.
- The selected expansion extends contracts to one mission in each region. There is no player preference result yet. Keep Night Shift and additional Test Yard slots as alternatives for the next decision. No stat advantage or campaign reset is tied to stamps.
