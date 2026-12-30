// Online play through the real menus: 3 browsers host, join from the list, join by code, play, chat, lose the host. Usage: node tools/online.ts [url]
import { chromium, type Page } from 'playwright-core';
import { existsSync, readdirSync, mkdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
mkdirSync('.shots', { recursive: true });
let url = process.argv[2], srv: ReturnType<typeof spawn> | null = null;
if (!url) { srv = spawn(process.execPath, ['dist/server/server.mjs', '--port=7802'], { stdio: 'ignore' }); url = 'http://127.0.0.1:7802/'; for (let i = 0; i < 50; i++) { try { if ((await fetch(url + 'healthz')).ok) break; } catch { await new Promise((r) => setTimeout(r, 100)); } } }
const root = '/opt/pw-browsers', exe = process.env.CHROME ?? (existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : root + '/' + readdirSync(root)[0]);
const b = await chromium.launch({ executablePath: exe, args: ['--no-sandbox', '--mute-audio'] }); let bad = 0;
const ok = (c: unknown, m: string) => { console.log(c ? 'ok  ' : 'FAIL', m); if (!c) bad++; };
const open = async (): Promise<Page> => {
  const p = await (await b.newContext({ viewport: { width: 960, height: 540 } })).newPage(); p.on('pageerror', (e) => ok(false, 'page error: ' + e.message));
  await p.addInitScript(() => { const w = window as unknown as { hs: Record<string, number>; rs: number }; w.hs = {}; w.rs = 0; const S = WebSocket.prototype.send; WebSocket.prototype.send = function (d) { if (typeof d === 'string' && d.startsWith('{"t":"hash"')) { const m = JSON.parse(d); w.hs[m.tick] = m.h; } return S.call(this, d as string); }; const W = window.WebSocket; window.WebSocket = class extends W { constructor(u: string) { super(u); this.addEventListener('message', (e) => { if (typeof e.data === 'string' && e.data.startsWith('{"t":"snap"') && JSON.parse(e.data).resync) w.rs++; }); } } as typeof WebSocket; });
  await p.goto(url!); await p.waitForSelector('#boot', { state: 'detached', timeout: 20000 }); return p;
};
const G = <T>(p: Page, f: string) => p.evaluate(f) as Promise<T>;
const friends = async (p: Page, name: string) => { await p.click('[data-a=go][data-v=friends]'); await p.fill('#name', name); };
const on = (p: Page) => G<number>(p, `__rr.sess ? __rr.s.players.filter((q)=>q.on).length : 0`);
const until = async (f: () => Promise<boolean>, ms = 8000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f()) return true; await new Promise((r) => setTimeout(r, 100)); } return false; };
const [A, B, C] = [await open(), await open(), await open()];
await friends(A, 'Ana'); await A.fill('#room', 'Test pit'); await A.fill('#pass', 'brick'); await A.click('[data-a=host]'); ok(await until(async () => (await on(A)) === 1), 'host opens a room from the menu');
const code = await G<string>(A, '__rr.sess.code'); ok(/^[A-Z0-9]{5}$/.test(code), 'room code ' + code);
await friends(B, 'Ben'); await B.click('[data-a=rooms]'); ok(await until(async () => (await B.locator('.room', { hasText: 'Test pit' }).count()) === 1), 'room shows in the list');
await B.fill('#code', code); await B.fill('#jpass', 'wrong'); await B.click('form [data-a=join]'); await B.waitForTimeout(800); ok((await on(B)) === 0 || !(await G<boolean>(B, '!!__rr.sess?.live')), 'wrong password is refused: ' + (await B.locator('.msg').first().textContent()));
if (!(await B.locator('#jpass').count())) await friends(B, 'Ben'); await B.fill('#code', code); await B.fill('#jpass', 'brick'); await B.click('form [data-a=join]'); ok(await until(async () => (await on(B)) === 2), 'second player joins by code');
// A spectator receives the same room without adding a third active player.
const viewer=await open();
await friends(viewer,'Observer');await viewer.fill('#code',code);await viewer.fill('#jpass','brick');
await viewer.click('[data-a=watch]');
ok(await until(async()=>G<boolean>(viewer,'!!__rr.sess?.watching && __rr.sess.live')),'spectator connects');
ok((await on(A))===2,'spectator does not occupy a crew seat');
for(const p of [B,A]){
  await p.keyboard.press('Escape');
  await p.click('[data-v=lobby]');
  await p.selectOption('#vote-kit',p===B?'sparks':'mags');
  await p.click('[data-a=ballot][data-v=yes]');
}
ok(await until(async()=>G<boolean>(A,'__rr.sess.lobby.filter(x=>x?.ready).length===2')),'both seats submitted a vote');
await A.click('[data-a=dispatch]');
 ok(await until(async () => (await G<number>(B, '(__rr.s.phase=="cut"?__rr.s.cutThen:__rr.s.mission)')) === 1), 'host starts mission 1 for everyone');
