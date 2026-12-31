# RR-0002: Lobbies and rollback netcode

Status: Accepted. Key words per RFC 2119 and RFC 8174.

## 1. Transport
WebSocket (RFC 6455). Control frames are UTF-8 JSON text (RFC 8259). Input frames are binary. The server is a relay and MUST NOT run the simulation. The same port serves the browser client over HTTP and `GET /healthz`.

## 2. Rooms
1. A room has a 5-character code, a public flag, an optional password, 4 slots and one host (the lowest occupied slot).
2. The server MUST validate every message, cap frames at 4 MiB for snapshots and 64 KiB otherwise, limit message rate, and strip control characters from names.
3. If the host leaves, the next lowest slot becomes host. The game continues, because every peer holds the full state.

## 3. Input frame (binary, little endian)
`u8 type=1, u8 slot, u32 firstTick, i8 advantage, u8 count, u16 bits[count]`. The server MUST overwrite `slot` with the sender's slot.

## 4. Rollback
1. A peer applies its own input after a delay of 2 ticks and predicts remote input by repeating the last known value.
2. When a real input differs from the prediction, the peer MUST restore the snapshot before that tick and re-simulate.
3. A peer MUST NOT run more than 12 ticks past the oldest unconfirmed input. It stalls instead.
4. A peer that is ahead of the others SHOULD skip single frames to converge.
5. Events re-emitted during re-simulation MUST NOT be presented twice.

## 5. Membership
Join and leave are commands bound to a tick that the server chooses, so all peers apply them on the same tick. A joiner receives a serialised snapshot from the host plus the input log since that tick.

## 6. Desync
Every 120 ticks, each peer reports the hash of a confirmed state. If a hash differs from the host's, the server MUST request a snapshot from the host and send it to the peer that differs.

## 7. Trust model
Co-op between friends. Peers can cheat, and this is accepted. A peer MUST NOT be able to crash the server or another peer with malformed data.

## Snapshot rules
1. A snapshot or hash MUST NOT be sent for a tick that still needs repair.
2. A replay that reaches back to before a player left MUST use that player's recorded inputs.
3. If a command lands inside a snapshot that is on its way, the server MUST ask for a new snapshot.

## 8. Protocol 5 and personal progress

Protocol 3 adds the turning group, the freeze counter, held and thrown enemies, and the melee and lift timers to the state. Protocol 4 adds the flip timer, the mid-air jump and the rule that every explosive goes off. Protocol 5 stores action presses made during hit freeze and the return position of each practice dummy in snapshots. The input format is unchanged. Hosts, players and relays must update together.

The room owns its shared campaign unlocks. A profile MUST only add the mission the player finished. A clear captures the tick, the result and the participants, including their seat and join tick. Result objects, rescue ID lists and job definitions are immutable after capture. The simulation replaces them on change, so historical snapshots remain valid.

The online client consumes the confirmed timeline and checks both seat and join tick before writing a result. A device records the run once and credits the hero of every human seat it controls. A later occupant of the same seat receives no credit for that win. Local play consumes the current state directly. When a host loses the relay, offline continuation starts from the confirmed state. A peer on an older protocol must update before joining.

Leadership transfer requires a running relay. Leaving a desktop-hosted game also shuts down the built-in relay. Tell the host before they leave.

## Protocol 8 and room recovery

Protocol 8 distinguishes a full room from other join errors with the optional `reason: 'full'` field. The updated client and relay also enforce matching versions because Derby scoring, relay baton ownership and Giants melee hit detection affect deterministic state. Protocol 7 clients need to update before joining.

A disconnected guest first waits 700 ms. Every attempt shares one deadline, 30 seconds after the drop. If the relay cannot be reached, or the connection closes before the guest has a seat, the client dials again after two seconds. If the handshake finds a full room, it repeats the same join on its unassigned connection every two seconds. This spans the nine-second idle timeout and the three sweeps the relay needs to release every guest seat. Any other refusal ends recovery. Manual joins and rejected credentials receive immediate feedback. A menu change cancels a pending recovery. A successful rejoin uses a fresh seat and a fresh join tick. Display names grant no ownership.

Spectator pings keep their own connection alive. A paused solo host can remain connected with spectators. With multiple players, the relay removes at most one idle player per room per sweep, starting with the oldest input tick. This gives the remaining players time to send inputs again if they reached the rollback limit while waiting for the disconnected seat.

## Protocol 9 and NG+ reinforcements

A host can open an active NG+ run to friends. On mission 16, the first skimmer check stays at mission tick 220 and subsequent checks run every 520 ticks. Other NG+ bosses keep the 260-tick interval. Protocol 8 clients would simulate extra enemies starting at tick 480, so players and relays must update together. The snapshot format is unchanged.
