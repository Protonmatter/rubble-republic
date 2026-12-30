// Exercise the production client and relay. Leave a dropped seat on the relay
// until its normal idle sweep, as happens when a connection goes half-open.
import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import { once } from 'node:events';
import { connect, createServer, type AddressInfo, type Socket } from 'node:net';
import { WebSocket as Client } from 'ws';
import { chromium, type Page } from 'playwright-core';
import { startServer } from '../src/server/server.ts';
import { PROTOCOL } from '../src/net/protocol.ts';

import type { NetSession } from '../src/net/session.ts';
import type { State } from '../src/sim/state.ts';
declare const __rr: { sess: NetSession | null; s: State; ui: { screen: string } };
declare global {
  interface Window {
    seat: WebSocket;
    attempts: number;
  }
}

const server = await startServer({ port: 0, host: '127.0.0.1', dir: 'dist/web', quiet: true });
const browser = await chromium.launch({
  executablePath:
    process.env.CHROME ??
    (existsSync('/usr/bin/google-chrome')
      ? '/usr/bin/google-chrome'
      : '/opt/pw-browsers/' + readdirSync('/opt/pw-browsers')[0]),
  args: ['--no-sandbox', '--mute-audio'],
});
const url = '127.0.0.1:' + server.port;
const errors: string[] = [];
async function player(name: string, address = url) {
  const p = await browser.newPage({ viewport: { width: 960, height: 540 } });
  p.on('pageerror', (err) => errors.push(err.message));
  await p.goto('http://' + address);
  await p.click('[data-v=friends]');
  await p.fill('#name', name);
  return p;
}
async function enter(page: Page, code: string, pass = '') {
  await page.evaluate(() => {
    const w = window;
    const send = WebSocket.prototype.send;
    w.attempts = 0;
    WebSocket.prototype.send = function (data) {
      if (typeof data === 'string' && JSON.parse(data).t === 'join') {
        w.seat = this;
        w.attempts++;
      }
      send.call(this, data);
    };
  });
  await page.fill('#code', code);
  await page.fill('#jpass', pass);
  await page.click('form [data-a=join]');
  await seated(page);
}
const seated = (page: Page, timeout = 9000) =>
  page.waitForFunction(() => __rr.sess?.live && __rr.sess.slots.length === 1, undefined, { timeout });
