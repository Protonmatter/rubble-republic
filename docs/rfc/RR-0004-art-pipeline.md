# RR-0004: Art pipeline

Status: Accepted. Key words per RFC 2119 and RFC 8174.

1. The normal build reads checked-in illustration sheets and pixel parts. `npm run art` generates the PNG atlas, JSON index and contact sheets. A rebuild from the same inputs MUST be byte-identical. Source illustration import is a separate operation.
2. Art MUST be reviewed as contact sheets before release. The original plan specified the Claude Design canvas. Current sheet locations and inspection steps are in the [art notes](../republic-art.md).
3. Tile size is 16 px. Heroes are drawn in 32 by 32 cells with the feet at y=30.
4. Sprites use a dark outline and light from the upper left.
5. The game renders at 640 by 360 and scales up with nearest-neighbour sampling. A lone player or a close crew in a mission sees 480 by 270 of it. Bosses, spread crews and split views use the full 640 by 360.
6. Heroes MUST be told apart by outline alone. `RISE` in `src/client/theme.ts` holds the height offset the renderer needs for hats, tools and name tags.
7. Furniture, plants, stains, scorch marks and bodies are drawn by the client only. They MUST NOT affect the simulation.

## Cast and runtime checks

- `plates` in [field-guide.ts](../../src/client/field-guide.ts) maps six portrait sheets in press order. Maintain the 18 heroes, 13 bosses and dispatch radio independently of unlock order. The radio is outside the 31-print collection.
- [build.ts](../../tools/art/build.ts) emits 19 poses per hero in each of two uniforms. [rig.ts](../../tools/art/rig.ts) selects the hand-built railway machines in [rail.ts](../../tools/art/rail.ts). A boss uses four 128 × 120 frames with its feet on row 118. Keep gameplay hitboxes in the simulation.
- Check both pins on site 30, practice for 44 and 48, the optional Night shift outfit, reduced motion and legibility in split views. Verify the portrait and weapon silhouette in the single-file build as well as the served game.
- Run `node --test tests/art.test.ts` and regenerate the [printable guide](../republic-art.md#5-rebuild-and-verify) after the game build. The standalone guide must work without reading a player save.
