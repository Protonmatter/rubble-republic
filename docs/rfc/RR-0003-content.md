# RR-0003: Content rules

Status: Accepted. Key words per RFC 2119 and RFC 8174.

1. The campaign MUST have at least 30 missions. It has 48 sites across eight regions, plus a walkable hub at ID 0.
2. Each mission MUST declare a `novelty` (what it introduces), a goal and a reward. No two missions MAY share a novelty or a reward.
3. Each mission MUST be finished by the bot in the real simulation before release (`npm run test:missions`).
4. Each hero MUST have a different primary, special, passive and melee. The melee MUST be drawn as its own tool.
   Each mission MUST have at least one set piece the player can set off, and its line in `SET_PIECES` in `src/content/campaign.ts`.
5. All names, characters, art, music and story MUST be original.
6. Story scenes are data (`src/content/story.ts`) and MUST be skippable.
7. Text MUST fit the pixel font's ASCII range.

## Optional jobs and contracts

Keep existing IDs stable. Sites 1–32 form the original six regions. Docklands occupies 33–40. The Company Line occupies 41–48. A special job uses a campaign biome and can reuse a layout. Its job key MUST travel with snapshots, retries and results, and MUST keep its records separate. An editor run MUST grant no records or campaign credit. A rush records the combined playing time only after the last boss and evacuation.

The client resolves the weekly job from the UTC week starting Monday and passes its hero, seed and mission into the simulation. The simulation uses Normal, the fixed hero, starter loot and no hub perk. A weekly job keeps the week it started under, including across retries. Returning home restores campaign rules.

The early tower contract uses the overlap of real falling tiles with the marked booth. Direct bullet damage to that booth cannot satisfy the contract. Campaign evacuation must remain possible after missing the contract. In the Docklands job the same collapse is required and retry rebuilds the supports.

## Campaign and progression

[sites.ts](../../src/content/sites.ts) defines chapter limits, eight hub wings, valid IDs and the original NG+ gate. [campaign.ts](../../src/content/campaign.ts) supplies the brief, novelty, reward and set piece. [missions.ts](../../src/content/missions.ts) assembles the ordered builders. Keep the arrays aligned when adding content.

- Campaign advancement stops after 40 and 48. Each of the first 40 clears is required to start NG+. New chapter clears MUST NOT substitute for missing original IDs. NG+ carries the selected rules to the next site within its chapter.
- [series.ts](../../src/content/series.ts) keeps Classic's eight encounters at 6, 11, 16, 21, 26, 30, 31 and 32. Republic appends 36 and 40. Docklands uses 36 and 40. Company Line uses 44 and 48. Both enemies at 30 count as one encounter. Aftershocks follows 2, 19 and 35. Crew evening runs Derby, Relay and Double Trouble. Record the series only at the final stage.
- [progress.ts](../../src/client/progress.ts) excludes practice keys, Test Yard, Workshop and intermediate results. Special-job scores stay separate. Only campaign results grant site clears, mastery and stamps. Stamps track 5, 10, 13, 19, 24, 29 and 33–48. Clean expert marks apply at 2, 13 and 29.
- Version 1 progress files contain `v`, `book`, `cleared` and the 14 × 7 `grid`. The 1 MiB limit is independent of the 2 KiB Workshop blueprint limit. Workshop maps are 28 × 12. Spawn and exit need support and headroom. At most one checkpoint is allowed. Target and required rescue cells are mutually exclusive.

## Railway invariants

| Sites | Required behavior |
| --- | --- |
| 41, 47, 48 | The protected booth or carriage is an optional objective. Losing it must leave a route to extraction. |
| 42 | Only rescuing the signal operator before the first release earns the stamp. Either route is valid. The last crane arm must release its load clear of the brick column. |
| 43, 44 | Damage to the protected lights or ladder rungs survives terrain reconstruction until a fresh run. The Turnstile bonus also needs a jam during a sweep. |
| 45 | Three required passengers advance the goal. Total rescues can include another worker. The bonus requires no wipe. |
| 46 | Both switches count, the first chooses the line, and every active player must be alive at the box by 3,600 active ticks for the bonus. |

[Content tests](../../tests/content.test.ts) · [Railway tests](../../tests/railway.test.ts) · [Campaign checks](../company-line.md#balance-and-validation)
