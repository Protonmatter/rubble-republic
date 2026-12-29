import { chromium, type Page } from 'playwright-core';
import { existsSync, readdirSync, mkdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
mkdirSync('.shots', { recursive: true });
let url = process.argv[2], srv: ReturnType<typeof spawn> | null = null;
if (!url) { srv = spawn(process.execPath, ['dist/server/server.mjs', '--port=7812'], { stdio: 'ignore' }); url = 'http://127.0.0.1:7812/'; for (let i = 0; i < 50; i++) { try { if ((await fetch(url + 'healthz')).ok) break; } catch { await new Promise((r) => setTimeout(r, 100)); } } }
const root = '/opt/pw-browsers', exe = process.env.CHROME ?? (existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : root + '/' + readdirSync(root)[0]);
const b = await chromium.launch({ executablePath: exe, args: ['--no-sandbox', '--mute-audio'] });
import assert from 'node:assert/strict';
const errors:string[]=[];
const open=async(cleared:number[]=[])=>{
  const p=await b.newPage({viewport:{width:960,height:540}});
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto(url);
  await p.waitForSelector('#boot',{state:'detached'});
  if(cleared.length){
    await p.evaluate(ids=>localStorage.setItem('rubble-republic.save',JSON.stringify({v:1,cleared:ids})),cleared);
    await p.reload();await p.waitForSelector('#boot',{state:'detached'});
  }
  return p;
};
const click=(p:Page,a:string,v='')=>p.click('[data-a="'+a+'"]'+(v?'[data-v="'+v+'"]':''));
const shot=(p:Page,k:string)=>p.screenshot({path:'.shots/'+k+'.png'});
const until=async (p:Page,fn:string)=>{
  const end=Date.now()+20000;
  while(!(await p.evaluate(fn))) {
    assert.ok(Date.now()<end,'Timed out waiting for '+fn);
    await p.waitForTimeout(80);
  }
};
try{
  const p=await open([1]);
  await shot(p,'title');
  await click(p,'go','same');await shot(p,'same');await click(p,'pair');
  await until(p,'__rr.s.players[1].on && __rr.s.tick>165');
  await p.evaluate('__rr.s.players[1].x=1750');
  await until(p,'__rr.R.views.length===2');await shot(p,'split');
  await p.keyboard.press('Escape');await click(p,'go','kits');await shot(p,'kits');await click(p,'back');await click(p,'hub');
  await until(p,'__rr.R.views.length===0');
  await p.keyboard.press('F2');await until(p,'!__rr.s.players[1].on');
  await p.keyboard.press('F2');await until(p,'__rr.s.players[1].on');
  await p.evaluate(`for(let i=2;i<4;i++){__rr.sess.join('mags',0);__rr.s.players[i].x=1450+i*70}`);
  await until(p,'__rr.R.views.length===4');await shot(p,'four');
  await p.close();console.log('Local pair, F2, split, regroup and four seat display passed');
  for(const cleared of [[1,7],[]]){
    const h=await open(cleared),g=await open();
    if(cleared.length){await click(h,'continue');await h.evaluate('__rr.go(1)');}
    else{await click(h,'go','new');await click(h,'new');}
    await until(h,"__rr.s.phase==='cut' && __rr.s.cutT>6");await h.keyboard.press('Tab');
    await until(h,"__rr.s.phase==='play'");
    await h.evaluate(`{const s=__rr.s; const sp=s.props.find(p=>p.k==='spire');Object.assign(s.players[0], {x:sp.x,y:sp.y,inv:1500})}`);
    await until(h,'__rr.s.goalDone');
    await h.keyboard.press('Escape');await click(h,'go','friends');await h.fill('#name','Host');await click(h,'host');
    await until(h,'__rr.sess?.code');
    const code=await h.evaluate<string>('__rr.sess.code');
    await click(g,'go','friends');await g.fill('#name','Newcomer');await g.fill('#code',code);await g.click('form [data-a=join]');
    await until(g,'__rr.sess?.live && __rr.s.players[1].on');
    await Promise.all([h.keyboard.down('d'),g.keyboard.down('d')]);
    await until(g,"__rr.s.phase==='won' && __rr.s.pt>115");
    await shot(g,cleared.length?'replay-guest':'first-guest');
    await g.reload();await g.waitForSelector('#boot',{state:'detached'});
    assert.match(await g.locator('#ui .hot').innerText(),/Continue/i);
    const save=await g.evaluate(()=>JSON.parse(localStorage.getItem('rubble-republic.save')!));
    assert.deepEqual(save.cleared,[1]);assert.equal(Object.values(save.book.mastery)[0],1);
    console.log('Guest retained only mission 1 after reload. Prior host clears',cleared);
    await g.close();await h.close();
  }
  assert.deepEqual(errors,[]);
} finally { await b.close();srv?.kill(); }
