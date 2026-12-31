# Republic Art Overhaul

## 1. Visual direction

The two reference characters are Mags Calloway and the Harbormaster. The amber sky, ink outlines, printed shadows and enamel signs carry across the roster and the districts. Portraits get smooth downsampling. At gameplay scale, opaque pixel edges and separate weapon silhouettes keep the action legible. The HUD caches its small portrait sizes for reuse across frames.

![Mags in the field guide with the complete hero roster](art/crew.png)

## 2. Illustrated cast

ChatGPT Images produced twelve original PNG sheets. Five contain the 18 hero portraits, 11 boss portraits and the dispatch radio. Two contain eight wide landscape panels. Three transparent sheets provide hero heads and two transparent sheets provide boss machines and the radio. The crew biographies and tactical text live in [field-guide.ts](../src/client/field-guide.ts). The guide reads names, gear and boss attack orders from game data.

The press order in that file connects each portrait with its pixel parts. It stays independent of the order in which players unlock heroes. Keep the two HR units separate. Both appear at site 30, which brings the total to 11 bosses across 10 campaign encounters.

## 3. Gameplay sprites

[The sprite builder](../tools/art/build.ts) fits generated pixel parts to the existing poses, tool attachments and weapon positions. It builds 19 poses for each of two uniforms per hero, giving 684 transparent 32 × 32 frames. The [boss rigs](../tools/art/rig.ts) use individual part masks for movement and attack warnings. Each boss has four 128 × 120 frames anchored on row 118. The Harbormaster, for example, lifts its wrecking ball without lifting the tracks.

The atlas keys are `h/<hero>/<frame>`, `night/<hero>/<frame>`, `b/<boss>/<frame>`, `p/<hero>` and `pin/<boss>`. The atlas contains the complete game sprite set. The [hero](../assets/sheets/heroes.png), [portrait](../assets/sheets/portraits.png) and [boss](../assets/sheets/bosses.png) contact sheets are for visual inspection. Collision, weapon reach, attacks, scoring, map generation and random seeds stay in the simulation.

## 4. Where to see the art

- **Title → Crew** opens every profile, including locked previews. Selecting a recruit shows movement, weapons, the special and the passive. **Boss intel** shows the attack cycles and a defensive tactic.
- **Prints** fills as the campaign awards recruits and clears boss sites. The collection is derived from the save's existing clears. A player returning with all 40 sites complete immediately has all 29 prints.
- **Night shift** unlocks at three campaign clears with a hero. The optional `book.uniforms` choice survives save export and restore. It applies to local players using that hero, including the local seat in an online room. Other clients see the standard outfit. No room protocol change is needed.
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
node tools/art/cards.ts dist/review
node tools/bot-run.ts --max=300 --tries=4
node tools/playtest.ts
node tools/dock-check.ts
node tools/online.ts
```

Set `CHROME` if the browser checks need an explicit Chromium path. Run the online check on its own for a useful simulation rate measurement. The game build recreates `dist/`. Generate the printable guide and review images after it. Open `dist/field-guide.html` to browse all 29 cards using the drop-down or arrow keys. Printing includes the complete set. The guide has no save access.

The source archive contains the original PNGs in `originals/`. For a new import, install ImageMagick with WebP support and the `convert` command, then run `node tools/art/press.ts /path/to/originals` from the repository root. The inputs are `sheet0.png` through `sheet4.png`, `land0.png` and `land1.png`, `heads0.png` through `heads2.png`, and `boss0.png` and `boss1.png`. Import writes the WebP sheets and the transparent master in `tools/art/parts.png`. Run `npm run art` again after an import and inspect the resulting sheets.

### Campaign comparison against e9b22c6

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
