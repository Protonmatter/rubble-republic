# Republic Art Overhaul

[Handbook](README.md) · [Crew and loadouts](crew.md) · [Rendering requirements](rfc/RR-0004-art-pipeline.md)

**Current build** · 18 heroes, 13 boss portraits, 31 collectible prints and a separate dispatch radio. The original comparison at the end is a 40-site historical record.

## 1. Visual direction

The two reference characters are Mags Calloway and the Harbormaster. The amber sky, ink outlines, printed shadows and enamel signs carry across the roster and the districts. Portraits get smooth downsampling. At gameplay scale, opaque pixel edges and separate weapon silhouettes keep the action legible. The HUD caches its small portrait sizes for reuse across frames.

![Mags in the field guide with the complete hero roster](art/crew.png)

## 2. Illustrated cast

For the original Docklands overhaul, ChatGPT Images produced twelve PNG sheets. Five contain the 18 hero portraits, 11 boss portraits and the dispatch radio. Two contain eight wide landscape panels. Three transparent sheets provide hero heads and two transparent sheets provide boss machines and the radio. The crew biographies and tactical text live in [field-guide.ts](../src/client/field-guide.ts). The guide reads names, gear and boss attack orders from game data.

The press order in that file connects each portrait with its pixel parts. It stays independent of the order in which players unlock heroes. Keep the two HR units separate. Both appear at site 30. With the Turnstile at 44 and the Rail Baron at 48, there are 13 dossiers across 12 encounters. The sixth portrait sheet, `assets/sheet5.webp`, adds these two machines. Their in-game rigs and pins are drawn by [rail.ts](../tools/art/rail.ts).

## 3. Gameplay sprites

[The sprite builder](../tools/art/build.ts) fits generated pixel parts to the existing poses, tool attachments and weapon positions. It builds 19 poses for each of two uniforms per hero, giving 684 transparent 32 × 32 frames. The [boss rigs](../tools/art/rig.ts) use individual part masks for movement and attack warnings. Each boss has four 128 × 120 frames anchored on row 118. The Harbormaster, for example, lifts its wrecking ball without lifting the tracks.

The atlas keys are `h/<hero>/<frame>`, `night/<hero>/<frame>`, `b/<boss>/<frame>`, `p/<hero>` and `pin/<boss>`. The atlas contains the complete game sprite set. The [hero](../assets/sheets/heroes.png), [portrait](../assets/sheets/portraits.png) and [boss](../assets/sheets/bosses.png) contact sheets are for visual inspection. Collision, weapon reach, attacks, scoring, map generation and random seeds stay in the simulation.

## 4. Where to see the art

- **Title → Crew** opens every profile, including locked previews. Selecting a recruit shows movement, weapons, the special and the passive. **Boss intel** shows the attack cycles and a defensive tactic.
- **Prints** fills as the campaign awards recruits and clears boss sites. The collection is derived from the save's existing clears. Clearing all of sites 1–40 yields 29 prints. Clear 44 and 48 for the final two. Railway souvenirs are separate.
- **Night shift** unlocks at three campaign clears with a hero. The optional `book.uniforms` choice survives save export and restore. The local renderer reads the profile for a local seat. Protocol 12 also synchronizes outfit and kit choices for remote seats. The cosmetic choice leaves collision and damage unchanged.
- **Mission board** pairs illustrated districts with crew and boss pins. Site 36 in the Docklands is a quick check of the map, the dispatch panel and a boss reveal.
- **Story and combat** use speaker portraits, boss introductions with a short sound cue, co-op status portraits, swap cards, boss health bars and the results page. The reveal occupies the last panel of the existing briefing. Captions and the Tab skip remain available. Reduced motion keeps the boss warning visible without cycling its warning state.

![Docklands mission board with Harbormaster and Foreclosure pins](art/board.png)

![Harbormaster briefing showing the opening attack and the original speaker caption](art/reveal.png)

## 5. Rebuild and verify

Node 22.18 or later and the checked-in assets are enough for routine builds. No image service is called at build time or during play.

