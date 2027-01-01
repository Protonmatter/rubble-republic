# The Company Line

[Handbook](README.md) · [Railway walkthrough](campaign-walkthrough.md#08--the-company-line) · [Playtest sheet](playtests/company-line.md)

[PR #7](https://github.com/Protonmatter/rubble-republic/pull/7) merged into [PR #6](https://github.com/Protonmatter/rubble-republic/pull/6) at `59a8198`. The combined build reached main at [45b5056](https://github.com/Protonmatter/rubble-republic/commit/45b5056d170f68c3162ee36d7343e6196addd45b). It adds sites 41–48 to the 40-site Docklands build `af66724`.

The original 40 site IDs, the original ending, the eight-stage Classic Rush record and the first weekly rotation keep their meanings. Back up with **Options → Save & recovery** before opening a profile in a previous build. An older build cannot retain the new chapter's progress.

## What to try

| Update | Where to start | What to check |
| --- | --- | --- |
| Clarity under fire | 34, 35, 37, then 11 and 16 | Match the objective to the machinery. Destroy a relay and check that its gate stays dark. Read the bomb lane and the Auditor's tracking marker with sound muted. |
| Controlled demolition | Home Turf stalls or Mission board → Special jobs | Rebuild the practice span with Retry. Try the winch and the striped foot independently. A teammate can pin a seam and release it. Try both routes again at 42. |
| Weapons and abilities | Canteen, then Field Guide | Try the Seam Saw, Foam Cannon and Signal Flare. Connie's normal shot always fires. Her belt shot braces a wall, then hardens concrete while the brace holds. At rank III, choose an alternate special for any of the 18 heroes. Returning to stock is free. Weekly challenges keep the fixed kit. |
| Better crews | Online play → Paste invite, then Roster & voting | Join a mixed-history room, share a practice map, vote, follow a seat and move from watching to playing at Home Turf. A late join or promotion starts a new seat identity. Only eligible results after joining count. |
| The Company Line | Clear sites 1–40, open region 08 | Reroute freight, isolate live rails and rescue the night shift. Pull a lever during the Turnstile's sweep. Break the Rail Baron's couplers before attacking the engine. |
| Replay | Special jobs, Boss Intel and Site workshop | Try a circuit, a single boss phase, Port week, the three Aftershocks rescues and a crew evening. Save a Workshop design, duplicate it, test from a cell and then verify it from spawn. |

### Railway retries and crew changes

- Underground workers count toward total rescues. Only the operator beside the span counts toward the site 42 bonus, and only the three passengers count toward the site 45 bonus.
- On site 46 the first signal sets both freight destinations. High gives a Seam Saw, low a Foam Cannon. The second signal and checkpoint retries keep that line. On 47 the demolition rig continues to pursue the crew after the final link, including on a retry.
- On 43 and 44 a retry rebuilds damaged scenery. Losing an emergency light or a ladder still costs the bonus for the run. Start the site again for a fresh contract.
- In Boss Intel, Retry starts the selected phase again even after a kill. Campaign checkpoints and solo NG+ retain their own retry rules.
- Changing destinations at a Home Turf door or drill restarts the countdown. In a dedicated room, the incoming host receives launch and map-sharing controls while the roster is open.

### Compatibility and records

- Use protocol 12 on every desktop, web client and relay. Install the relay and client together. Ranks and selections travel with the occupied seat. The active hero determines which selection applies when an input is simulated.
- Each of sites 1–40 must be cleared for NG+. Site 40 and site 48 return to Home Turf. The railway and the original story each have their own NG+ run.
- Classic ends at 32. Republic adds 36 and 40. Docklands is 36 and 40 only. The rail circuit is 44 and 48. Only the last encounter awards a circuit record. New clean times distinguish difficulty and AI assistance.
- Workshop maps use version 1, 28 × 12 cells, a 2 KiB file limit, up to 24 enemies and 48 objects. K marks the checkpoint and V a required rescue. V and T cannot be mixed. The room receives the validated grid. Named slots and test results remain local to the author.
- A dedicated relay can transfer leadership. A desktop-hosted room closes with its relay. The 30-second reconnect window retries an open seat without reserving one. A player who takes a free seat starts fresh.

### Layout of sites 41–48

The ground is ballast over clay over a brick vault, and all of it can be dug. Service rooms sit under the track. Each room has one hatch with a ladder, and holds staff, supplies or a worker to free. Above ground there are station houses, scaffolds, chimneys, cranes and freight stacks. Sites 41, 42, 43, 45 and 46 have a new last stretch, so 42 and 43 no longer end after about 15 to 20 seconds.

- Switches, live rails, bonus ladders and posts, and the signal box keep their positions. The trains on 45 and the first train on 46 run a shorter route.
- Ground under machinery that cannot fall stays solid. So does the landing area of the span on 42.
- On 44 and 48 only the top layer can be dug. In trials, deeper pits trapped bots after the fight. The crane masts stand at the arena edges, and the barrels on 48 stay away from the Baron, because closer ones cut the fight by more than half.
- Per 40-tile screen, sites 41–48 went from 11 to 53 destructible built tiles above ground and from 1.1 to 5.0 enemies.

## Balance and validation

The [combined branch](https://github.com/Protonmatter/rubble-republic/actions/runs/53055940646) cleared 480/480 cases per mode. Normal had 471 first-attempt wins and 315 without a wipe. NG+ had 465 and 291. The four-client relay soak completed 108,000 ticks, compared 2,696 hashes and recorded a successful rejoin, 136 clears, zero resyncs and no failures. The [desktop rehearsal](https://github.com/Protonmatter/rubble-republic/actions/runs/53055940651) passed on six OS and CPU combinations. [Main CI](https://github.com/Protonmatter/rubble-republic/actions/runs/53057116036) passed all 356 Node tests and the browser and server checks.

Each case uses the real simulation with three reserves, up to four attempts and 300 seconds per attempt. The matrix uses solo and paired bots at seeds 11, 37, 73, 101 and 193. An attempt may contain team wipes and restarts. The last column counts only cases won on attempt one with zero wipes.

| Mode | Sites | Cleared within budget | First attempt | First attempt without a wipe |
| --- | --- | ---: | ---: | ---: |
| Normal | 1–40 | 400/400 | 391 | 239 |
| Normal | 41–48 | 80/80 | 80 | 76 |
| NG+ | 1–40 | 400/400 | 385 | 223 |
| NG+ | 41–48 | 80/80 | 80 | 68 |

After the routing fix, all ten NG+ runs on site 46 still won on the first attempt. The solo run at seed 37 needed a checkpoint retry, bringing wipe-free first wins across the railway down by one. A separate site 46 check used seeds 211–235 in both modes, solo and paired. The bots won 99 of those 100 cases on the first attempt. The solo NG+ bot at seed 212 timed out in the service trench and won on the next attempt.

The first run of the expanded build ran out of attempts in seven solo NG+ cases. The final solo NG+ boss respawn rule adds 60 ticks of protection, increasing to 120 extra ticks after two wipes. It leaves the initial spawn, boss health, multiplayer and the Auditor escort interval unchanged. All 60 solo boss cases passed on that build, but sites 16 and 32 stayed close to the limit and ran out of attempts after an unrelated weapon fix.

On site 16 a solo bot often beat the Auditor and then died on the way to the ship, usually under its own falling crane. The site has no checkpoint, so the boss came back at full health. After a wipe, a lone NG+ player now keeps the phase each boss had reached and any boss already beaten. This applies to every boss site. The hardest setting still starts over. Damage, health and escort timing are unchanged. On 40 seeds per site that were not used for tuning, a solo bot wins at least 35 first attempts on every boss site except 16, where it wins 29.

Normal sites 1–40 retained 391 first-attempt wins. Their wipe-free first attempts fell from 243 on the reviewed build to 239. Check repeated deaths and reserve pressure during playtesting.

To repeat the matrix, run the **Campaign balance** workflow or use Bash from the repository root with Node 22.18 or newer. This loop creates a fresh directory each time. Keep all ten files for each mode together. A failed bot run is retained for diagnosis.

```bash
set -eu
reports=$(mktemp -d)
echo "Reports in $reports"
failed=0
for mode in normal plus; do
  flags=()
  if [[ "$mode" == plus ]]; then flags+=(--plus); fi
  mkdir -p "$reports/$mode"
  for players in 1 2; do
    for seed in 11 37 73 101 193; do
      node tools/bot-run.ts "${flags[@]}" --players="$players" --seed="$seed" \
        --lives=3 --tries=4 --max=300 --jsonl > "$reports/$mode/$players-$seed.jsonl" || failed=1
    done
  done
  node tools/balance-report.ts "$reports/$mode/"*.jsonl || failed=1
done
test "$failed" -eq 0
```

## Human checks before release

The automated runs verify completion and state agreement. Human playtesting remains open. Have new players discover both routes at 42 without coaching. Test the new bosses with sound off and reduced motion, repeat 11, 16, 26 and 32 with a controller, and compare stock and alternate kits with a partner. Check touch controls on physical devices. Use the [playtest sheet](playtests/company-line.md) to record results. Recheck the native jobs for the exact release candidate.
