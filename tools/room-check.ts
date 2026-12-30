// Exercise the production client and relay. Leave a dropped seat on the relay
// until its normal idle sweep, as happens when a connection goes half-open.
import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import { once } from 'node:events';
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
async function player(name: string) {
  const p = await browser.newPage({ viewport: { width: 960, height: 540 } });
  p.on('pageerror', (err) => errors.push(err.message));
  await p.goto('http://' + url);
  await p.click('[data-v=friends]');
  await p.fill('#name', name);
  return p;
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
  await guest.evaluate(() => {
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
  await guest.fill('#code', code);
  await guest.fill('#jpass', 'yard');
  await guest.click('form [data-a=join]');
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
  assert.deepEqual(errors, []);
  console.log('Opening another menu cancelled the next reconnect');
} finally {
  await browser.close();
  await server.close();
}