for (const p of [A, B]) {
  await until(async()=>G<boolean>(p,'!__rr.ui.screen&&(__rr.s.cutT>3||__rr.s.phase==="play")'));
  await p.keyboard.press('Tab');
}
await until(async () => (await G<string>(A, '__rr.s.phase')) === 'play', 15000);
ok(await until(async()=>G<boolean>(viewer,'__rr.s.mission===1 && __rr.s.players[1].start==="sparks"')),'observer saw the voted hero and mission');
await viewer.context().close();
const keys = ['ArrowRight', 'ArrowLeft', 'KeyZ', 'KeyX', 'KeyC', 'KeyV', 'Space', 'KeyD', 'KeyA', 'KeyF', 'KeyG', 'KeyH', 'ArrowUp'];
const mash = async (ps: Page[], ms: number) => { const t = Date.now(); let r = 7; while (Date.now() - t < ms) { await Promise.all(ps.map(async (p) => { r = (r * 1103515245 + 12345) & 0x7fffffff; const k = keys[(r >> 8) % keys.length]; await p.keyboard.down(k); await p.waitForTimeout(60 + (r >> 4) % 200); await p.keyboard.up(k); })); } };
await mash([A, B], 8000);
await friends(C, 'Cy'); await C.fill('#code', code); await C.fill('#jpass', 'brick'); await C.click('form [data-a=join]'); ok(await until(async () => (await on(C)) === 3), 'third player joins in the middle of the mission');
await mash([A, B, C], 10000); await C.keyboard.press('Enter'); await C.keyboard.type('hello rubble'); await C.keyboard.press('Enter'); await A.waitForTimeout(500); await A.screenshot({ path: '.shots/online-a.png' }); await C.screenshot({ path: '.shots/online-c.png' });
await A.context().close(); ok(await until(async () => (await on(B)) === 2 && (await on(C)) === 2), 'host leaves, game goes on'); ok(await until(async () => G<boolean>(B, '__rr.sess.host===__rr.sess.slot')), 'second player is the new host');
await mash([B, C], 6000); const t0 = await G<number>(B, '__rr.s.tick'); await B.waitForTimeout(2000); const rate = ((await G<number>(B, '__rr.s.tick')) - t0) / 2; ok(rate > 55 && rate < 65, `simulation rate ${rate.toFixed(1)} per second`);
await G(B, `__rr.go(0)`); ok(await until(async () => (await G<number>(C, '__rr.s.mission')) === 0), 'new host can send everyone home');
const [hb, hc] = [await G<Record<string, number>>(B, 'hs'), await G<Record<string, number>>(C, 'hs')], both = Object.keys(hb).filter((t) => t in hc), diff = both.filter((t) => hb[t] !== hc[t]); ok(both.length > 5 && !diff.length, `${both.length} shared state hashes, ${diff.length} different`); ok((await G<number>(B, 'rs')) + (await G<number>(C, 'rs')) === 0, 'no resync was needed');
await b.close(); srv?.kill(); console.log(bad ? `${bad} failed` : 'online play works'); process.exit(bad ? 1 : 0);