```sh
npm ci
npm run art
npm run typecheck
npm test
npm run build
node tools/art/guide.ts
node tools/art/cards.ts dist/cards
node tools/bot-run.ts --max=300 --tries=4
node tools/playtest.ts
node tools/dock-check.ts
node tools/line-check.ts
node tools/online.ts
```

Set `CHROME` if the browser checks need an explicit Chromium path. Run the online check on its own for a useful simulation rate measurement. The game build recreates `dist/`. Generate the printable guide and review images after it. Open `dist/field-guide.html` to browse all 31 cards using the drop-down or arrow keys. Printing includes the complete set. The guide has no save access.

**Review sheets.** `npm run art` rebuilds the contact sheets in `assets/sheets/`.
For the 11 design review PNGs, run `node tools/art/cards.ts dist/cards` after the
game build. Use a separate output directory because several filenames overlap.
The command prints the foe and boss IDs in column order. The [shared frame lookup](../src/client/theme.ts)
uses `shield` for `fare`, `watchman` for `pointsman` and `welder` for `patcher`.
Each keeps its own slot in `foes.png`. The sheet shows the base sprites without
in-game overlays. Missing, invalid or oversized regions are reported by sheet and
key before any PNGs are written. Run `node --test tests/cards.test.ts` to check the
[review sheet requirements](superpowers/specs/2027-01-01-review-sheets.md).

**Reimporting source art.** The original archive predates the railway sheet. The current [press script](../tools/art/press.ts) follows all six rows of `plates`. It expects `sheet0.png` through `sheet5.png`, `land0.png` and `land1.png`, `heads0.png` through `heads2.png` and `boss0.png` through `boss2.png`. Check that the complete input set is available before running it. The script overwrites WebP files and `tools/art/parts.png`. Run `node tools/art/press.ts /path/to/originals` only in an isolated checkout with ImageMagick's `convert` and WebP support. Rebuild and compare the atlas, review the railway pins and check all portraits in the offline file.

## Campaign comparison against e9b22c6

This section records the original Docklands art pass at 40 missions. Running the commands on current main covers 48. See [current results](company-line.md#balance-and-validation) for comparison.

```sh
reports=$(mktemp -d)
for players in 1 2; do
  for seed in 11 37 73 101 193; do
    node tools/bot-run.ts --players="$players" --seed="$seed" --lives=3 --max=300 --tries=4 --jsonl > "$reports/$players-$seed.jsonl"
  done
done
node tools/balance-report.ts "$reports"/*.jsonl
```

| Normal campaign | Cases | First attempt | First attempt without a wipe | Cleared in budget |
| --- | ---: | ---: | ---: | ---: |
| Sites 1–32 | 320 | 311 | 174 | 320 |
| Sites 33–40 | 80 | 80 | 69 | 80 |
| Full campaign | 400 | 391 | 243 | 400 |

All 414 attempts matched the previous build on outcome, ticks, deaths, wipes, rescues, objective timing and extraction timing. All ten JSONL reports also matched a fresh baseline byte for byte. The independent bot check cleared 40 of 40 missions. These runs establish simulation parity. Human playtesting is still useful for judging the visibility of attack warnings in crowded fights, physical controller navigation and readability on small devices.

### Regression coverage

- Type checking and the production build passed. All 295 automated tests passed, including seven new tests in [art.test.ts](../tests/art.test.ts). Rebuilding reproduced the atlas, index, icon and contact sheets byte for byte.
- The offline browser exercise covered all 29 portraits and sprite previews, both site 30 pins, the collection, the mastery outfit and skipping the Harbormaster introduction. A separate pass advanced all ten boss briefings to their final panel, skipped into play and verified the expected 11 boss spawns. Browser playtests also covered save recovery, audio, local splits, guest progress, Docklands and custom jobs.
- The first online run measured 54 ticks per second against the existing requirement of more than 55. After caching the small HUD portraits, the isolated rerun measured 60.5. All 10 shared state hashes agreed through host migration with zero resyncs. The short sample is sensitive to host load.
- A Docker build using cached lockfile packages passed the server health check. All seven WebP assets returned HTTP 200 with the image/webp content type.
