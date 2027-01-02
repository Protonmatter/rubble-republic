# Rubble Republic architecture

[Player setup](../play-together.md) · [Server operations](../hosting.md) · [Developer walkthrough](../developer-walkthrough.md) · [Archify model](atlas-model.json)

**Each device runs the world. One relay keeps the room together.** If players can reach the game page but cannot find one another, check whether their WebSockets reach the same relay process. Room codes are local to that process.

| Question | Diagram |
| --- | --- |
| When does a mission count toward a local profile? | [Client runtime](#client-runtime) |
| What happens when input arrives late? | [Rollback](#rollback) |
| Who sends a new player the world? | [Room lifecycle](#room-lifecycle) |
| What must stay online for friends in different homes? | [Hosting](#hosting) |
| What happens before packages reach players? | [Release](#release) |

The diagrams describe paths through the source. The amber connections in **Hosting** show the proposed public deployment. Each figure opens as a scalable SVG. The [Archify Studio input](atlas-model.json) records the supporting files and line ranges for every component and connection.

## Client runtime

![Keys, touch and controller actions enter a session. The world feeds the picture and sound. A separate result check decides what to save.](client-runtime.svg)

The [input layer](../../src/client/input.ts) translates device actions into bit masks. [LocalSession and NetSession](../../src/net/session.ts) drive the same [world step](../../src/sim/step.ts). The simulation advances in fixed steps under the [determinism contract](../rfc/RR-0001-simulation.md).

The [client loop](../../src/client/main.ts) can display a predicted frame. It credits online results only after confirmation, checking the local seat and the tick when it joined. A later occupant of the same seat cannot inherit that result. The [profile store](../../src/client/storage.ts) keeps progress on that device and warns if the stored profile changes underneath it.

## Rollback

![The relay forwards a player’s input. Each peer can correct its prediction and replay, then report a confirmed state hash to the relay.](rollback.svg)

[Input frames](../../src/net/protocol.ts) carry one or more ticks. A sender targets the next tick plus two ticks of input delay. The [rollback engine](../../src/net/rollback.ts) predicts held movement and suppresses repeated taps. Once the simulation leads confirmation by 12 ticks, it stops advancing until it can make progress.

Late input that changes an earlier prediction triggers replay from a retained snapshot. Every 120 ticks, the [session](../../src/net/session.ts) can report a confirmed state hash. The [relay](../../src/server/server.ts) compares these reports to the leader’s hash. A disagreement can trigger a fresh world snapshot. This checks agreement between clients. It does not establish that a client played fairly.

## Room lifecycle

![A guest joins through the relay, the room leader supplies a snapshot, and the guest catches up before receiving a player seat. Viewers do not need a player seat.](room-lifecycle.svg)

1. The [relay](../../src/server/server.ts) checks the protocol, room code, password and seat type. There are four player positions and two viewer positions.
2. The relay asks the room leader for a confirmed world. It appends newer commands and inputs, then sends the result to the joining [client](../../src/net/session.ts).
3. The client restores the snapshot, applies outstanding history and signals readiness. A player receives a future join tick. A viewer can watch and later request an open seat in the hub.

**What survives a disconnect?** A running relay can transfer leadership to another active player. Closing a desktop-hosted game stops its [built-in relay](../../electron/main.ts). A guest’s [reconnect attempts](../../src/client/main.ts) share a [30-second deadline](../../src/net/protocol.ts) and require a reachable, surviving room. A successful rejoin creates a fresh seat identity.

## Hosting

![On a trusted LAN, friends connect to the desktop’s built-in relay. Across networks, a proposed Caddy proxy accepts encrypted connections on port 443 and forwards to one private relay on port 7777.](hosting.svg)

| Path | Player connection | Operational boundary |
| --- | --- | --- |
| Trusted LAN | Use the host’s displayed address and port. The [desktop shell](../../electron/main.ts) requests 7777 and can fall back to another port. | The host must keep the built-in server running. This direct path uses plain HTTP and WebSocket. |
| Different networks | Use the same HTTPS origin for the game and secure WebSocket endpoint for the room. See [address handling](../../src/client/relay.ts). | The [Compose example](../../deploy/compose.yaml) publishes TCP 80 and 443 to Caddy. [Caddy](../../deploy/Caddyfile) proxies game traffic to the private relay and keeps the [health probe](../../Dockerfile) internal. |

The [headless server](../../src/server/main.ts) creates an in-memory [room map](../../src/server/server.ts). Restarting the process ends those rooms. Adding independent replicas behind a generic load balancer can split one group across several room maps. Before scaling horizontally, provide a way for every player with the same room code to reach its owning process. See the [hosting guide](../hosting.md) for deployment and verification.

## Release

![A version tag starts CI. After version and audit checks, the workflow builds the downloads, starts all six desktop targets and verifies the manifest before creating a draft release.](release.svg)

The [release workflow](../../.github/workflows/release.yml) first calls [CI](../../.github/workflows/ci.yml). The build checks the tag against the package version and audits dependencies before running the [bundle build](../../tools/build.ts) and [desktop packager](../../tools/package.ts). The staged manifest includes the browser game, the player guide and the desktop archives.

The [desktop smoke test](../../tools/desktop.ts) launches two copies, opens a room, joins, enters a mission and checks host shutdown. The workflow targets macOS, Windows and Linux on both x64 and arm64. After all six jobs pass, the workflow verifies the checksums and creates a **draft GitHub release**. An operator reviews the candidate and publishes it separately. Deploying the multiplayer service is a separate operation.

For a specific candidate, inspect the actual job results and distribution signatures. A checksum verifies the file against the manifest. It cannot establish the publisher’s identity on its own.

## Maintain the diagrams

The [model](atlas-model.json) is the single source for both formats. Edit the relevant labels, relationships and citations. Each citation has a unique fragment of one line (`anchor`), an optional number of context lines above it (`before`), and one-based, inclusive `line` and `end_line` values. A single-line citation needs only `line` and its anchor.

From the game repository root, run the following with Node.js. Rendering uses the existing six-panel layout and requires no package installation.

```sh
node docs/archify/render.mjs
node docs/archify/render.mjs --check
```

If a source block moved intact, run `node docs/archify/render.mjs --refresh` to update its line ranges and rebuild the figures. A missing or ambiguous anchor stops the refresh. If the block itself changed, choose a new unique anchor or adjust the range as needed. Review the diff against the source and rerun the check.

CI checks the references, anchor positions, diagram connections and rendered files. It cannot detect a change in meaning that leaves an anchor in place or establish runtime behavior.

### Build the interactive atlas

With a local copy of Archify Studio supporting atlas input v1, Python 3.11+ and Node.js 22+, run the following from the game repository root. Set `STUDIO` to your local Studio directory. Use a fresh output directory when the input changes.

```sh
STUDIO=../archify-studio
python3 "$STUDIO/studio/tools/package_atlas.py" \
  --model docs/archify/atlas-model.json --source-root . --out dist/archify/packet
node "$STUDIO/studio/build.mjs" \
  --atlas dist/archify/packet --out dist/archify/index.html
```

Open `dist/archify/index.html` locally. Select a component or arrow to read its source excerpt. **Relationships** lists the connections, **Evidence** shows the source files and **Open questions** identifies checks that need real devices, a network or a release candidate. The offline file embeds the full text of every declared source. Review these files before sharing it. Running the game build clears `dist/`.
