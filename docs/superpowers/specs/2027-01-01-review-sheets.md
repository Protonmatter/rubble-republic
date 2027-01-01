# Review sheets for The Company Line

[PR #8](https://github.com/Protonmatter/rubble-republic/pull/8) records a partial export.
The first three foes have gameplay IDs that differ from the sprites they use.

## Acceptance criteria

1. The renderer and review exporter share one pure enemy frame lookup. Resolve
   `fare` to `shield`, `pointsman` to `watchman` and `patcher` to `welder`.
   Preserve the frame number and use every other ID literally. Keep the renderer's
   animation and conditional Fare Inspector overlay separate.
2. Keep one 48 × 42 cell per non-boss except `dummy`, in content order, including
   repeated artwork. Centre frame 5 horizontally, align it to the bottom and scale
   by 3 with nearest-neighbour sampling. Keep boss frame 2 and both ID lists.
3. From the repository root, `node tools/art/cards.ts <directory>` must produce
   all 11 PNGs with their existing layouts. Check every requested key and its
   four integer coordinates and dimensions against the decoded PNG. Report the
   sheet and key for missing or invalid regions, and for sprites larger than the
   cell they are drawn in, terrain included. Exit unsuccessfully before creating
   or overwriting output. Never substitute an unrelated sprite.
4. Keep [RR-0004](../../rfc/RR-0004-art-pipeline.md) intact. The atlas and normal
   contact sheets must rebuild byte for byte. No changes to art sources, enemy
   definitions, simulation, saves or multiplayer protocol.
5. In the game, place each enemy by the size of the sprite it is drawn with, and
   use the shared lookup for the body it leaves. The three railway enemies must
   stand on the floor, lie down when stunned and leave a body like the crew whose
   art they wear.

## Verification

Run the CLI against the shipped atlas and a damaged copy. Compare exported cells
to atlas pixels using the mappings above independently of the production lookup.
Check the entire sheet inventory, dimensions, roster order and repeatability.
Run the [art workflow](../../republic-art.md#5-rebuild-and-verify), `npm run check`
and the railway browser test.