async function openRoom(name: string) {
  const page = await player(name);
  await page.click('[data-a=host]');
  await page.waitForFunction(() => __rr.sess?.code);
  return { page, code: await page.evaluate<string>('__rr.sess.code') };
}
// Guests behind this proxy lose their connection while the relay stays up.
let online = true;
const pipes = new Set<Socket>();
const proxy = createServer((client) => {
  if (!online) return void client.destroy();
  const relay = connect(server.port, '127.0.0.1');
  for (const [from, to] of [
    [client, relay],
    [relay, client],
  ]) {
    pipes.add(from);
    from.on('error', () => to.destroy());
    from.on('close', () => {
      pipes.delete(from);
      to.destroy();
    });
    from.pipe(to);
  }
});
function outage(on: boolean) {
  online = !on;
  if (on) for (const pipe of pipes) pipe.destroy();
}
async function disconnect(page: Page) {
  await page.evaluate(() => {
    const w = window;
    const socket = w.seat;
    // The browser learns of the loss first. The relay receives no close
    // frame, no further inputs and no pings until it cleans up the seat.
    socket.close = () => {};
    socket.onmessage = null;
    socket.dispatchEvent(new CloseEvent('close', { code: 1006 }));
  });
  await page.waitForFunction(() => !__rr.sess && __rr.ui.screen === 'title');
}
try {
  const host = await player('Host');
  await host.fill('#pass', 'yard');
  await host.click('[data-a=host]');
  await host.waitForFunction(() => __rr.sess?.code);
  const code = await host.evaluate<string>('__rr.sess.code');
  const room = server.rooms.get(code)!;
  const name = `O'Neil & "Co"`;
  const guest = await player(name);
  await enter(guest, code, 'yard');
  await host.waitForFunction(() => __rr.s.players[1].on);
  await guest.waitForFunction(() => __rr.sess?.slots.length === 1);
  await host.keyboard.press('Escape');
  await host.click('[data-v=lobby]');
  const row = host.locator('#crew-status [data-a=remove-peer][data-v="1"]');
  await row.focus();
  assert.ok((await host.innerText('#crew-status')).includes(name));
  assert.ok(
    await host.evaluate(`(()=>{
    const button=document.activeElement;
    for(let i=1;i<=10;i++) __rr.ui.animate(i*18);
    return button.isConnected && button===document.activeElement;
  })()`),
    'unchanged quoted names should preserve keyboard focus',
  );
  console.log('Quoted roster name preserved focus for 10 refreshes');
  // Hold both spare seats in the snapshot handshake. The disconnected
  // guest is the only one that can time out during the recovery window.
  const pending: Client[] = [];
  for (let i = 0; i < 2; i++) {
    const ws = new Client('ws://' + url);
    pending.push(ws);
    await once(ws, 'open');
    ws.send(
      JSON.stringify({
        t: 'join',
        v: PROTOCOL,
        code,
        pass: 'yard',
        name: 'Waiting' + i,
        hero: 'ton',
        hat: 0,
      }),
    );
    const [joined] = await once(ws, 'message');
    assert.equal(JSON.parse(String(joined)).slot, i + 2);
  }
  await host.getByText(/Waiting1/).waitFor();
  const old = room.peers[1];
  await disconnect(guest);
  await guest.waitForFunction(() => window.attempts >= 2);
  assert.equal(room.peers[1] === old, true);
  await guest.waitForFunction(
    () => __rr.sess?.live && __rr.sess.slot === 1 && __rr.sess.slots.length === 1,
    undefined,
    { timeout: 16500 },
  );
  assert.ok(room.peers[1] !== old && room.peers[1]?.playing);
  assert.equal(room.host, 0);
  assert.ok((await guest.evaluate<number>('window.attempts')) >= 3);
  for (const ws of pending) ws.close();
  console.log('Guest rejoined a full room after the relay released the old seat');
  // Leaving the title, even briefly, must cancel automatic recovery.
  const attempts = await guest.evaluate<number>('window.attempts');
  await disconnect(guest);
  await guest.evaluate(`__rr.ui.open('opts');__rr.ui.back()`);
  await guest.waitForTimeout(1200);
  assert.equal(await guest.evaluate<number>('window.attempts'), attempts);
  console.log('Opening another menu cancelled the next reconnect');
  await Promise.all([host.close(), guest.close()]);

  // The network is gone for longer than the first attempt takes to fail.
  proxy.listen(0, '127.0.0.1');
  await once(proxy, 'listening');
  const outer = '127.0.0.1:' + (proxy.address() as AddressInfo).port;
  const first = await openRoom('Host');
  const away = await player('Away', outer);
  await enter(away, first.code);
  outage(true);
  await away.waitForFunction(() => !__rr.sess);
  await away.waitForTimeout(3500);
  assert.equal(await away.evaluate(() => __rr.ui.screen), 'title');
  outage(false);
  await seated(away);
  assert.equal(await away.evaluate('__rr.sess.code'), first.code);
  console.log('Guest rejoined after an outage of 3.5 seconds');
  outage(true);
  await away.waitForFunction(() => !__rr.sess);
  await away.getByText('Still trying to rejoin').waitFor();
  await away.evaluate(`__rr.ui.open('opts');__rr.ui.back()`);
  outage(false);
  await away.waitForTimeout(2600);
  assert.ok(await away.evaluate(() => !__rr.sess));
  console.log('Opening another menu cancelled recovery during an outage');
  await Promise.all([first.page.close(), away.close()]);

  // Every guest drops at once. The relay releases one stale seat per sweep.
  const full = await openRoom('Host');
  const crew = await Promise.all(['Ann', 'Ben', 'Cy'].map((n) => player(n)));
  for (const page of crew) await enter(page, full.code);
  await Promise.all(crew.map(disconnect));
  await Promise.all(crew.map((page) => seated(page, 22000)));
  assert.equal(server.rooms.get(full.code)!.peers.filter((p) => p?.playing).length, 4);
  assert.deepEqual(errors, []);
  console.log('Three guests rejoined a full room after dropping together');
} finally {
  await browser.close();
  outage(true);
  proxy.close();
  await server.close();
}
