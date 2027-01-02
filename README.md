# Rubble Republic

[First mission](docs/player-walkthrough.md) · [Multiplayer & controllers](docs/play-together.md) · [All 48 routes](docs/campaign-walkthrough.md) · [Crew](docs/crew.md) · [Handbook](docs/README.md)

[Host a server](docs/hosting.md) · [Archify diagrams](docs/archify/README.md) · [Developer walkthrough](docs/developer-walkthrough.md) · [Release review](docs/release-readiness.md)

An original co-op run and gun platformer for 1 to 4 players. Dig through walls, topple towers and turn falling freight into a weapon. Bedrock protects essential routes. The setting, characters, code, art and sound are all made for this project.

- 18 playable heroes, including six Docklands specialists, each with a weapon, special, trait and melee of their own.
- An illustrated field guide with animated previews, 13 boss dossiers and 31 collectible prints.
- Towers, chimneys and billboards topple away from the cut and take their neighbours with them. Every mission has a set piece to bring down.
- Frightened staff run, trip and drop things. Lift them and throw them.
- 48 missions in 8 regions, including The Company Line, a hub you walk around in, and a story with cutscenes.
- 1 to 4 players on one screen or online, with rollback netcode. Players can join in the middle of a mission. On a dedicated server, leadership transfers when the host leaves. Leaving a desktop-hosted room shuts down its built-in server.
- Runs on macOS, Windows and Linux, on arm64 and x64, and in a browser.

## Field guide

Choose **Crew** on the title screen to browse the full cast. Select a portrait for a biography, a kit breakdown and a live sprite preview. **Boss intel** lists attack phases and how to dodge them. The mission board marks boss encounters, including both units at site 30. Press Tab to skip a briefing.

Recruit heroes and clear boss sites to fill **Prints**. Previewing a locked hero keeps the regular deployment requirements in place. Three campaign clears with a hero unlock that hero's **Night shift** uniform. Toggle it in their profile. The choice is saved on your device and travels with your seat in an online room. Your campaign history stays local.

## Play

