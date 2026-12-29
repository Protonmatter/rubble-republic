// Browser smoke test and screenshots. Usage: node tools/shots.ts BASE_URL script...  Scripts: title menus m<ID>[@seconds] cut:<id> touch perf
import { chromium, type Page } from 'playwright-core';
import { existsSync, readdirSync } from 'node:fs';
const [url, ...jobs] = process.argv.slice(2);
const root = '/opt/pw-browsers', exe = process.env.CHROME ?? (existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : root + '/' + readdirSync(root)[0]);
const b = await chromium.launch({ executablePath: exe, args: ['--autoplay-policy=no-user-gesture-required', '--no-sandbox'] });
let bad = 0;
const fresh = async (o = {}): Promise<Page> => { const p = await (await b.newContext({ viewport: { width: 1280, height: 720 }, ...o })).newPage(); p.on('pageerror', (e) => { bad++; console.log('PAGE ERROR', e.message, e.stack?.split('\n')[1]); }); p.on('console', (m) => { if (m.type() === 'error' && !/favicon/.test(m.text())) { bad++; console.log('CONSOLE', m.text()); } }); await p.goto(url); await p.waitForSelector('#boot', { state: 'detached', timeout: 20000 }); return p; };
const G = (p: Page, f: string) => p.evaluate(f);
for (const j of jobs) {
  const n = j.replace(/[^\w@-]/g, '_'), mob = j.startsWith('touch'), p = await fresh(mob ? { viewport: j.includes('tall') ? { width: 390, height: 844 } : { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : {});
  if (j === 'title') { await p.waitForTimeout(2500); }
  else if (j.startsWith('menu:')) { await G(p, `__rr.ui.open('${j.slice(5)}')`); await p.waitForTimeout(400); }
  else if (j.startsWith('cut:')) { await G(p, `localStorage.setItem('rubble-republic.save', JSON.stringify({v:1,cleared:Array.from({length:32},(_,i)=>i+1)}))`); await p.reload(); await p.waitForSelector('#boot', { state: 'detached' }); await G(p, `__rr.startLocal(false); const s=__rr.s; s.phase='cut'; s.cutId='${j.slice(4).split('+')[0]}'; s.cutLine=${Number(j.split('+')[1] ?? 0)}; s.cutT=0; s.cutThen=0;`); await p.waitForTimeout(2600); }
  else if (mob) { await p.touchscreen.tap(200, 100); await G(p, `__rr.startLocal(true); __rr.go(1)`); await p.waitForTimeout(300); await G(p, `__rr.s.phase==='cut' && (__rr.s.cutLine=99)`); await p.waitForTimeout(2500); }
  else if (j.startsWith('m')) {
    const [m, t = '3'] = j.slice(1).split('@'); await G(p, `localStorage.setItem('rubble-republic.save', JSON.stringify({v:1,cleared:Array.from({length:32},(_,i)=>i+1),opt:{sfx:0,music:0,shake:1,fps:true,low:false}}))`); await p.reload(); await p.waitForSelector('#boot', { state: 'detached' });
    await G(p, `__rr.startLocal(false)`); if (m !== '0') { await G(p, `(async()=>{ const s=__rr.sess; s.leave(0); s.join('${['mags', 'ton', 'sparks', 'fuse', 'vega', 'hook', 'whisper', 'doc', 'jill', 'pigeon', 'unit', 'intern'][Number(m) % 12]}',${Number(m) % 7},true); s.join('hook',0,true); __rr.go(${m}); s.rb.s.rules={diff:1,lock:true,lives:50}; if(s.rb.s.phase==='cut') s.rb.s.cutLine=99; })()`); }
    await p.waitForTimeout(Number(t) * 1000);
  }
  await p.screenshot({ path: `.shots/${n}.png` });
  if (!j.startsWith('menu')) console.log(j, await G(p, `(()=>{const c=[...__rr.costs].sort((a,b)=>a-b),s=__rr.s;return JSON.stringify({phase:s?.phase,m:s?.mission,tick:s?.tick,frame_ms:{median:c[c.length>>1]?.toFixed(2),p99:c[Math.floor(c.length*.99)]?.toFixed(2),max:c[c.length-1]?.toFixed(2)}})})()`));
  await p.context().close();
}
await b.close(); console.log(bad ? `${bad} errors` : 'no page errors'); process.exit(bad ? 1 : 0);
