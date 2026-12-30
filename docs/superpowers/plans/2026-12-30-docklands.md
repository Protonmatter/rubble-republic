# Docklands and Beyond implementation plan

Implement in the current session using the executing-plans workflow. Branch from 81acadf. Keep the offline HTML, numeric campaign IDs, version 1 progress files and deterministic rollback. Use new controls and opt-in modes to protect the established routes through missions 1–32.

## Update 1 • Presentation and Feel
- [ ] Cover profile migration and rendering budgets with tests. Add scalable particles, light, weather, flash and motion settings to the renderer, profile and options.
- [ ] Add animated title, selectable crew portraits and kit previews. Improve player animation, site detail, weapon effects, mission establishing shots and the victory newspaper. Adapt the existing procedural audio mixer to action and add collapse stages.
- [ ] Verify type checking, a browser build, UI navigation and split views.

## Update 2 • Tools of the Trade
- [ ] Test directional pulls, remote detonation, cover and scrap, including a rollback round trip. Add deterministic player equipment and alternative attacks. Make movement, teamwork and tool actions available on all input devices.
- [ ] Add mastery choices for each campaign hero, environmental hazards, reactive enemy tactics and boss escalations. Protect normal routes and weekly fairness.
- [ ] Exercise the tools in a test site and rerun the original campaign tests.

## Update 3 • Better Together
- [ ] Test the relay and peers. Support private room coordination, roster, votes, ready status, hero selection, connection feedback, moderation, recovery and spectator access. Update the protocol and document matching versions.
- [ ] Add world pings and team moves, verify independent cameras and online host migration. Keep credentials out of saves and records.

## Update 4 • The Docklands
- [ ] Cover mission limits and unlocks. Extend the campaign, board, route planner, hub, progression, assets and challenge tooling through mission 40. Keep the existing Boss Rush ending and weekly pool.
- [ ] Build eight sites with interactive freight, magnet, flood, drill, blackout and evacuation systems. Integrate four specialist kits, two returning dockworkers, eight enemies, two bosses, dialogue, collectibles and regional music.
- [ ] Run 40 missions × 5 seeds × 2 crew sizes under the original Normal rules. Compare the first 320 cases against the baseline separately from the 80 new ones.

## Update 5 • Built to Break
- [ ] Test modifier isolation, alternate challenges and achievements. Add New Game Plus and repeatable multiplayer competitions with independent results.
- [ ] Expand the editor with a larger grid, hazards, objectives, spawn and extraction, undo, preview and validated share files. Preserve legacy yards.
- [ ] Run type checking, unit and regression suites, campaign diagnostics, browser play, online and performance checks. Review the whole branch and fix critical defects before pushing a draft against main. Track any remaining hardware or human checks explicitly.
