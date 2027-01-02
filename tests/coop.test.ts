import test from 'node:test';
import assert from 'node:assert/strict';
import { relayAddress, validRoomList } from '../src/client/relay.ts';
import { parseInvite } from '../src/client/recent.ts';

test('relay addresses round trip across browser, LAN, desktop and IPv6', () => {
  for (const [raw, expected] of [
    ['https://play.example.org/', 'wss://play.example.org'],
    ['WSS://PLAY.example.org:443', 'wss://play.example.org'],
    ['192.168.10.8', 'ws://192.168.10.8:7777'],
    ['localhost:7788', 'ws://localhost:7788'],
    ['[::1]', 'ws://[::1]:7777'],
    ['http://[::1]:8080/', 'ws://[::1]:8080'],
  ]) {
    assert.equal(relayAddress(raw), expected);
    assert.equal(parseInvite('Rubble Republic  ' + expected + '  Room ABCDE')?.server, expected);
  }
  assert.equal(relayAddress('play.example.org', true), 'wss://play.example.org');
  assert.equal(relayAddress('ws://play.example.org', true), '');
  for (const raw of ['', 'https://user:password@host', 'ws://x/game', 'abc:99999', 'host:0',
    'wss://x#token', 'https://x?key=1', 'bad host', 'ftp://foo', '//bad']) assert.equal(relayAddress(raw), '');
});

test('invalid or incompatible room lists do not populate join buttons', () => {
  const room = { code: 'ABCDE', name: 'Quarry', m: 0, n: 1, viewers: 0, v: 12 };
  assert.ok(validRoomList([room]));
  for (const item of [null, [undefined], [room, { ...room, n: 5 }], [{ ...room, viewers: '2' }],
    [{ ...room, v: '12' }], Array(61).fill(room)]) assert.equal(validRoomList(item), false);
});

import { primaryPad } from '../src/client/input.ts';
import { startServer, lanAddresses } from '../src/server/server.ts';
import { PROTOCOL } from '../src/net/protocol.ts';
import { once } from 'node:events';
import { WebSocket } from 'ws';

test('P1 uses the first available pad, excluding pads already controlling another seat', () => {
  const pads = [1, 3].map(index => ({ index } as Gamepad));
  assert.equal(primaryPad(pads, [{ kind: 'solo' }]), 1);
  assert.equal(primaryPad(pads, [{ kind: 'solo' }], 3), 3);
  assert.equal(primaryPad(pads, [{ kind: 'solo' }, { kind: 'pad', i: 3 }], 3), 1);
  assert.equal(primaryPad(pads, [{ kind: 'solo' }], 2), 1);
  assert.equal(primaryPad(pads, [{ kind: 'keyboard' }]), -1);
  assert.equal(primaryPad(pads, [{ kind: 'left' }, { kind: 'right' }]), -1);
  assert.equal(primaryPad(pads, [{ kind: 'solo' }, { kind: 'pad', i: 1 }]), 3);
  assert.equal(primaryPad(pads.slice(0, 1), [{ kind: 'solo' }, { kind: 'pad', i: 1 }]), -1);
});

test('restricted interface discovery does not prevent server startup and invalid limits fail closed', async () => {
  assert.deepEqual(lanAddresses(() => { throw new Error('unavailable'); }), []);
  for (const maxRooms of [NaN, -1, 0, 0.5]) await assert.rejects(startServer({ port: 0, maxRooms }), /RR_ROOMS/);
  await assert.rejects(startServer({ port: 65536 }), /RR_PORT/);
});

test('room creation rejects a password it cannot preserve and respects the configured room limit', async t => {
  const server = await startServer({ host: '127.0.0.1', port: 0, maxRooms: 1, quiet: true });
  t.after(() => server.close());
  const origin = '127.0.0.1:' + server.port;
  await assert.rejects(startServer({ host: '127.0.0.1', port: server.port, quiet: true }), {code:'EADDRINUSE'});
  assert.equal((await fetch('http://' + origin + '/healthz', { method: 'POST' })).status, 405);
  const creator = new WebSocket('ws://' + origin), other = new WebSocket('ws://' + origin);
  await Promise.all([once(creator, 'open'), once(other, 'open')]);
  const create = async (client: WebSocket, pass: string) => {
    const answer = once(client, 'message');
    client.send(JSON.stringify({ t: 'create', v: PROTOCOL, name: 'Player', room: 'Crew', tick: 0, pass }));
    return JSON.parse((await answer)[0].toString());
  };
  for (const pass of ['   ', '공동', ' a', 'a'.repeat(25)]) {
    assert.match((await create(creator, pass)).m, /ASCII/);
    assert.equal(server.rooms.size, 0);
  }
  assert.equal((await create(creator, 'Room 1')).t, 'joined');
  assert.match((await create(other, '')).m, /full/);
});

test('a joining player waits for the leader snapshot and the leader can hand off a pending join', {timeout: 10000}, async t => {
  const server = await startServer({ host: '127.0.0.1', port: 0, quiet: true });
  t.after(() => server.close());
  const [leader, next, viewer] = await Promise.all([0,1,2].map(async () => {
    const socket = new WebSocket('ws://127.0.0.1:' + server.port);
    await once(socket, 'open');
    return socket;
  }));
  const send = (client: WebSocket, data: object) => client.send(JSON.stringify(data));
  const waitFor = (client: WebSocket, type: string) => new Promise<any>(resolve => {
    const receive = (raw: Buffer) => {
      const msg = JSON.parse(raw.toString());
      if (msg.t === type) { client.off('message', receive); resolve(msg); }
    };
    client.on('message', receive);
  });
  const opened = waitFor(leader, 'joined');
  send(leader, { t:'create', v:PROTOCOL, tick:0, pass:'' });
  const { code } = await opened;
  const room = server.rooms.get(code)!;
  const requested = waitFor(leader, 'needsnap');
  send(next, { t:'join', code, v:PROTOCOL });
  assert.equal((await requested).to, 1);
  const pong = waitFor(next, 'pong');
  send(next, { t:'ready' });
  send(next, { t:'ping', c:1 });
  await pong;
  assert.equal(room.peers[1]?.playing, false);
  const restored = waitFor(next, 'snap');
  send(leader, { t:'snap', to:1, tick:0, state:'{}' });
  await restored;
  const active = waitFor(leader, 'cmd');
  send(next, { t:'ready' });
  await active;
  const requestViewer = waitFor(leader, 'needsnap');
  send(viewer, { t:'join', code, v:PROTOCOL, watch:true });
  assert.equal((await requestViewer).to, 4);
  const transferred = waitFor(next, 'needsnap');
  leader.close();
  assert.equal((await transferred).to, 4);
  assert.equal(room.host, 1);
  const synced = waitFor(viewer, 'snap');
  send(next, { t:'snap', to:4, tick:0, state:'{}' });
  await synced;
  assert.equal(room.asked.size, 0);
});
