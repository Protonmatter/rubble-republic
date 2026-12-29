# RR-0003: Content rules

Status: Accepted. Key words per RFC 2119 and RFC 8174.

1. The campaign MUST have at least 30 missions. It has 32, in 6 regions, plus a walkable hub.
2. Each mission MUST declare a `novelty` (what it introduces), a goal and a reward. No two missions MAY share a novelty or a reward.
3. Each mission MUST be finished by the bot in the real simulation before release (`npm run test:missions`).
4. Each hero MUST have a different primary, special, passive and melee. The melee MUST be drawn as its own tool.
   Each mission MUST have at least one set piece the player can set off, and its line in `SET_PIECES` in `src/content/campaign.ts`.
5. All names, characters, art, music and story MUST be original.
6. Story scenes are data (`src/content/story.ts`) and MUST be skippable.
7. Text MUST fit the pixel font's ASCII range.

## Optional jobs and contracts

Campaign numbering stays at 1 through 32. A special job uses a campaign biome and can reuse a layout. Its job key MUST travel with snapshots, retries and results, and MUST keep its records separate. An editor run MUST grant no records or campaign credit. A rush records the combined playing time only after the last boss and evacuation.

The client resolves the weekly job from the UTC week starting Monday and passes its hero, seed and mission into the simulation. The simulation uses Normal, the fixed hero, starter loot and no hub perk. A weekly job keeps the week it started under, including across retries. Returning home restores campaign rules.

The early tower contract uses the overlap of real falling tiles with the marked booth. Direct bullet damage to that booth cannot satisfy the contract. Campaign evacuation must remain possible after missing the contract. In the Docklands job the same collapse is required and retry rebuilds the supports.