Choose **Start digging → Normal → Declare independence** for a first run. In Break Room, rescue a worker, stand beside the survey spire until the charge is planted, then board the ship. [Follow the first three missions](docs/player-walkthrough.md#clear-break-room).

Choose a matching build from [Releases](https://github.com/Protonmatter/rubble-republic/releases) or [build from source](docs/developer-walkthrough.md#run-a-local-game). Check the archive against the release manifest and [follow the instructions for your device](docs/play-together.md#open-the-game). If the OS blocks a package, stop and verify the publisher and build. You can also open the game in a browser.

| Playing on | Start here |
| --- | --- |
| Windows, macOS or Linux | Extract the matching x64 or arm64 archive. Open `Rubble Republic.exe`, `Rubble Republic.app` or `./rubble-republic`. |
| iPhone, iPad or Android | Open the host’s game link in the browser. Turn the phone sideways and use [touch controls](docs/play-together.md#touch-controls) or [pair a controller](docs/play-together.md#pair-a-controller). |
| Desktop browser | Use the shared server link or open `rubble-republic.html` for offline play. `play-together.html` is the standalone guide. |

### Bring a crew

- **One screen** — Choose [Same screen](docs/play-together.md#one-screen) for a shared keyboard, two to four controllers, or a keyboard and controllers.
- **One home network** — On a desktop, choose **Online → Host on this computer**. Share the [LAN address and room code](docs/play-together.md#same-home-network).
- **Different networks** — Use the same [HTTPS game server](docs/play-together.md#different-networks-or-the-internet). Choose **Open a room** in the browser or **Open on server** in the desktop app. Share the invite and send the password separately.

### Sound

Open **Options** and choose **Test sound effects** to hear a shot on the left, breaking glass on the right, a blast and a checkpoint. Sound effects, ambience and music have separate volume controls. The game remembers them across sessions.

Wood, steel, concrete, earth, glass, ice and organic surfaces sound different underfoot and when broken. Split-screen play places sounds near the closest local player and pans toward that side of the screen. A train horn or boss warning briefly lowers the music and background sounds.

### Controls

| Action | Player 1 alone | Two on one keyboard, left | Right |
| --- | --- | --- | --- |
| Move | Arrows or WASD | WASD | Arrows |
| Jump | Space or Z | Space | Enter |
| Fire | J or X | F | Quote |
| Special | K or C | G | Semicolon |
| Melee, dig | L or V | H | L |
| Taunt / belt | T | T | Slash |
| Reserve action | R | R | Period |
| Orders | Q | Q | Comma |
| Skip | Tab | Tab | Tab |

Choose **Same screen** at the title or press F2 during local play to toggle the second keyboard player. Press Jump again in the air for a backflip. Hook gets a third jump and Whisper gets a dash. Move into a wall and hold Jump to climb. Hold Down and tap Melee to dig below you. Tap Melee to strike. Hold it beside someone light to lift them, then let go to throw: level, Up for high or Down for short. Shoot the rope above a hanging load, the tap on a gas tank or the straps on a stack of pipes. Stand close to a worker for a rescue. A rescue revives a fallen teammate first. On Ironhard, each player has one life and there are no flags or spare lives.

Local views split automatically when players separate. Move closer to reunite. In Home Turf the pause menu can regroup the crew at spawn. **Crew kits** shows each local hero's special, passive and controls. A card with the hero's special and melee slides in on every swap.

For [Xbox and PlayStation](docs/play-together.md#button-guide), press a direction to activate the first controller. In local play press **Menu / Options** on extra pads to join. Choose **Keyboard + gamepads** to reserve Player 1 for the keyboard. Online uses one player per device. Change keyboard bindings under **Controls**.

### Tool belt

Hold **Taunt** (T, Slash for the second keyboard player, LB on a gamepad or ! on touch). Press **Melee** to cycle tools. Press **Special** to use one.

| Tool | Action | Second action |
| --- | --- | --- |
| Winch | Latch onto a destructible wall. Cut the base while attached to pull a falling section toward you. | Press again to cut the anchor. Aim up for a higher anchor. Hold Down when using the anchored winch to brace for six seconds. Use Down again for early release. |
| Remote | Set a charge | Move away and press again to detonate. |
| Concrete | Cast a short wall | Hold Down to bridge a gap. |
| Magnet | Pull enemies, tanks and pipe bundles, then fire scrap | Hold Down to repel. |

While holding Taunt, **Fire** changes the firing pattern. **Jump** slides, mantles a low ledge or boosts a nearby teammate. Hold Down in the air to slam. Beside a defeated teammate, the same input can donate a reserve. Tap Taunt by itself to mark a threat or object. Up calls the crew forward and Down requests help.

Campaign clears per hero unlock rank II at 1 clear, III at 3, IV at 6 and V at 10. These improve alternate fire, unlock a separate reserve action and a choice of specials in the Field Guide, shorten tool cooldown and shorten movement cooldown respectively. The weekly mission disables the belt and rank bonuses.

**Reserve** uses R, gamepad LT, the second keyboard's period key or touch ALT. **Orders** uses Q, left stick click, the second keyboard's comma key or touch PING. Tap to mark. Hold and release with a direction to issue an order. Left means wait, right means cut, up means pull now and down means help. Release a long hold with no direction to acknowledge. If you previously bound Q or R to another action, assign a spare key under Controls.

### Picture and sound

Open **Options → Picture & accessibility** to choose Low, Balanced, High or Ultra and adjust light, particles, weather, screen flash and reduced motion. The game reduces effects in split views. **Local story voice** is off by default. It uses an installed English voice when supported and follows the effects volume. Captions stay on. Tab skips introductions and story scenes.

## Mission board

Open the board from the title or the local Home Turf pause menu. Each region is a site plan with one marker per mission. Highlight a marker to read its goal, set piece, contract and record. The marker's edge shows the best medal. At the tally, use Jump or Fire to advance, Special to replay or Melee to return home. In a group these actions cast votes.

- **Next mission** shows the next unlocked mission. **Find stamp** cycles through unlocked contracts you still need, skipping stamps you already earned. Both shortcuts let you read the brief before you press **Play**.
- A clear earns bronze. Complete the side contract or finish with zero deaths and retries for silver. Do both in a single run for gold. Records separate difficulty and AI assistance. All humans sharing a screen use the same local profile, and each distinct hero on their result cards gains one mastery clear.
- Complete a contract for a blue helmet lamp. Three campaign clears as a hero unlock gold chevrons. Toggle these in **Crew & gear**. Best rescues per mission count toward the three Home Turf workshops at 1, 4 and 8 workers.
- **Special jobs** offers a rotating weekly mission, **Last Shift** for 120 seconds of survival, the **Classic** boss circuit across eight arenas and two **Docklands** missions. In **Crane Strike**, save both workers before dropping the tower for the bonus. In **Deep Storage**, board the drill with Up, hold Down and Melee to drill, and eject with Special.
- **Build a test yard** stores one 14 by 7 layout locally. Pick a material, paint the cells and play from left to right. **Undo** and **Redo** cover up to 50 edits in this session. Clearing the grid counts as one edit. Check the tile count and save status below the grid. Practice awards no records. Special jobs never unlock campaign doors.
- New Republic changes the difficulty and replaces progress only on confirmation. Back keeps the current campaign.
- On touchscreens, tap a marker to read the brief, then press Play to launch. Campaign contracts on missions 5, 10, 13, 19, 24, 29 and 33–48 award separate stamps. Old medals stay in your book. Weekly jobs now use versioned records and a mission-relative clock.

### The Company Line

Clear every site from 1 through 40 to unlock NG+ and site 41. Site 40 returns you home. Pick region 08 from the board for [the railway routes](docs/campaign-walkthrough.md#08--the-company-line). Both chapters have their own ending. Sites 41–48 take the worker train home through switchyards, live rails and a moving rescue. The Turnstile and the Rail Baron have dossiers and practice rounds in Boss Intel. Try both routes on **42 · The Last Support**. Cut the striped foot or use the winch beside the yellow load. Rescue the operator before opening either route for the stamp.

- **Mission board → Special jobs** opens three training drills. You can also press Down and Skip at the Home Turf stalls. A stall starts the same countdown as a door, so the crew can still pick another. Retry rebuilds the drill. The Canteen has a material-cutting Seam Saw, a temporary landing pad from the Foam Cannon and a Signal Flare that draws ordinary patrols.
- **Circuits** includes the classic eight encounters ending at site 32. Docklands, Republic and Company Line have their own finish lines, records and clean times. Practice never grants campaign clears.
- **Aftershocks** follows three rescue calls in the quarry, frozen cable line and flooded port. **Port week** adds a fixed Monday UTC rotation with an unscored practice copy.
- **Crew evening** runs Derby, Relay and Double Trouble in sequence. The Derby winner's finishing position chooses the Relay obstacles. Each arena resets. The team earns a medal at the end.

### The Docklands

Clear The Monolith to unlock Port Authority. Existing saves carry over. The seventh region adds eight missions, six hero unlocks, two hats and eight contracts. Cargo lifts provide an upper route through the port. Watch the reversing magnets, break water mains to lower the flood and destroy relays to deactivate the laser gates. The last tunnel has a drill rig. The Harbormaster and The Foreclosure both change attack patterns as they take damage.

### Built to Break

- **Special jobs → Challenges & NG+** stacks ten optional rules on any unlocked mission. Some combinations can make extraction very difficult or impossible. Once you clear each original site from 1 through 40, New Game Plus carries your rules to the next site, remixes patrols and adds boss escorts. The Auditor and the Rail Baron have double the usual gap between escort waves. Solo boss respawns get an extra second of protection, rising to two extra seconds after the second wipe. A solo wipe keeps the boss phase you reached and a boss you already beat, except on the hardest setting. Each rule set and difficulty has independent records. See achievements under **Crew & gear**.
- **Special jobs → Crew events** lets you compete to destroy the tower blocks in Demolition Derby or pad time in King of the Site. Player-built walls, grates and bridges never earn Derby points. Rubble Relay requires each runner to pick up the baton and cross to the far flag. The runner keeps the baton if a teammate leaves. If the runner leaves or dies, pick it up again at the starting flag for that leg. Take on two bosses in Double Trouble or extract from Endless Siege after 45 seconds. Siege waves keep coming until you leave. An online host can launch events from the hub's pause menu.
- **Site workshop** has a 28 × 12 autosave and four named slots separate from the original Test Yard. Save, duplicate or recover the previous edit. Place one checkpoint and choose Target or Rescue goal. Test from here starts on an empty cell. Only completing a Play test from spawn marks the current map as verified. Choose a brush and tap a cell. On a phone, swipe to move the grid. Painting and undo preserve your position. Mark one spawn and exit with solid ground and room overhead. Add up to 24 enemies and 48 objects. Targets change the objective from escape to demolition. **Play test** runs the site immediately. Return to the workshop from pause. Undo and redo cover 80 edits. Import and export use a versioned JSON blueprint up to 2 KiB. Export a separate copy before moving devices. File validation checks structure, not whether a level is beatable.

## Moving or recovering a save

From the title choose **Options → Save & recovery → Export progress** before changing device, browser, site address or desktop installation. The JSON includes clears, records, mastery, stamps and your Test Yard. It excludes your server, name, bindings, sound settings and Site workshop library. Export each Workshop blueprint separately. On the destination, choose the file in the same menu, compare the clears, records and yard tiles, then select **Replace progress** or **Cancel**. This keeps that device’s controls and settings. Only version 1 saves up to 1 MiB are accepted. To undo, select **Preview previous backup** and confirm. Only the last local replacement is backed up.

A **Session only** warning means new progress may disappear on exit. Export it first. Free space or enable storage and use **Retry saving**. If another tab changed the save, reload before importing. Unreadable originals are protected from automatic writes. Restore a valid export to replace one, or confirm **New republic** or **Erase progress** to start over. Restoring or starting over keeps the damaged original in the browser storage key `rubble-republic.save.damaged` and preserves the previous backup.

If you see a warning about unsaved progress in **New Republic**, use **Export progress** to keep your latest clears, records, stamps and mastery. The game asks before discarding them. **Back** keeps your progress and returns to the difficulty choices.

Choosing **Play without saving** leaves your existing on-device save untouched. Changes to settings, the yard and campaign progress stay in memory even if storage becomes available again. In **Save & recovery**, use **Export progress** to keep a separate file or **Enable saving → Save now** to replace the local save and resume autosaving. The previous readable campaign becomes your backup. Reloading without saving discards that temporary session.

See the [current build notes](docs/company-line.md) and [historical verification records](docs/README.md#records-and-older-designs).

## Host a lobby

Use **protocol 12** on hosts, guests, spectators and relays. Upgrade or roll back together. The old protocol 10 and 11 previews use different railway rules. A mismatch is rejected before seat assignment.

1. Choose **Online** on the title screen or **Open to friends** in solo local play. Copy the invite from the room menu. Guests paste it into Online play, choose **Use invite** and check the server before joining. Share the password separately.
2. Open **Roster & voting** at Home Turf. Pick the job, site, difficulty and hero, then **Submit & ready**. The host can share a validated Workshop map for practice. A different map or a change to the host's proposed job, site or difficulty clears readiness.
3. When everyone is ready the host chooses **Launch vote**. Job, site and difficulty are decided separately. The host breaks a tie when their choice is tied for first. Otherwise seat order resolves it. Sites and heroes depend on the room's campaign. Walking into a portal is another way to start.
4. The online menu leaves play running. On the results screen Jump or Fire votes for next, Special for replay and Melee for home. These votes are separate from lobby readiness.

A room allows four players and two spectators. Use **Spectate** to watch without progress, follow a player in the roster or take an open seat at Home Turf. After a drop, a guest retries for up to 30 seconds. Opening another menu cancels recovery. A fresh join has a new seat identity. The host can remove a participant. Only the dedicated relay survives its original host leaving. Recent server history stays on the device and excludes room codes and passwords.

### Server options

Read the [operator guide](docs/hosting.md) for the hosting comparison, deployment files, secure WebSockets, acceptance tests and rollback. The [architecture diagrams](docs/archify/README.md) show where room state lives.

1. **In the game.** Choose Host on this computer. Friends on your network enter the address shown in your pause menu and the room code. For internet play, use a dedicated relay behind a TLS proxy.
2. **Headless server on this machine.** `npm ci && npm run build && npm run serve -- --host=127.0.0.1`
3. **Docker on this machine.** `docker build -t rubble-republic . && docker run -p 127.0.0.1:7777:7777 rubble-republic`

Open `http://127.0.0.1:7777` on the same machine for either local check. On a trusted LAN, replace `127.0.0.1` in the launch command with the host's private LAN address and restrict access to that subnet. Omitting the bind address can expose the unencrypted service on every interface. For a public deployment, use the [private relay and HTTPS proxy](docs/hosting.md#deploy-one-relay).

| Setting | Environment | Flag | Default |
| --- | --- | --- | --- |
| Port | `RR_PORT` | `--port=` | 7777 |
| Interface | `RR_HOST` | `--host=` | all |
| Room limit | `RR_ROOMS` | `--rooms=` | 200 |

`GET /healthz` reports rooms and connected room members, including spectators. Traffic is plain WebSocket. On the internet, put a TLS proxy such as Caddy in front of it, and enter `wss://your.host` as the server address.

## Develop

Use Node.js 22.18 or newer. See the [developer walkthrough](docs/developer-walkthrough.md) for the first build, a deterministic replay, browser prerequisites and troubleshooting.

```sh
npm ci
npm start               # build and open the desktop app
npm test                # rules, content and netcode tests
npm run check           # typecheck, tests and mission completion sweep
npm run test:missions   # a bot plays all 48 missions
npm run build           # bundle the standalone HTML and server before browser checks
node tools/playtest.ts  # audio, saves, views, input prompts, job selection and editor
node tools/dock-check.ts # all illustrated profiles, Docklands, blueprints and events offline
node tools/line-check.ts # eight rail sites, special jobs and an online NG+ vote
node tools/online.ts    # room voting, watching, late join, shared hashes and migration
node tools/room-check.ts # roster focus, full-room recovery and cancellation
node tools/frame-check.ts # 36 combinations of maps, quality and views
node tools/soak.ts --hz=180 # 108000 ticks with four clients
npm run art             # rebuild the sprite atlas and contact sheets
node tools/art/guide.ts # create dist/field-guide.html after the game build
npm run guide           # standalone guide at dist/play-together.html
npm run dist            # build the game, guide and six desktop packages
```

The [Republic art notes](docs/republic-art.md) cover ChatGPT Images artwork, sprite animation, the offline guide and campaign verification. The guide opens all 31 profiles without reading or writing a save.

The original effects and ambience in `assets/yard.mp3` were generated with OpenAI Sound, edited into short clips and crossfaded loops, and layered with the Web Audio synthesizer. The clip times live in `src/client/clips.ts`. Adjust the layers in `src/client/foley.ts`. The standalone build embeds the bank. If the browser cannot decode it, the game keeps the live synth effects and music.

Set `CHROME` to a local Chromium executable for browser checks. Use `node tools/bot-run.ts --lives=3 --players=1 --report > normal-1.csv` and repeat with `--players=2` for the Normal diagnostics. These reports record every attempted seed, including timeouts. The separate 60-reserve check fails if any mission cannot be finished. For balance comparisons, run the [full Normal and NG+ matrices](docs/company-line.md#balance-and-validation).

`npm run dist` works on macOS and Linux. On Linux, macOS packages need [rcodesign](https://github.com/indygreg/apple-platform-rs) to be signed. Set `RCODESIGN` to its path.

| Folder | Content |
| --- | --- |
| `src/sim` | Deterministic 60 Hz simulation. No clock, no DOM, no randomness from outside |
| `src/content` | Heroes, weapons, enemies, missions and story, as data |
| `src/net`, `src/server` | Rollback, sessions, protocol and lobby server |
| `src/client`, `electron` | Rendering, sound, input, menus and the desktop shell |
| `src/bot` | The bot that tests missions, plays the title screen and acts as AI teammate |
| `tools` | Art generator, build, packaging and test runners |
| `docs/rfc` | The rules that the code must follow (RFC 2119 wording) |
| `docs/journal.md` | What was done, why, and what is still untested |
