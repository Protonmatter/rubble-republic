# Rubble Republic

An original co-op run and gun platformer for 1 to 4 players. Everything except bedrock can be blown up, burned, dug through or dropped on someone. The setting, characters, code, art and sound are all made for this project.

- 12 heroes. Each has its own weapon, special and trait.
- 32 missions in 6 regions, 26 regular enemies and 9 bosses, a hub you walk around in, and a story with cutscenes.
- 1 to 4 players on one screen or online, with rollback netcode. Players can join in the middle of a mission. If the host leaves, another player takes over.
- Runs on macOS, Windows and Linux, on arm64 and x64, and in a browser.

## Play

Desktop packages are on the Releases page.

| System | First start |
| --- | --- |
| macOS | Unzip and open the app. It is not notarized by Apple, so macOS blocks it once. Go to System Settings, Privacy and Security, and choose Open Anyway. |
| Windows | Unzip and run `Rubble Republic.exe`. SmartScreen may warn, because the file has no paid certificate. Choose More info, then Run anyway. |
| Linux | Unpack and run `./rubble-republic`. If it reports a sandbox error, run `sudo chown root chrome-sandbox && sudo chmod 4755 chrome-sandbox` in the folder. |

`rubble-republic.html` is the whole game in one file. Open it in a browser for solo or same-screen play.

### Controls

| Action | Player 1 alone | Two on one keyboard, left | Right |
| --- | --- | --- | --- |
| Move | Arrows or WASD | WASD | Arrows |
| Jump | Space or Z | Space | Enter |
| Fire | J or X | F | Quote |
| Special | K or C | G | Semicolon |
| Melee, dig, rescue | L or V | H | L |
| Taunt | T | T | Slash |

Press F2 in a game to add the second keyboard player. Push into a wall and hold Jump to climb.

Gamepads work for up to 4 players. Press Start on a pad to join. Keys can be changed under Controls.

## Host a lobby

There are three ways.

1. **In the game.** Choose Play with friends, then Host on this computer. Friends on your network enter the address shown in your pause menu and the room code. For friends outside your network, forward TCP port 7777.
2. **Headless server.** `npm ci && npm run build && npm run serve`. It also serves the browser version at the same address.
3. **Docker.** `docker build -t rubble-republic . && docker run -p 7777:7777 rubble-republic`

| Setting | Environment | Flag | Default |
| --- | --- | --- | --- |
| Port | `RR_PORT` | `--port=` | 7777 |
| Interface | `RR_HOST` | `--host=` | all |
| Room limit | `RR_ROOMS` | `--rooms=` | 200 |

`GET /healthz` reports rooms and players. Traffic is plain WebSocket. On the internet, put a TLS proxy such as Caddy in front of it, and enter `wss://your.host` as the server address.

## Develop

Needs Node 22.18 or later.

```sh
npm ci
npm start               # build and open the desktop app
npm test                # rules, content and netcode tests
npm run test:missions   # a bot plays all 32 missions
node tools/online.ts    # three browsers play online through the menus
npm run art             # draw all sprites again from code
npm run dist            # build all six desktop packages into release/
```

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
