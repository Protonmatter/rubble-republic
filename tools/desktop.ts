// Smoke test for a packaged desktop build: starts two copies, hosts a lobby in one, joins from the other. Usage: xvfb-run -a node tools/desktop.ts path/to/executable
import { _electron, type Page } from 'playwright-core';
import { mkdtempSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const exe = process.argv[2]; let bad = 0; mkdirSync('.shots', { recursive: true }); const ok = (c: unknown, m: string) => { console.log(c ? 'ok  ' : 'FAIL', m); if (!c) bad++; };
const start = async () => { const app = await _electron.launch({ executablePath: exe, args: ['--multi', ...(process.getuid?.() === 0 || process.env.CI ? ['--no-sandbox'] : []), `--user-data-dir=${mkdtempSync(join(tmpdir(), 'rr-'))}`] }), p = await app.firstWindow(); p.on('pageerror', (e) => ok(false, 'page error: ' + e.message)); await p.waitForSelector('#boot', { state: 'detached', timeout: 30000 }); return { app, p }; };
const G = <T>(p: Page, f: string) => p.evaluate(f) as Promise<T>, on = (p: Page) => G<number>(p, `__rr.sess ? __rr.s.players.filter((q)=>q.on).length : 0`);
const until = async (f: () => Promise<boolean>, ms = 10000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f()) return true; await new Promise((r) => setTimeout(r, 100)); } return false; };
const a = await start(); ok(true, 'starts, title: ' + (await a.p.title())); await a.p.waitForTimeout(3000); await a.p.screenshot({ path: '.shots/desktop.png' });
await a.p.click('[data-a=go][data-v=friends]'); ok((await a.p.locator('[data-a=host]').textContent()) === 'Host on this computer', 'offers hosting on this computer'); await a.p.click('[data-a=host]'); ok(await until(async () => (await on(a.p)) === 1), 'hosts a lobby in the app');
const code = await G<string>(a.p, '__rr.sess.code'), b = await start(); await b.p.click('[data-a=go][data-v=friends]'); await b.p.fill('#server', '127.0.0.1:7777'); await b.p.fill('#code', code); await b.p.click('form [data-a=join]'); ok(await until(async () => (await on(b.p)) === 2), 'second copy joins ' + code);
await G(a.p, '__rr.go(1)'); ok(await until(async () => G<boolean>(b.p, `__rr.s.phase==='cut'||__rr.s.mission===1`)), 'both enter mission 1');
const t = await G<number>(a.p, '__rr.s.tick'); await a.p.waitForTimeout(3000); const r = ((await G<number>(a.p, '__rr.s.tick')) - t) / 3; ok(r > 50, `simulation rate ${r.toFixed(1)} per second`);
await a.app.close(); await b.app.close(); console.log(bad ? `${bad} failed` : 'desktop build works'); process.exit(bad ? 1 : 0);
