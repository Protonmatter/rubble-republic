# RR-0001: Deterministic simulation and global rules

Status: Accepted. Date: 2026-12-28.

The key words MUST, MUST NOT, SHOULD and MAY are to be interpreted as described in RFC 2119 and RFC 8174 when, and only when, they appear in capitals.

## 1. Purpose
Define the single source of truth for gameplay. The client, the tests, the bots and every online peer run the same module (`src/sim`).

## 2. Determinism
1. The simulation MUST advance in fixed steps of 1/60 s. During play, `step(state, inputs, commands?)` is the tick entry point. The simulation applies tick-bound commands before player input. Launch and setup helpers also initialize state.
2. It MUST NOT read the clock, the DOM, the network or `Math.random`. Randomness MUST come from `state.rng`.
3. It MUST NOT call `Math.sin`, `Math.cos`, `Math.pow` or any other function whose result ECMAScript leaves implementation-approximated. `Math.sqrt`, `Math.imul`, `Math.floor`, `Math.abs`, `Math.min` and `Math.max` are exact and MAY be used. Trigonometry MUST use the table in `src/sim/math.ts`.
4. All mutable state MUST live in `state`. Entities MUST be flat records. A nested array inside an entity MUST be treated as immutable, so `cloneState` can copy shallowly.
5. Two runs with equal seed and inputs MUST give equal `hashState` on every tick.
6. Presentation (particles, sound, shake) MUST be driven by `state.ev`, which is cleared at the start of each step and excluded from the hash.

## 3. World
1. A map is a grid of 16 px tiles. Each tile has a material and hit points. Materials are defined in `src/sim/tiles.ts`.
2. Ordinary terrain MUST have a destruction path. Bedrock and closed gates resist damage. Gates open through objective logic. Air and fluid hazards do not use ordinary tile health. Armoured materials subtract their armour from each hit.
3. When tiles are destroyed, neighbours MUST be tested for support. A connected component that has no support from bedrock, the map edge or a temporary brace, and has at most 420 tiles, MUST detach and fall as one rigid group. It crushes what it lands on. A tall, narrow built structure that has lost the feet on one side MUST topple towards that side as one rigid group instead, turning about its last foot.
   - A toppling group is harmless until it has turned by 26 of 1024 units (about 9 degrees), so there is time to run.
   - It breaks what it sweeps through, and a standing structure it hits topples the same way.
   - It counts as one drop for contracts and statistics.
4. A falling group of fewer than 3 tiles MUST NOT kill a hero. A straight fall MUST NOT kill a hero before it has dropped 13 px.
5. Checkpoints and spires MUST stand on a bedrock plinth, which is placed when the map loads, so no explosion can remove a mission's goal or respawn point.
6. An escort cart MUST grind through soft tiles that block it or land on it.
7. Sand falls tile by tile. Fire spreads through flammable tiles. TNT and barrels chain with a short delay, so a chain reads as a sequence.

## 4. Health and damage
1. A hero dies from one hit, unless a shield, armour plate, mech or invulnerability window absorbs it.
2. Losing a life respawns the player at the last checkpoint, or near a living teammate, after 1.2 s with 1.5 s of invulnerability.
3. Freeing a captive grants one reserve except on Ironhard, which has no reserves or flags. If a teammate has no lives left, it MUST revive that teammate instead.
4. With hero swaps enabled, a rescue or respawn can change the current hero. The host MAY lock heroes.
5. Damage types are bullet, blast, fire, shock, melee, crush, acid and ice. Enemies MAY resist a type by a multiplier.
6. Explosions hurt enemies regardless of who caused them. Heroes MUST NOT hurt each other with bullets. A hero's own blasts and teammates' blasts MUST NOT kill heroes, except at Ironhard difficulty. Blasts from barrels, gas bottles, oil and TNT MUST be able to kill anyone.
7. A riot shield MUST break after it has blocked 10 damage, so a frontal fight always ends.
8. A hero buried inside tiles MUST be able to break out.
9. The state MAY freeze for a few ticks on a melee kill, a crush, a large nearby explosion, a hero's death or a boss's death. The freeze is part of the state, so every peer freezes on the same ticks. During a freeze the network tick continues. Players retain new action presses for the next active step. Timed traps, train horns and warning indicators use the gameplay clock, which pauses.
10. Staff with `fear` run from a teetering structure, a lit tank or a colleague's death. An enemy marked `light` can be lifted and thrown. A thrown enemy hurts whoever it hits, and itself.
11. Something breakable that is hit after its turn in a tick MUST still count, explode or open on the next tick.
12. Enemies perceive a hero through line of sight, then show an alert mark for a reaction delay before attacking.

## 5. Mission flow
Phases: `hub`, `cut`, `play`, `won`, `lost`. Transitions happen inside `step`, so they roll back like everything else. If no player is alive or able to respawn, the mission restarts from the last checkpoint with fresh terrain and completed objectives intact, including the escape phase. Without a flag the level normally restarts from the beginning. Solo NG+ boss progress has a specific exception below. Ironhard always starts over.

On a rising lift a respawning player appears on the platform, and the lift waits when nobody rides it. In a vertical chase, checkpoints trigger by height.

## 6. Budgets
A step SHOULD take under 1 ms and MUST take under 4 ms at the 99th percentile on the reference container, so that an 8-tick rollback fits in a frame.

## 7. Checkpoints and statistics

A retry rebuilds the authored layout. Object IDs follow builder order. A flag preserves completed targets, workers, gates, keycards, spires, nests, escort progress and the post-boss escape. Restoring the finale after victory removes the defeated boss and starts the escape hazard a safe distance from the respawn. A full restart restores the original objectives. The run clock, unique rescue credit, deaths, retries and destruction totals stay with the run. A fresh launch starts new counters.

The tally freezes the world while accepting continue input. An optional contract and a clean run each add one medal tier to a clear. A clean run has no deaths or retries. Each mission keeps its fastest time, highest medal and most rescues independently. Adding a bot marks the attempt as assisted even if the bot later leaves.

## 8. Rules added in The Company Line

- `s.tick` drives the input timeline. `s.time` counts active mission steps and pauses during hit freeze. The signal box bonus checks `s.time`. `gameplayTick(s)` is relative to `s.jobStart`. Do not use a wall clock or conflate these counters.
- A temporary brace lasts up to 360 active steps. Releasing it, destroying its support or expiring it queues another support check. A departing player's delayed cuts, charges and pipe impacts can still earn crew credit. A replacement occupant MUST NOT inherit personal credit.
- A checkpoint on 46 restores the first signal's route for both carriages without applying a second reversal. On 47, completing the final link keeps the advancing rig when the level supplies no replacement chase. See [line retry cases](../../tests/line-retries.test.ts).
- A single active player in an NG+ boss fight outside Ironhard keeps the reached phase and already defeated bosses across wipes. Recovery resumes at the start of the phase. Solo boss respawns have 60 extra invulnerability ticks, increasing to 120 after two wipes. Ordinary campaigns and multiplayer keep their checkpoint rules.
- A training drill or a Boss Intel rehearsal restarts fresh on Retry. Phase zero is a valid selection. On the tally, Special starts another attempt, Melee returns home and Jump or Fire advances. A changed hub destination restarts its countdown. Repeating the same selection MUST NOT prolong it.

[Simulation example](../developer-walkthrough.md#exercise-the-simulation-without-a-browser) · [Mission and record rules](RR-0003-content.md)
