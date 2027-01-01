# Docklands and Beyond implementation plan

**Historical implementation record** · [PR #5](https://github.com/Protonmatter/rubble-republic/pull/5) extended `81acadf` and merged at `af66724`. The five updates retained the offline HTML, numeric campaign IDs, version 1 saves and deterministic rollback. The figures below record the 40-site milestone.

[Republic Art](../../republic-art.md) records the portrait and sprite work. [The Company Line](../../company-line.md) records the later expansion to 48 sites, the current network version and the two-mode campaign results.

## Update 1 • Presentation and Feel
- [x] Cover profile migration and rendering budgets with tests. Add scalable particles, light, weather, flash and motion settings to the renderer, profile and options.
- [x] Add animated title, selectable crew portraits and kit previews. Improve player animation, site detail, weapon effects, mission establishing shots and the victory newspaper. Adapt the existing procedural audio mixer to action and add collapse stages.
- [x] Verify type checking, a browser build, UI navigation and split views.

## Update 2 • Tools of the Trade
- [x] Test directional pulls, remote detonation, cover and scrap, including a rollback round trip. Add deterministic player equipment and alternative attacks. Make movement, teamwork and tool actions available on all input devices.
- [x] Add mastery choices for each campaign hero, environmental hazards, reactive enemy tactics and boss escalations. Protect normal routes and weekly fairness.
- [x] Exercise the tools in a test site and rerun the original campaign tests.

## Update 3 • Better Together
- [x] Test the relay and peers. Support private room coordination, roster, votes, ready status, hero selection, connection feedback, moderation, recovery and spectator access. Update the protocol and document matching versions.
- [x] Add world pings and team moves, verify independent cameras and online host migration. Keep credentials out of saves and records.

## Update 4 • The Docklands
- [x] Cover mission limits and unlocks. Extend the campaign, board, route planner, hub, progression, assets and challenge tooling through mission 40. Keep the existing Boss Rush ending and weekly pool.
- [x] Build eight sites with interactive freight, magnet, flood, drill, blackout and evacuation systems. Integrate four specialist kits, two returning dockworkers, eight enemies, two bosses, dialogue, collectibles and regional music.
- [x] Run 40 missions × 5 seeds × 2 crew sizes under the original Normal rules. Compare the first 320 cases against the baseline separately from the 80 new ones.

## Update 5 • Built to Break
- [x] Test modifier isolation, alternate challenges and achievements. Add New Game Plus and repeatable multiplayer competitions with independent results.
- [x] Expand the editor with a larger grid, hazards, objectives, spawn and extraction, undo, preview and validated share files. Preserve legacy yards.
- [x] Run type checking, unit and regression suites, campaign diagnostics, browser play, online and performance checks. Review the whole branch and fix critical defects before pushing a draft against main. Track any remaining hardware or human checks explicitly.

## Verification record

The implementation is on `codex/docklands-and-beyond`, based on `81acadf`. The Docklands content landed before the lobby changes to give the new maps more time in automated play. Story voice is optional and uses an installed local English voice. The code falls back to captions. Project art and the score use the existing procedural tools.

| Update | Implementation | Primary checks |
| --- | --- | --- |
| Presentation and feel | Profile migration, visual budgets, animated crew cards, HUD, newspaper, music layers, sounds, cutscene settings | `tests/presentation.test.ts`, `tests/audio.test.ts` and the Chromium audio and view checks |
| Tools of the Trade | Rollback state, player input, terrain, winch direction, remote blast, quick cover, magnetic scrap, alternate fire, movement, mastery tiers | `tests/foreman.test.ts`, every-hero tests, four-player input stress and rollback checks |
| Better Together | Protocol 9 relay, two spectator seats, host controls, votes, ready states, reconnect, pings, crew moves, split-view effects budgets | `tests/net.test.ts`, `tools/online.ts`, `tools/soak.ts` and split-camera checks |
| The Docklands | Missions 33–40, seventh hub wing, six hero unlocks, freight, rising water, power relays, escaping the stern, eight enemies, two bosses, ranked contracts | `tests/content.test.ts`, `tests/docklands.test.ts`, offline smoke test and campaign matrix |
| Built to Break | Plus campaign, ten stackable rules, five crew events, achievements, personal event records and a validated 28 × 12 workshop | `tests/break.test.ts`, save recovery tests and `tools/dock-check.ts` |

### Normal campaign

These are bot cases. Each case uses three reserves, a 300-second cap per attempt and at most four attempts. Seeds are 11, 37, 73, 101 and 193, each with one and two players. Wiping inside an attempt can trigger a checkpoint restart. It does not automatically exhaust the attempt.

| Set | Cases | First attempt clear | First attempt clear without a wipe | Cleared in budget | Attempts |
| --- | ---: | ---: | ---: | ---: | ---: |
| Original 1–32 | 320 | 311 | 174 | 320 | 334 |
| Docklands 33–40 | 80 | 80 | 69 | 80 | 80 |
| Combined | 400 | 391 | 243 | 400 | 414 |

The original 334 attempts matched the stored baseline for outcome, ticks, deaths, wipes, rescues and goal and extraction timing. No case was incomplete. The separate high-reserve completion check also cleared all 40 sites.

```sh
mkdir -p reports
for players in 1 2; do
  for seed in 11 37 73 101 193; do
    node tools/bot-run.ts --players="$players" --lives=3 --max=300 --tries=4 --seed="$seed" --jsonl > "reports/$players-$seed.jsonl"
  done
done
node tools/balance-report.ts reports/*.jsonl
```

### Review fixes

- Prevent a flat map from activating distant checkpoint flags when a player jumps. Use the progression by height only for the two authored vertical chases. Raise the water high enough to threaten the quay while protecting extraction.
- Open extraction if a distant shot destroys a boss before its proximity trigger. Preserve tool modifiers, aim and rank during hit freeze.
- Close abandoned room sockets. Schedule dispatch after pending joins. Replay the old occupant's inputs when a new player receives a snapshot from before the seat changed hands.
- Require a runner to collect the baton before crossing. Save event scores only for eligible players on the device.
- Apply accessibility preferences to story flashes and shake. Make votes and site selection reachable by keyboard and gamepad. Keep event scores separate from the medal line.

### Operational checks and follow-up

Type checking and all 288 automated tests passed. Chromium covered save recovery, audio, local split views, all eight new maps, workshop import and export, New Game Plus and the crew events. The online browser run passed at 60 simulation ticks per second with ten matching state hashes when run alone. With other checks running concurrently, the initial run measured 49 ticks per second and missed the 55–65 gate.

The offline file, browser client and relay come from `npm run build`. Serve matching clients and relay together. Version 1 progress and the original 14 × 7 yard are retained. Workshop blueprints have a separate export. Back up progress before trying the branch. Keep the previous release available for rollback.

The local network soak ran 9,000 ticks across four WebSockets, including a host change and returning participant. It recorded 217 comparisons, 12 clears, zero resyncs and no failures. The longer 108,000 tick run is configured in Actions. The local Docker builder did not trust the registry certificate, so the validation build used an offline mount of cached lockfile packages. The image passed the health check, and its HTML, JS, CSS and atlas matched the local build.

Frame diagnostics covered six sites, three layouts and two quality presets. Headless software rendering under concurrent tests showed frame-time spikes, especially in four views. Before release, playtest the two boss arenas, flooded routes, controller and touchscreen chords, four-player frame pacing, mix clarity and installed voice support on physical devices. Modifier combinations and imported sites are not guaranteed beatable.
