import {nextSite,SITE_COUNT} from '../content/sites.ts';
import {targetLabel} from '../content/targets.ts';
import {drill} from '../content/drills.ts';
import { standings } from '../sim/party.ts';
// Heads-up display and cutscene stage, on their own 640 by 360 canvas.
import { headline,sceneMotion,siteTitle } from './presentation.ts';
import { setPiece } from '../content/campaign.ts';
import { encounters } from './field-guide.ts';
import { printArt, bg, spr, sprTint, text, wrap, size } from './assets.ts';
import { SLOT_COLOR } from './theme.ts';
import { hazardPhase, type State } from '../sim/state.ts';
import type { Fx } from './fx.ts';
import { ENEMIES } from '../content/enemies.ts';
import { HERO, MELEE } from '../content/heroes.ts';
import { POWERS, WEAPONS } from '../content/weapons.ts';
import type { Prompts } from './input.ts';
import { medal, presentedState } from './progress.ts';
import { contractStatus,progressLabel } from '../content/contracts.ts';
import {intermediate,eveningKey} from '../content/series.ts';
import { bonus } from '../content/operations.ts';
import { FINAL_CLIMB, META, unlockedTo, MISSIONS, REGIONS, REWARD_TEXT } from '../content/campaign.ts';
import { SCENES, SPEAKERS } from '../content/story.ts';
import { maxSpec } from '../sim/combat.ts';
type C2 = CanvasRenderingContext2D;
const GOAL: Record<string, (s: State) => string> = {
  span:()=> 'Cut the span or winch the weight',demolition:(s)=>'Workers and booth '+s.done+'/3', plant: () => 'Plant the charge on the spire', targets: (s)=>targetLabel(s)+" "+s.done+"/"+s.need, hunt: (s) => `Evict the landlords ${s.done}/${s.need}`, rescue: (s) => `Free the workers ${s.done}/${s.need}`, survive: (s) => `Hold out ${Math.max(0, s.need - s.done)}s`,
  boss: (s) => (s.bossOn ? 'Take it apart' : 'Find the boss'), escape: () => 'Run for the dropship', keys: (s) => `Find keycards ${s.done}/${s.need}`, escort: () => 'Escort the cart', nests: (s) => `Burn the nests ${s.done}/${s.need}`, none: () => '',
};
export interface HudInfo { views:number[];vw:number;keys:Prompts;slots: number[]; names: string[]; ping: number; stalled: boolean; chat: { s: string; t: number }[]; touch: boolean; fps: number; showFps: boolean; online: boolean; code: string }
export class Hud {
  c: C2; private intro = 0; private last = -1;
  private kits = new Map<number,{until:number;at:number;id:string;key:string;mel:string}>();
  private confirmed?:State;
  confirm(s:State):void { this.confirmed=s; }
  allowFlash=true;
  uniforms:string[]=[];
  skipIntro(){this.intro=0;}
  reset():void { this.confirmed=undefined; this.kits.clear(); this.last=-1; }
  showKit(slot:number,id:string,keys:Prompts,tick:number):void {
    this.kits.set(slot,{until:tick+150,at:tick,id,key:keys.spec,mel:keys.melee});
  }
  constructor(cv: HTMLCanvasElement) { this.c = cv.getContext('2d')!; this.c.imageSmoothingEnabled = false; }
  /** Name, pose and moves of a hero as they take over. Slides in from the player's side. */
  private card(s:State,slot:number,kit:{until:number;at:number;id:string;key:string;mel:string},row:number):void {
    const c=this.c, H=HERO[kit.id], t=Math.max(0,s.tick-kit.at), k=Math.min(1,t/9,(kit.until-s.tick)/9), right=slot%2===1, w=218, col=SLOT_COLOR[slot];
    const y=row<0?274:row<2?232:286, x=Math.round(right?640-(w+8)*k+(1-k)*8:-w+(w+8)*k);
    c.fillStyle='rgba(23,17,31,.88)';c.beginPath();c.moveTo(x+8,y);c.lineTo(x+w,y);c.lineTo(x+w-8,y+48);c.lineTo(x,y+48);c.fill();
    c.fillStyle=col;c.beginPath();c.moveTo(x+8,y);c.lineTo(x+56,y);c.lineTo(x+48,y+48);c.lineTo(x,y+48);c.fill();
    c.save();c.translate(right?x+60:x-4,y-14);c.scale(right?-2:2,2);spr(c,`${this.uniforms.includes(kit.id)?'night':'h'}/${kit.id}/${t<26?14:t<44?12:13}`,0,0);c.restore();
    text(c,H.name.toUpperCase(),x+62,y+5,'#ffd23f',H.name.length>12?1:2,0);
    text(c,`${kit.key}  ${H.specName}`,x+62,y+24,'#fff3e0');text(c,`${kit.mel}  ${MELEE[kit.id].name}`,x+62,y+35,'#ffb13d');
  }
  objective(s:State):string {
    if(s.job?.party&&!s.goalDone)return standings(s)+(s.job.party==='derby'||s.job.party==='king'?'  /  '+Math.max(0,60-Math.floor(s.timer/60))+'s':'');
    if(!s.mission) return 'Home Turf / Pick a hero and a door';
    if(s.phase==='won') return 'Mission clear';
    return s.goalDone?(s.mission===48?'Board the worker train':'Board the dropship'):(GOAL[s.goal]??GOAL.none)(s);
  }
  draw(s: State, fx: Fx, h: HudInfo, f: number): void {
    const c = this.c; c.clearRect(0, 0, 640, 360);
    if (s.phase === 'cut') { this.scene(s, f, h.keys,fx.shakeScale); return; }
    if (s.mission !== this.last) { this.last = s.mission; this.intro = s.mission ? 170 : 160; } if(s.bossOn)this.intro=0; if (this.intro > 0) this.intro--;
    this.panels(s, h, f);
    if (s.mission > 0 && s.phase !== 'won') { const t = this.objective(s); const w = t.length * 6 + 16; c.fillStyle = 'rgba(23,17,31,0.78)'; c.fillRect(320 - w / 2, 6, w, 15); c.fillStyle = s.goalDone ? '#7dff8a' : '#ff9d2e'; c.fillRect(320 - w / 2, 21, w, 2); text(c, t, 320, 10, '#fff3e0', 1, 0.5, ''); if(!h.views.length) this.arrow(s,h,f);
      else h.views.forEach((slot,i)=>{
        c.save(); c.translate(320*(i%2),h.views.length>2?180*(i>>1):90);c.scale(.5,.5);
        this.arrow(s,{...h,slots:[slot]},f);c.restore();
      });
      if(!s.outT&&!s.bossOn&&this.intro<=0) text(c,contractStatus(s)+'  '+bonus(s.job,s.mission)+progressLabel(s),320,28,contractStatus(s)==='DONE'?'#7dff8a':'#ffe9c0',1,.5);
      const train=s.props.find(o=>o.k==='train'&&hazardPhase(s, o)>=o.n-70);
      if(train) text(c,train.vx>0?'TRAIN  >>>':'<<<  TRAIN',320,56,'#ff7568',2,.5);
      let row=0;
      for(const [slot,kit] of this.kits) if(kit.until>s.tick && h.slots.includes(slot) && s.players[slot].alive) {
        this.card(s,slot,kit,h.slots.length>2?row++:-1);
      } }
    if(!s.mission && s.phase==='hub' && !s.vote) {
      const m=META[unlockedTo(s.cleared)];
      const next=s.cleared.length===SITE_COUNT?'Campaign complete':`Next / ${m.id}. ${m.name}`;
      text(c,next,320,9,'#ffd23f',1,.5);
      text(c,s.cleared.length===SITE_COUNT?'Mission board in pause menu':REWARD_TEXT(m.reward,i=>HERO[i].name,i=>WEAPONS[i].name,i=>POWERS[i].name),320,23,'#fff3e0',1,.5);
    }
    if (s.outT > 0 && s.phase === 'play') text(c, `Leaving in ${Math.ceil((420 - s.outT) / 60)}`, 320, 28, '#7dff8a', 1, 0.5);
    if (s.voteT > 0 && s.vote) text(c, `${(s.vote < 0 ? drill(-1 - s.vote) : META[s.vote]).name.toUpperCase()} IN ${Math.max(1, Math.ceil(((s.players.filter((p) => p.on).length > 1 ? 180 : 36) - s.voteT) / 60))}`, 320, 60, '#ffd23f', 2, 0.5);
    // Boss bars.
    let by = 336; if (s.bossOn) for (const e of s.ents) { const d = ENEMIES[e.k]; if (!d.boss) continue; printArt(c,e.k,152,by-14,22); const w = 280, v = Math.max(0, e.hp / e.max); c.fillStyle = '#17111f'; c.fillRect(320 - w / 2 - 2, by - 2, w + 4, 10); c.fillStyle = '#5a1f3a'; c.fillRect(320 - w / 2, by, w, 6); c.fillStyle = e.hurt > 2 ? '#ffffff' : '#e5383b'; c.fillRect(320 - w / 2, by, Math.round(w * v), 6); c.fillStyle = 'rgba(255,240,220,0.35)'; c.fillRect(320 - w / 2, by, Math.round(w * v), 1); for (let i = 1; i < d.attacks!.length; i++) { c.fillStyle = '#17111f'; c.fillRect(320 - w / 2 + Math.round((w * i) / d.attacks!.length), by, 1, 6); } text(c, d.name, 320, by - 12, '#fff3e0', 1, 0.5); by -= 26; }
    if (fx.bannerT > 0) { const t = fx.bannerT, a = Math.min(1, t / 20, (150 - t) / 8 + 0.1), y = 58; c.globalAlpha = a; c.fillStyle = 'rgba(23,17,31,0.72)'; c.fillRect(0, y - 14, 640, fx.sub ? 58 : 44); this.hazard(y - 18, f); this.hazard(y + (fx.sub ? 44 : 30), f); text(c, fx.banner, 320, y, '#ffd23f', fx.banner.length > 24 ? 2 : 3, 0.5); if (fx.sub) text(c, fx.sub, 320, y + 28, '#fff3e0', 1, 0.5); c.globalAlpha = 1; }
    else if (this.intro > 0 && s.phase !== 'won') { const a = Math.min(1, this.intro / 24, (170 - this.intro) / 10 + 0.1); c.save(); c.translate(0, -58); c.globalAlpha = a; c.fillStyle = 'rgba(23,17,31,0.85)'; c.fillRect(0, 92, 640, 91);
        const progress=Math.min(1,(170-this.intro)/55);
        c.fillStyle='#71495c';c.fillRect(72,172,496,2);
        c.fillStyle='#ffc354';c.fillRect(72,172,Math.floor(496*progress),2);
        text(c,s.job?'Crew dispatch / '+s.job.name:s.mission?'ON SITE  '+setPiece(s.mission):'PAUSE / Mission board and crew kits',320,159,'#7aedd4',1,.5);
        text(c,h.keys.skip==='SKIP'?'SKIP':h.keys.skip+' SKIP',577,99,'#ffd23f',1,.5); this.hazard(88, f); this.hazard(183, f); const m = META[s.mission]; text(c, s.job? (s.job.mode==='rush'?s.job.name.toUpperCase():s.job.mode==='dock'||s.job.mode==='dig'?'DOCKLANDS':'SPECIAL JOB') : siteTitle(s.mission), 320, 100, '#ffb13d', 1, 0.5); text(c, s.job&&s.job.mode!=='rush'?s.job.name.toUpperCase():m ? m.name.toUpperCase() : 'THE RUBBLE REPUBLIC', 320, 114, '#fff3e0', 3, 0.5); text(c, s.job?.brief??(m ? m.brief : 'Pick a hero and a door. '+h.keys.up+' to use.'), 320, 146, '#ffe9c0', 1, 0.5); c.globalAlpha = 1; c.restore(); }
    if(s.phase==='lost'&&this.confirmed?.phase==='lost'&&s.mission===this.confirmed.mission){
      const hint=s.mission===11?'Use the launcher by the flag and dodge the volley':
        s.mission===26?'Take the flame crate and move above the acid':
        s.mission===19?'Wait on a striped landing for the next car':
        s.mission===32&&s.goalDone?'Climb the marked ladder on the final turn':
        s.mission===2?'One foot per billboard. Both feet for the bonus.':
        s.goalDone?'Follow the arrow to board the ship':'Free a worker to recover a reserve';
      c.fillStyle='rgba(23,17,31,.9)';c.fillRect(128,106,384,20);
      text(c,hint,320,112,'#ffe14a',1,.5);
    }
    if (s.phase === 'won') {
      const result=presentedState(s,this.confirmed);
      if(result)this.tally(result,h);
      else text(c,'CONFIRMING EXTRACTION',320,68,'#ffe14a',1,.5);
    }
    if (s.players.some((p) => h.slots.includes(p.slot) && !p.alive && p.lives <= 0 && p.deadT <= 0) && s.phase === 'play') text(c, 'Out of lives. A teammate can free a captive to bring you back.', 320, 300, '#ffb13d', 1, 0.5);
    h.chat.slice(-4).forEach((q, i) => text(c, q.s, 8, 296 + i * 10, '#ffe9c0'));
    if (h.stalled) text(c, 'WAITING FOR A PLAYER', 320, 48, (f >> 4) % 2 ? '#ff4060' : '#ffd23f', 1, 0.5);
    if (h.online) text(c, `${h.code}  ${Math.round(h.ping)}ms`, 632, 348, '#8c96ae', 1, 1); if (h.showFps) text(c, `${h.fps} FPS`, 632, 338, '#8c96ae', 1, 1);
  }
  private hazard(y: number, f: number): void { const c = this.c; c.fillStyle = '#ffb13d'; c.fillRect(0, y, 640, 4); c.fillStyle = '#17111f'; for (let x = -(f >> 1) % 16; x < 640; x += 16) for (let i = 0; i < 4; i++) c.fillRect(x + i, y + i, 8, 1); }
  private panels(s: State, h: HudInfo, f: number): void {
    const c = this.c; s.players.forEach((p, i) => {
      if (!p.on) return; const x = i % 2 ? 640 - 132 : 6, y = i < 2 ? 6 : h.views.length ? 186 : 50, col = SLOT_COLOR[i], H = HERO[p.hero], me = h.slots.includes(i);
      c.fillStyle = 'rgba(23,17,31,0.55)'; c.fillRect(x, y, 126, 38); c.fillStyle = col; c.fillRect(x, y, 3, 38);
      printArt(c,p.hero,x+6,y+(p.shotT>3?3:5),30); if (!p.alive && s.phase !== 'hub') { c.fillStyle = 'rgba(23,17,31,0.7)'; c.fillRect(x + 5, y + 2, 32, 34); text(c, 'X', x + 21, y + 12, '#e5383b', 2, 0.5); }
      text(c, (h.names[i] || H.name).slice(0, 14), x + 40, y + 4, me ? '#fff3e0' : '#c8b8d0');
      const stable=this.confirmed?.players[i];
      if(me&&!p.alive&&stable?.lastCause&&!stable.alive&&stable.joined===p.joined&&this.confirmed?.mission===s.mission){
        text(c,'DOWN / '+stable.lastCause.toUpperCase(),x+40,y+17,'#ff978d');
        text(c,p.lives?'RESPAWNING':'RESCUE NEEDED',x+40,y+28,'#fff3e0');return;
      }
      const n = Math.min(12, Math.max(maxSpec(p), p.spec)); for (let k = 0; k < n; k++) { c.fillStyle = k < p.spec ? '#ffd23f' : '#4a4058'; c.fillRect(x + 40 + k * 7, y + 15, 5, 7); if (k < p.spec) { c.fillStyle = '#fff3a0'; c.fillRect(x + 40 + k * 7, y + 15, 5, 1); } }
      if (s.mission > 0) { spr(c, 'i/life', x + 38, y + 22); text(c, `x${p.lives}`, x + 54, y + 27, '#fff3e0'); }
      let ix = x + 74; const chip = (icon: string, v: number) => { spr(c, icon, ix, y + 22); c.fillStyle = '#7dff8a'; c.fillRect(ix + 1, y + 36, Math.round(14 * Math.min(1, v)), 1); ix += 17; };
      if (p.gun && p.gun !== 'mech') { spr(c, `w/${p.gun}`, x + 72, y + 23); text(c, String(p.ammo), x + 122, y + 27, '#ffe14a', 1, 1); } else { if (p.shield) chip('i/shield', p.shieldT ? p.shieldT / 480 : 1); if (p.over > 0) chip('i/overtime', p.over / 480); if (p.jet > 0) chip('i/jetpack', p.jet / 420); if (p.mech > 0) chip('i/mech', p.mech / (H.pas==='rigging'?36:24)); }
    }); void f;
  }
  /** Points at the goal when it is off screen. */
  private arrow(s: State, h: HudInfo, f: number): void {
    const p = s.players.find((q) => h.slots.includes(q.slot) && q.alive && !q.out); if (!p) return;
    const finalTurn=s.mission===32 && s.goalDone && p.y>18*16+4 && p.y<=31*16;
    const o = finalTurn ? {x:FINAL_CLIMB*16+8,y:18*16} : s.goalDone || s.goal === 'escape' ? { x: s.ex, y: s.ey } : s.goal === 'nests' || s.goal === 'hunt' ? s.ents.filter((e) => e.k === 'nest' || (s.goal === 'hunt' && e.mark)).sort((a, b) => Math.abs(a.x - p.x) + Math.abs(a.y - p.y) - Math.abs(b.x - p.x) - Math.abs(b.y - p.y))[0] : s.goal === 'boss' ? s.ents.find((e) => ENEMIES[e.k].boss) : s.props.filter((q) => (s.goal==='demolition'&&(q.k==='booth'||q.s==='vip')) || (s.goal === 'plant' && q.k === 'spire' && !q.on) || (s.goal === 'targets' && q.k === 'target') || (s.goal === 'rescue' && q.s === 'vip') || (s.goal === 'keys' && q.k === 'key') || (s.goal === 'escort' && q.k === 'cart')).sort((a, b) => Math.abs(a.x - p.x) + Math.abs(a.y - p.y) - Math.abs(b.x - p.x) - Math.abs(b.y - p.y))[0];
    if (!o) return; const dx = o.x - p.x, dy = o.y - p.y; if (Math.abs(dx) < (h.views.length===2?130:h.vw*.44) && Math.abs(dy) < h.vw*.235) return; const a = Math.atan2(dy, dx), k = 1 + Math.sin(f * 0.12) * 0.03, x = 320 + Math.cos(a) * 292 * k, y = Math.max(70, Math.min(318, 190 + Math.sin(a) * 150 * k)), c = this.c;
    c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = '#17111f'; c.beginPath(); c.moveTo(13, 0); c.lineTo(-9, -11); c.lineTo(-5, 0); c.lineTo(-9, 11); c.fill(); c.fillStyle = '#ff9d2e'; c.beginPath(); c.moveTo(9, 0); c.lineTo(-6, -7); c.lineTo(-3, 0); c.lineTo(-6, 7); c.fill(); c.restore(); text(c, `${Math.round(Math.hypot(dx, dy) / 16)}m`, x - Math.cos(a) * 22, y - 4 - Math.sin(a) * 16, '#fff3e0', 1, 0.5);
  }
  private tally(s: State, h: HudInfo): void {
    const c = this.c, a = Math.min(1, s.pt / 24), m = META[s.mission]; c.fillStyle = `rgba(23,17,31,${0.82 * a})`; c.fillRect(120, 44, 400, 262); if (a < 1) return; this.hazard(44, 0); this.hazard(302, 0);
    c.fillStyle='#fff2ce';c.fillRect(120,48,400,68);
    text(c, 'R U B B L E   R E P U B L I C   D A I L Y',320,53,'#61263f',1,.5,'');
    c.fillStyle='#61263f';c.fillRect(130,64,380,1);
    text(c,headline(s.result!),320,69,'#21182d',2,.5,'');
    text(c,'ED. '+String(s.mission).padStart(2,'0'),132,54,'#61263f',1,0,''); text(c, (s.job?.name??m.name).toUpperCase(), 320, 90, '#61263f', 1, 0.5,''); const t = (s.time+s.runTicks) / 60; text(c, `TIME ${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`, 320, 104, '#21182d', 1, 0.5,'');text(c,'DAMAGE $'+(s.rubble*120+s.largest*40),508,104,'#963c2a',1,1,'');
    text(c, 'KILLS   SAVED   DEATHS   SCORE', 500, 126, '#8c96ae', 1, 1); let y = 140; for (const p of s.players) if (p.on) { c.fillStyle = SLOT_COLOR[p.slot]; c.fillRect(140, y, 4, 14); printArt(c,p.hero,146,y-2,20);
      spr(c, `${h.slots.includes(p.slot)&&this.uniforms.includes(p.hero)?'night':'h'}/${p.hero}/13`, 161, y - 11); text(c, (h.names[p.slot] || HERO[p.hero].name).slice(0, 14), 192, y + 4); text(c, `${String(p.kills).padStart(5)}${String(p.rescues).padStart(8)}${String(p.deaths).padStart(9)}${String(p.score).padStart(8)}`, 500, y + 4, '#fff3e0', 1, 1); y += 24; }
    const r=s.result!;
    if(!s.job?.party&&s.players.some(p=>p.on&&p.falls))text(c,s.players.filter(p=>p.on).map(p=>'P'+(p.slot+1)+' '+(p.falls||0)+' FALLS / '+(p.assists||0)+' ASSISTS').join('  '),320,222,'#88edff',1,.5);
    if(!s.job?.party)text(c,`${['','BRONZE','SILVER','GOLD'][medal(r)]}  /  ${r.rubble} BROKEN  /  ${r.largest} DROP  /  ${r.revives} REVIVES  /  ${r.wipes} RETRIES`,320,233,'#ffe9c0',1,.5);
    if(s.job?.party)text(c,(s.job.key===eveningKey&&s.job.party==='duo'?'TEAM '+['','BRONZE','SILVER','GOLD'][medal(r)]+' / ':'')+standings(s),320,230,'#ffe14a',1,.5);
    if(!s.job?.key.startsWith('practice-')&&s.job?.mode!=='practice'&&s.job?.mode!=='studio' && s.job?.mode!=='yard' && !(s.job&&intermediate(s.job.key,s.mission,s.job.party))){
      const clean=!r.wipes&&!r.deaths;
      text(c,(r.assisted?'AI CREW / ':'')+(r.contract?'BONUS MET':'BONUS MISSED')+(clean?' / CLEAN':' / DEATH OR RETRY'),320,266,'#ffe9c0',1,.5);
      const next=!r.contract?bonus(s.job,s.mission):!clean?'Finish without deaths or retries':'Beat this time';
      text(c,'NEXT  '+next,320,276,'#ffb13d',1,.5);
    }
    if (s.pt > 50) { c.fillStyle = '#ff9d2e'; c.fillRect(150, 245, 340, 18); text(c, s.job?(intermediate(s.job.key,s.mission,s.job.party)?'STAGE CLEAR / NEXT ROUND':(s.job.key.startsWith('practice-')||s.job.mode==='practice'||s.job.mode==='yard'||s.job.mode==='studio')?'PRACTICE COMPLETE':'SPECIAL JOB COMPLETE'):REWARD_TEXT(m.reward, (i) => HERO[i].name, (i) => WEAPONS[i].name, (i) => POWERS[i].name).toUpperCase(), 320, 250, '#17111f', 1, 0.5, ''); }
    const voters=s.players.filter(p=>p.on&&!p.bot);
    if(s.pt>=100){
      text(c,h.keys.spec+' RETRY   '+voters.map(p=>'P'+(p.slot+1)+' '+(p.resultVote===64?'RETRY':p.resultVote===128?'HOME':p.resultVote?'NEXT':'...')).join('   '),320,306,'#8bebe1',1,.5)
    }
    if (s.pt > 100) text(c, s.job&&!(s.job.mode==='plus'&&nextSite(s.mission))&&!intermediate(s.job.key,s.mission,s.job.party)?h.keys.jump+' return home':h.keys.jump+' next     '+h.keys.melee+' home', 320, 290, '#fff3e0', 1, 0.5);
  }
  /** Replace only the final panel of an existing boss briefing. The caption,
   * skip controls and timing remain shared by every player. */
  private reveal(s:State,ids:string[]):void {
    const c=this.c;
    printArt(c,'region/'+META[s.cutThen].region,0,26,640,240);
    c.fillStyle='#0f1223da';c.fillRect(0,26,640,240);
    const duo=ids.length===2;
    for(const [i,id] of ids.entries()){
      const d=ENEMIES[id], x=duo?i*320:0;
      const size=duo?150:240;
      c.fillStyle='#ffb539';
      c.fillRect(x+(duo?82:0),26,size+6,size);
      printArt(c,id,x+(duo?85:0),26,size);
      // Keep the dual unit label eight pixels below the portrait edge.
      const mid=x+(duo?160:442),y=duo?26+size+26:111;
      text(c,'SITE '+s.cutThen+' / '+(duo?'UNIT '+(i+1):'BOSS INTEL'),mid,y-18,'#ffae48',1,.5);
      text(c,d.name,mid,y,'#ffefce',duo?2:3,.5);
      text(c,d.intro??'',mid,y+31,'#ffd55c',1,.5);
      if(!duo){
        c.fillStyle='#f37043';c.fillRect(308,165,268,2);
        text(c,'OPENING MOVE',mid,181,'#bdeee4',1,.5);
        text(c,d.attacks![0][0].toUpperCase(),mid,199,'#fff3e0',2,.5);
      }
    }
  }
  private scene(s: State, f: number, keys: Prompts, shake:number): void {
    const S = SCENES[s.cutId], c = this.c; if (!S) return; const n = Math.min(S.lines.length - 1, s.cutLine), L = S.lines[n], t = s.cutT;
    const motion=sceneMotion(L.fx,t,this.allowFlash,shake);
    const k=motion.shake, ox = (Math.random() - 0.5) * k, oy = (Math.random() - 0.5) * k; c.fillStyle = '#17111f'; c.fillRect(0, 0, 640, 360); c.save(); c.translate(ox, oy);
    if(s.cutId==='pre'+s.cutThen&&META[s.cutThen]){
      printArt(c,'region/'+META[s.cutThen].region,-32,-4,706,248);
    }else for (let l = 0; l < 4; l++) { const im = bg(S.bg, l); if (im) { const x = -(((f * [0, 0.05, 0.1, 0.18][l]) % 640)); c.drawImage(im, x, -40); c.drawImage(im, x + 640, -40); } }
    c.fillStyle='#17111f55';c.fillRect(0,26,640,210);
    if(s.cutId==='post48'){
      const offset=!shake?0:Math.round(f*.36)%160;
      for(let x=offset-160;x<640;x+=160){
        c.fillStyle='#161b2b';c.fillRect(x,104,158,112);
        c.fillStyle='#217771';c.fillRect(x+4,109,150,90);
        for(let i=0;i<4;i++){
          const X=x+9+36*i;c.fillStyle='#ffdb87';c.fillRect(X,117,31,42);
          spr(c,'o/cap/'+((f>>4)&1),X+1,132);
        }
        c.fillStyle='#ffbf51';c.fillRect(x+4,161,150,5);
        text(c,'REPUBLIC RAIL',x+79,178,'#ffe9ba',1,.5)
      }
    }
    c.fillStyle = '#17111f'; c.fillRect(0, 236, 640, 130); for (let x = 0; x < 40; x++) { spr(c, `t/${S.bg}/dirt/${(x * 7) & 3}`, x * 16, 236); spr(c, `t/${S.bg}/cap/${(x * 5) & 3}`, x * 16, 233); }
    // Replay entrances, exits and walks up to the current line.
    const cast = new Map<string, { x: number; f: number; mv: boolean }>(); for (const [id, x, d] of S.cast) { const e = n === 0 ? Math.min(1, t / 40) : 1; cast.set(id, { x: d > 0 ? x - (1 - e) * 200 : x + (1 - e) * 200, f: d, mv: e < 1 }); }
    for (let i = 0; i <= n; i++) { const q = S.lines[i], e = i === n ? Math.min(1, t / 36) : 1; if (q.add) cast.set(q.add[0], { x: q.add[1] + (1 - e) * 220, f: q.add[2], mv: e < 1 }); if (q.go) { const a = cast.get(q.go[0]); if (a) { a.mv = e < 1; a.x += (q.go[1] - a.x) * e; } } if (q.rem && (i < n || t > 8)) cast.delete(q.rem); }
    c.save(); c.imageSmoothingEnabled = false; for (const [id, a] of cast) { const talk = L.w === id, fr = a.mv ? 2 + ((f >> 2) % 6) : talk && (t >> 3) % 4 === 0 ? 13 : (f >> 4) & 1, z = 3; c.setTransform(z, 0, 0, z, Math.round(a.x + ox - 16 * z), Math.round(238 + oy - 31 * z)); if (id === 'slate' || size(`h/${id}/0`)[0]) spr(c, `h/${id}/${fr}`, 0, 0, a.f < 0); if (id === 'slate') { c.globalAlpha = 0.12; sprTint(c, `h/${id}/${fr}`, '#6fe3ff', 0, 0, a.f < 0, 0.18); } } c.setTransform(1, 0, 0, 1, 0, 0); c.restore();
    if (L.fx === 'boom' && t < 50) for (let i = 0; i < 4; i++) { const g = Math.floor((t - i * 6) / 5); if (g >= 0 && g < 8) { c.save(); c.translate(120 + i * 130, 170 + (i % 2) * 40); c.scale(2, 2); spr(c, `fx/boom/${g}`, -36, -36); c.restore(); } } if (motion.flash>0) { c.fillStyle = `rgba(255,250,230,${motion.flash})`; c.fillRect(0, 0, 640, 360); } c.restore();
    c.fillStyle = '#17111f'; c.fillRect(0, 0, 640, 26); if (S.title && n === 0) { c.globalAlpha = Math.min(1, t / 20) * Math.max(0, Math.min(1, (260 - t) / 40)); text(c, S.title, 320, 70, '#ffd23f', 4, 0.5); c.globalAlpha = 1; }
    const enemies=s.cutId==='pre'+s.cutThen?encounters[s.cutThen]:undefined;
    if(enemies && n===S.lines.length-1)this.reveal(s,enemies);
    c.fillStyle = '#17111f'; c.fillRect(0, 268, 640, 92); this.hazard(266, 0); const who = SPEAKERS[L.w] ?? '', px = who ? 92 : 40; if (who) { c.fillStyle = '#3a2c4a'; c.fillRect(20, 280, 60, 62); if(!printArt(c,L.w,20,282,60))spr(c,`p/${L.w}`,20,282); text(c, who, px, 282, '#ff9d2e'); }
    const shown = Math.floor(t * 1.3); let left = shown; wrap(L.t, who ? 86 : 92).forEach((q, i) => { if (left > 0) text(c, q.slice(0, left), px, (who ? 298 : 292) + i * 14, who ? '#fff3e0' : '#ffe9c0'); left -= q.length; });
    if (shown > L.t.length && (f >> 4) % 2) text(c, keys.jump, 620, 340, '#ffd23f', 1, 1); text(c, keys.skip==='SKIP'?'':keys.skip+' skip', 632, 9, '#8c96ae', 1, 1); text(c, `${n + 1}/${S.lines.length}`, 8, 9, '#8c96ae');
  }
}
void MISSIONS;
