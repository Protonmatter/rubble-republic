# Controlled demolition rehearsal

The branch targets main at `9c105be`. Treat it as a draft. All measurements below are automated. Native launches, human observations and physical device results need their own sign-off.

## Normal campaign

Each row covers all 32 missions and seeds 11, 37, 73, 101 and 193. The trial uses three reserves, swaps enabled, up to four attempts and a 300 second limit per attempt. A team can wipe and restart from a checkpoint within an attempt. The wipe counts below are for opening attempts. These are scripted crews, so the results describe reachability and trouble spots.

| Crew | Revision | First clear | First clear without a wipe | Wipes | Cleared within budget | Attempts |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Solo | Main | 135/160 | 60/160 | 285 | 155/160 | 203 |
| Solo | Candidate | 151/160 | 67/160 | 235 | 160/160 | 172 |
| Pair | Main | 146/160 | 96/160 | 95 | 160/160 | 176 |
| Pair | Candidate | 154/160 | 97/160 | 96 | 160/160 | 166 |

[Per-mission counts](comparison.csv) cover both revisions. The final comparison replaces the M1 and M19 rows with reruns after adding the cave and transfer ladders. Rainmaker and Mother Compost recovered all five previously exhausted solo cases. Oil Change and Cable Guy cleared 10/10 opening attempts each. The final roof route recovered all three solo Monolith opening misses. Boss health was unchanged.

**Level design follow-up.** Observe the M11 co-op approach (19 opening wipes, up from 10), M24 solo nests (15, up from 4), and M19 transfers (17 solo, 8 pair, previously 30 and 6). M2 and M13 solo and M22 in both modes dropped one opening win apiece. Reproduce with the same five seeds before adjusting difficulty. Keep M6, M8 and M16 in the playtest set.

## Reproduce the checks

Use Node 22.18 or newer. Set `CHROME` to a local Chromium executable. Run the following from the project root.

```sh
npm ci --no-audit --no-fund
npm run typecheck
npm test
node tools/bot-run.ts --max=300 --tries=4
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

[Raw percentiles](frames.csv) come from headless Chromium 156 on a shared Linux VM with an AMD EPYC 9V74 and a four-CPU quota. Each of 30 combinations used 120 sampled animation frames after warm-up at 960 × 540. The probe holds firing characters in staged positions. It measures local session updates, CPU work per frame and animation callback intervals separately. The two passes ran with different background loads, including regression tests. Use a dedicated reference system before making frame rate claims.

Median of the ten per-scene median CPU times was 18.1 ms for two views and 43.2 ms for four views using the previous intermediate canvas. Directly clipping each panel brought those figures to 5.6 and 10.1 ms. The median of the four-view p95 CPU times was still 65.3 ms. The proposed 16.7 ms p95 frame and sub-1 ms update targets are **unverified on player hardware** and were exceeded in the VM. Client engineering should profile lighting, sprite drawing and browser compositing on a dedicated reference laptop before release.

## Rollback and remaining release checks

- Stage the matching web directory and server together. Drain rooms, replace both, and reload clients. A local same-origin v5 → v6 → v5 rehearsal loaded the v1 profile and hosted a room at each step. Each mismatched client received an explicit version error. Export a save before rollback. The old client may discard unknown stamps on its next write. Restore the export after returning to the new build.
- QA should run a geographically remote group and a physical LAN group for 30 wall-clock minutes, with two gamepads and two keyboard players. Check disconnect/rejoin, separation, regroup, late join, chat, host migration and per-player extraction. Check both phone orientations. Listen for horn, rescue, boss, checkpoint and ship warnings on headphones, phone and laptop with four weapons firing. Repeat muted with shake disabled.
- Design should observe five new solo players, five first-time pairs and five returning groups. Record time to first intentional collapse, throw, rescue, wipe and extraction, the mandatory and optional M2 goals, and which activity returning players choose. Targets are four of five for the first deliberate collapse within 90 seconds, uncoached pair extraction and correct M2 reasoning, and three of five returning groups voluntarily taking another challenge.
- The selected expansion extends contracts to one mission in each region. There is no player preference result yet. Keep Night Shift and additional Test Yard slots as alternatives for the next decision. No stat advantage or campaign reset is tied to stamps.
