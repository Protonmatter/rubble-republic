import {powered} from '../sim/state.ts';
import {supportRig,fittings,machine,skyline,bossSignal,belt} from './signals.ts';
import {harbor} from './harbor.ts';
import { enemyScale } from '../content/break.ts';
import { TOOLS } from '../sim/tools.ts';
// World renderer. Reads state, never writes it.
import { bg, spr, sprAt, sprFeet, sprPart, sprTint, text, size } from './assets.ts';
import { snapOrigin, splitSlots } from './camera.ts';
import { prompts, DEFAULT_BINDS, type Prompts } from './input.ts';
import { Fx } from './fx.ts';
import { GAIT, RISE, SLOT_COLOR } from './theme.ts';
import { solidPx } from '../sim/world.ts';
import { hazardPhase, type Enemy, type Player, type State } from '../sim/state.ts';
import { MATS, SOLID, T } from '../sim/tiles.ts';
import { ENEMIES } from '../content/enemies.ts';
import { HATS, HERO } from '../content/heroes.ts';
import { SHOTS, WEAPONS } from '../content/weapons.ts';
import { FINAL_CLIMB, META, REGIONS, unlockedTo, heroesFor } from '../content/campaign.ts';
import { RULES } from '../sim/players.ts';
import { bossPhase } from '../sim/bosses.ts';
const TS = 16, CH = 16, M = 8, sign = Math.sign;
type C2 = CanvasRenderingContext2D;
const mk = (w: number, h: number): [HTMLCanvasElement, C2] => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d')!; x.imageSmoothingEnabled = false; return [c, x]; };
const HUMAN = new Set(['rigger','watchman','skimmer','scrapper','welder','diver','surveyor','miner','guard', 'lobber', 'bomber', 'shield', 'sniper', 'jet', 'medic', 'wrecker', 'retiree', 'flamer', 'skier', 'cloaker', 'consultant', 'exo', 'enforcer', 'dummy', 'temp', 'porter', 'landlord']);
/** Furniture and plants per biome, chosen by position. Purely decorative. */
const INSIDE: Record<string, string[]> = { jungle: ['crates', 'drums', 'tools', 'bed', 'files', 'lamp'], city: ['desk', 'chair', 'sofa', 'plant', 'shelf', 'lamp', 'bed', 'cooler', 'vending', 'files'], desert: ['urn', 'statue', 'urn', 'crates', 'bones'], ice: ['crates', 'drums', 'bed', 'lamp', 'shelf'], bio: ['egg', 'shroom', 'drums', 'egg'], hq: ['desk', 'chair', 'files', 'server', 'cooler', 'vending', 'plant', 'statue', 'sofa'], hub: ['crates', 'tools', 'drums', 'desk'] };
const OUTSIDE: Record<string, string[]> = { jungle: ['grass', 'fern', 'grass', 'bush', 'grass', 'palm', 'fern'], city: ['hydrant', 'bench', 'bin', 'cone', 'sign'], desert: ['cactus', 'bones', 'cactus'], ice: ['pine', 'crates', 'pine', 'cone', 'pine', 'drums', 'snowman'], bio: ['shroom', 'egg', 'shroom'], hq: ['plant', 'bin', 'cone'], hub: ['cone', 'sign', 'bench', 'plant'] };
const CLOSE = 0.75, LOAD: Record<string, number> = { tnt: 1, stone: 2, sac: 3 };
interface Chunk { solid: HTMLCanvasElement; sum: number; used: number }

const SUPPORTS: Record<number,[number,number,string][]>={
  1:[[27,21,'CUT']],
  2:[[16,29,'BOTH'],[20,29,''],[33,26,'ONE'],[84,29,'ONE'],[120,24,'ONE']],
  5:[[173,16,'RACE'],[177,16,'']],
  13:[[201,25,'DROP'],[203,25,'']],
};
export class Renderer {
  cv: HTMLCanvasElement; c: C2; fx = new Fx(); vw = 640; vh = 360; cx = 0; cy = 0; private chunks = new Map<number, Chunk>(); private mission = -1; private prev = new Map<string, [number, number]>(); private dark: HTMLCanvasElement; private dc: C2; private glow: HTMLCanvasElement; private trails = new Map<number, [number, number][]>(); private snap = true; frame = 0; zoom = 1; private motes: [number, number, number][] = [];
  lamp=false;
  uniforms:string[]=[];
  workers=0;
  mastery:Record<string,number>={};
  labels: (slot:number)=>Prompts = ()=>prompts('solo',DEFAULT_BINDS);
  private lead = 0; private rise = 0; private fallen = new Map<number, number>(); private air = new Map<number, number>(); private squash = new Map<number, number>(); private flips = new Map<number, number>();
  views:number[]=[];

  reduced=false;
  budget={lights:20,particles:1,weather:true,flash:true,accents:10};
  biome = 'hub'; a = 1; low = false;
  constructor(cv: HTMLCanvasElement) {
    this.cv = cv; this.c = cv.getContext('2d', { alpha: false })!; [this.dark, this.dc] = mk(640, 360);
    const [g, gc] = mk(128, 128), r = gc.createRadialGradient(64, 64, 4, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.4, 'rgba(255,255,255,0.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); gc.fillStyle = r; gc.fillRect(0, 0, 128, 128); this.glow = g;
    for (let i = 0; i < 70; i++) this.motes.push([Math.random() * 640, Math.random() * 360, 0.5 + Math.random()]);
  }
  setZoom(z: number): void { if (z === this.zoom) return; this.zoom = z; this.vw = Math.round(640 * z); this.vh = Math.round(360 * z); this.cv.width = this.vw; this.cv.height = this.vh; this.dark.width = this.vw; this.dark.height = this.vh; this.c.imageSmoothingEnabled = false; }
  /** Remembers positions before a simulation step, for interpolation. */
  mark(s: State): void { const m = this.prev; m.clear(); for (const p of s.players) if (p.on) m.set('p' + p.slot, [p.x, p.y]); for (const e of s.ents) m.set('e' + e.id, [e.x, e.y]); for (const q of s.shots) m.set('s' + q.id, [q.x, q.y]); for (const o of s.props) if (o.vx || o.vy) m.set('o' + o.id, [o.x, o.y]); for (const q of s.plats) m.set('l' + q.id, [q.x, q.y]); m.set('cam', [this.cx, this.cy]); }
  private at(k: string, x: number, y: number): [number, number] { const p = this.prev.get(k); if (!p || this.a >= 1 || Math.abs(p[0] - x) > 40 || Math.abs(p[1] - y) > 40) return [x, y]; return [p[0] + (x - p[0]) * this.a, p[1] + (y - p[1]) * this.a]; }

  camera(s: State, slots: number[]): void {
    if (s.mission !== this.mission) { this.mission = s.mission; this.chunks.clear(); this.snap = true; this.trails.clear(); this.fx.clear(); this.fallen.clear(); this.biome = s.mission ? META[s.mission].biome : 'hub'; }
    const before=this.views.length;
    this.views=splitSlots(s,slots,before>0);
    if(before&&!this.views.length) this.snap=true;

    let who = s.players.filter((p) => p.on && slots.includes(p.slot) && p.alive && !p.out); if (!who.length) who = s.players.filter((p) => p.on && p.alive && !p.out);
    const close = s.mission && !(s.bossOn && !s.goalDone) && !this.views.length ? CLOSE : 1; let x = this.cx, y = this.cy, z = close;
    if (who.length) { const xs = who.map((p) => p.x), ys = who.map((p) => p.y), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys); x = (x0 + x1) / 2; y = (y0 + y1) / 2 - 18; if (who.length === 1) { this.lead += (who[0].face * 52 + who[0].vx * 12 - this.lead) * 0.09; x += this.lead; } if (who.length === 1 || y1 - y0 < 40) { const q = who[0]; let deep = 0; for (let j = 1; j < 9; j++) if (solidPx(s, q.x - 24, q.y + j * TS) && solidPx(s, q.x + 40 * q.face, q.y + j * TS)) deep++; this.rise += ((q.ground ? deep * 4.5 : q.vy > 4 ? 0 : this.rise) - this.rise) * 0.05; y -= this.rise; } const need = Math.max((x1 - x0 + 140) / 640, (y1 - y0 + 120) / 360); z = need > 1.3 ? 1.6 : need > 1 ? 1.3 : need > close ? 1 : close; }
    if (who.length === 1 && s.bossOn && !s.goalDone) { const b = s.ents.find((e) => ENEMIES[e.k].boss); if (b) { x = x * 0.7 + b.x * 0.3; y = Math.min(y, y * 0.8 + (b.y - 30) * 0.2); } }
    // Split cameras are already framed on one player. A shared zoom would render
    // the distance between teammates separately in every panel, then crop it off.
    if (this.views.length) this.setZoom(1);
    else if (z > this.zoom || (z < this.zoom && s.tick % 90 === 0)) this.setZoom(z);
    const W = s.W * TS, H = s.H * TS; x = W < this.vw ? W / 2 : Math.max(this.vw / 2, Math.min(W - this.vw / 2, x)); y = Math.min(H - this.vh / 2, Math.max(this.vh / 2 - 60, y));
    if (this.snap || Math.abs(x-this.cx)>115 || Math.abs(y-this.cy)>90) { this.cx = x; this.cy = y; this.snap = false; } else { this.cx += (x - this.cx) * 0.11; this.cy += (y - this.cy) * (Math.abs(y - this.cy) > 90 ? 0.2 : 0.1); }
  }

  draw(s: State, slots: number[], alpha: number): void {
    if(!this.views.length) return this.view(s,slots,alpha);
    const c=this.c;
    c.fillStyle='#17111f'; c.fillRect(0,0,640,360);
    const h=this.views.length===2?360:180;
    this.views.forEach((slot,i)=>{
      if(i) this.frame--;
      const p=s.players[slot], x=(i%2)*320, y=(i>>1)*h;
      // Keep the exact half-scale pixel grid and a one-pixel gutter.
      c.save();
      c.beginPath();
      c.rect(x+1,y+1,318,h-2);
      c.clip();
      c.translate(x+160,y+h/2);
      c.scale(h/360,h/360);
      c.translate(-320,-180);
      this.view(s,[slot],alpha,p);
      c.restore();
      c.fillStyle=SLOT_COLOR[slot]; c.fillRect(x+1,y+h-3,318,2);
      text(c,'P'+(slot+1),x+12,y+h-17,SLOT_COLOR[slot]);
    });
    if(this.views.length===3) {
      c.fillStyle='#132733';c.fillRect(322,182,316,176);
      text(c,'CREW / '+(s.goalDone?'EXTRACT':'REGROUP'),480,197,'#ffcf60',1,.5);
      const X=(x:number)=>345+Math.floor(270*x/(s.W*16)),Y=(y:number)=>218+Math.floor(108*y/(s.H*16));
      for(const o of s.props)if(['ship','cp','spire','target','cap'].includes(o.k)&&!o.on||o.k==='ship')text(c,o.k==='ship'?'OUT':o.k==='cp'?'F':'*',X(o.x),Y(o.y),'#ffdd82');
      for(const p of s.players)if(p.on){
        c.fillStyle=SLOT_COLOR[p.slot];c.fillRect(X(p.x)-3,Y(p.y)-3,6,6);
        text(c,(p.alive?'P':'X')+(p.slot+1),X(p.x),Y(p.y)-14,SLOT_COLOR[p.slot],1,.5)
      }
      text(c,'F FLAG   * JOB   X DOWN   OUT EXIT',480,339,'#b4c8d7',1,.5);
    }
  }
  private view(s:State,slots:number[],alpha:number,focus?:Player):void {
    const c = this.c, f = ++this.frame; this.a = alpha;
    const motion=this.fx.motion(focus?.slot);
    const [cx, cy] = focus ? [focus.x+focus.face*22,focus.y-22] : this.at('cam', this.cx, this.cy), k = motion.shake * this.fx.shakeScale;
    const panel = this.views.length > 2 ? 0.5 : 1;
    const ox = snapOrigin(Math.round(cx - this.vw / 2 + (Math.random() - 0.5) * k + motion.kx * this.fx.shakeScale), panel), oy = snapOrigin(Math.round(cy - this.vh / 2 + (Math.random() - 0.5) * k + motion.ky * this.fx.shakeScale), panel);
    this.back(s, ox, oy);if(!this.low)skyline(c,s,this.biome,ox,oy,this.vw,this.vh,this.reduced?0:f);
    if(s.mission>=33&&s.mission<=40&&s.mission!==38)harbor(c,ox,oy,this.vw,this.vh,this.reduced?0:f);
    const hue:Record<string,string>={city:'#ffe8a9',jungle:'#b8e983',ice:'#e4faff',bio:'#c1ff52',desert:'#f9c67f',hq:'#ff877b',hub:'#ffe9a7'};
    c.fillStyle=hue[this.biome]??'#a3f2ff'; c.globalAlpha=.55;
    for(let j=0;j<this.budget.accents;j++){
      const x=((j*175+Math.floor(f*.18-ox*.24))%660+660)%660;
      const y=(j*49+Math.round(Math.sin(f*.03+j)*8)+Math.floor(f*(this.biome==='ice'?.6:.08)))%340;
      c.fillRect(x,y,j%3+1,1+(j%2));
    }
    c.globalAlpha=1;
    this.tiles(s, ox, oy);
    const marks=s.job?.mode==='practice'?null:SUPPORTS[s.mission];
    if(marks) for(const [tx,ty,label] of marks){
      const x=tx*16+8-ox,y=ty*16-oy;
      if(x<0||x>this.vw||!s.t[ty*s.W+tx])continue;
      c.fillStyle='#211929';c.fillRect(x-7,y+2,14,12);
      c.fillStyle='#ffbf42';
      for(let i=0;i<3;i++) c.fillRect(x-5+i*4,y+4,2,8);
      if(label){
        const lift=this.labels(slots[0]??0).skip==='SKIP'&&x>this.vw*.6?60:0;
        c.save();c.translate(0,-lift);
        c.fillStyle='#211929';c.fillRect(x-label.length*3-3,y-15,label.length*6+6,11);
        text(c,label,x,y-13,'#ffe14a',1,.5);c.restore();
      }
    }
    if(!s.mission) this.workshops(ox,oy,f);
    this.liquids(s, ox, oy, f);
    if(s.mission===32 && s.goalDone){
      const x=FINAL_CLIMB*16+8-ox,y=22*16-oy-((s.tick>>3)%4);
      c.fillStyle='#17111f';c.fillRect(x-14,y-13,28,12);text(c,'UP',x,y-11,'#ffe14a',1,.5);
      for(let i=0;i<5;i++){c.fillStyle='#ffe14a';c.fillRect(x-i,y+i,i*2+1,1);}
    }
    this.fx.under(c, s, ox, oy, this.vw, this.vh);
    for(const p of s.players) if(p.on){
      const col=SLOT_COLOR[p.slot],x=p.x-ox,y=p.y-oy;
      if(p.anchor>=0){c.strokeStyle=col;c.beginPath();c.moveTo(x,y-8);c.lineTo((p.anchor%s.W)*16+8-ox,Math.floor(p.anchor/s.W)*16+8-oy);c.stroke();}
      if(p.chargeX>=0){c.fillStyle='#ff5643';c.fillRect(p.chargeX-ox-4,p.chargeY-oy-4,8,5);}
      if(p.pingT)text(c,'P'+(p.slot+1)+' '+p.call,Math.max(38,Math.min(this.vw-38,p.pingX-ox)),Math.max(35,Math.min(this.vh-22,p.pingY-oy-54)),col,1,.5);
      if(slots.includes(p.slot)&&p.alive&&s.job?.mode!=='weekly') belt(c,p,x,y,this.labels(p.slot),this.vw);
    }
    for (const o of s.props) this.prop(s, o, ox, oy, f, slots);
    for (const p of s.plats) { const [x, y] = this.at('l' + p.id, p.x, p.y); if(p.k==='rail'){
       const l=x-ox-p.w/2,u=y-oy;c.fillStyle='#171629';c.fillRect(l,u,p.w,24);
       c.fillStyle='#24827b';c.fillRect(l+2,u+2,p.w-4,17);
       for(let j=6;j<p.w-8;j+=15){c.fillStyle='#ffd491';c.fillRect(l+j,u+5,10,7);c.fillStyle='#542f38';c.fillRect(l+j,u+20,10,6)}
       if(p.wait>0&&p.wait<=45){
         const x=l+(p.dir===1?p.w:0);c.fillStyle='#ffd159';c.fillRect(x,u-31,3,31);
         for(let i=0;i<6;i++){c.fillStyle=i%2?'#fff2b8':'#db4f3a';c.fillRect(x+i*5*p.dir,u-31,5,4)}
         text(c,'CROSSING',x,u-45,'#ffd26b',1,.5)
       }
       c.fillStyle='#ffbb48';c.fillRect(l,u,p.w,2);text(c,p.dir===1?'>>':'<<',l+45,u+12,'#fff5b2')
    }else if (p.k==='cargo'){
      const left=Math.round(x-ox-p.w/2),top=Math.round(y-oy);
      c.fillStyle='#321f30';c.fillRect(left-1,top-1,p.w+2,27);
      c.fillStyle='#b6403e';c.fillRect(left,top,p.w,23);
      c.fillStyle='#e67149';for(let i=3;i<p.w-3;i+=7)c.fillRect(left+i,top+3,3,18);
      c.fillStyle='#ffda77';c.fillRect(left,top,p.w,2);
      text(c,'RR',left+8,top+7,'#fff3e0');
    } else if (p.k === 'cable') {
      for (const [tx,ty] of [[p.ax,p.ay],[p.bx,p.by]]) {
        c.fillStyle='#17111f';c.fillRect(tx-ox-10,ty-oy-2,20,4);
        c.fillStyle='#ffe14a';for(let n=-8;n<10;n+=6)c.fillRect(tx-ox+n,ty-oy-1,4,2);
      }
      c.strokeStyle = '#17111f'; c.lineWidth = 1; c.beginPath(); c.moveTo(p.ax - ox, p.ay - oy - 40); c.lineTo(p.bx - ox, p.by - oy - 40); c.stroke(); spr(c, 'o/car/0', x - ox - 36, y - oy - 34); } else { for (let i = 0; i < p.w / 16; i++) spr(c, 'o/lift/0', x - p.w / 2 + i * 16 - ox, y - oy); if (p.k === 'rise') { c.fillStyle = '#17111f'; c.fillRect(Math.round(x - p.w / 2 + 10 - ox), 0, 2, Math.round(y - oy)); c.fillRect(Math.round(x + p.w / 2 - 12 - ox), 0, 2, Math.round(y - oy)); } } }
    for (const q of s.picks) this.pick(q, ox, oy, f);
    for (const e of s.ents) this.enemy(s, e, ox, oy, f);
    for (const p of s.players) if (p.on && p.alive && !p.out) this.player(s, p, ox, oy, f, slots);
    for (const g of s.groups) if (g.tip) {
      // The whole structure turns about its last foot. It shivers for a moment before it goes.
      const cc = g.cells, j = g.ang < 14 ? ((f >> 1) & 1) * 0.004 : 0;
      c.save(); c.translate(Math.round(g.px - ox), Math.round(g.py + g.off - oy)); c.rotate((g.tip * g.ang * Math.PI) / 512 + j);
      for (let n = 0; n < cc.length; n += 4) this.tile(c, cc[n + 2], cc[n], cc[n + 1], cc[n] * TS - g.px, cc[n + 1] * TS - g.py, 0, cc[n + 3]);
      c.restore();
    } else { const cc = g.cells; for (let n = 0; n < cc.length; n += 4) this.tile(c, cc[n + 2], cc[n], cc[n + 1], cc[n] * TS - ox, cc[n + 1] * TS + g.off - oy, 0, cc[n + 3]); }
    for (const q of s.fires) spr(c, `fx/fire/${((f >> 2) + q.x * 3) % 6}`, q.x * TS - 2 - ox, q.y * TS - 9 - oy);
    for (const q of s.shots) this.shot(q, ox, oy, f);
    this.fx.draw(c, ox, oy);
    this.chaser(s, ox, oy, f);
    if (s.mods.dark) this.night(s, ox, oy); else if (!this.low) this.lights(s, ox, oy);
    if(this.budget.weather)this.weather(s, f);
    for(const o of s.props)if(o.visible)text(c,o.k.toUpperCase(),o.x-ox,o.y-oy-36,'#81ffda',1,.5);
    for(const e of s.ents)if(e.visible){c.strokeStyle='#72f5da';c.strokeRect(e.x-ox-11,e.y-oy-25,22,25)}
    this.beyond(s, slots, ox, oy, f, !!focus);
    if (this.budget.flash && this.fx.flash > 0.03) { c.fillStyle = `rgba(255,250,230,${this.fx.flash})`; c.fillRect(0, 0, this.vw, this.vh); }
    if (s.slow > 0) { c.fillStyle = 'rgba(80,140,255,0.10)'; c.fillRect(0, 0, this.vw, this.vh); }
  }
  /** Your own live charges and blasts, marked at the edge of the picture when they are outside it. */
  private beyond(s: State, slots: number[], ox: number, oy: number, f: number, split: boolean): void {
    const c = this.c, w = split && this.views.length === 2 ? 320 : this.vw, l = (this.vw - w) / 2, r = l + w, h = this.vh;
    const at = (x: number, y: number, m: number): [number, number, number] | null => (x > l - 6 && x < r + 6 && y > -6 && y < h + 6 ? null : [Math.max(l + m, Math.min(r - m, x)), Math.max(m + 22, Math.min(h - m, y)), Math.atan2(y - h / 2, x - (l + r) / 2)]);
    for (const b of this.fx.booms) {
      if (b.t < 0 || b.own === undefined || !slots.includes(b.own)) continue; const q = at(b.x - ox, b.y - oy, 0); if (!q) continue;
      const a = 1 - b.t / 24, R = 90 * (0.6 + b.z * 0.4), g = c.createRadialGradient(q[0], q[1], 4, q[0], q[1], R); g.addColorStop(0, `rgba(255,236,150,${0.95 * a})`); g.addColorStop(0.4, `rgba(255,157,46,${0.6 * a})`); g.addColorStop(1, 'rgba(196,70,46,0)');
      c.fillStyle = g; c.fillRect(q[0] - R, q[1] - R, R * 2, R * 2);
    }
    for (const q of s.shots) {
      const d = SHOTS[q.k]; if (!slots.includes(q.own) || !(d.fuse || q.k === 'molotov')) continue;
      const [x, y] = this.at('s' + q.id, q.x, q.y), e = at(x - ox, y - oy, 17); if (!e) continue;
      const hot = q.life < 30 && (f >> 1) & 1, X = Math.round(e[0]), Y = Math.round(e[1]);
      c.save(); c.translate(X, Y); c.rotate(e[2]); c.fillStyle = '#17111f'; c.beginPath(); c.moveTo(16, 0); c.lineTo(7, -8); c.lineTo(7, 8); c.fill(); c.fillStyle = hot ? '#ffffff' : '#ff9d2e'; c.beginPath(); c.moveTo(13, 0); c.lineTo(8, -5); c.lineTo(8, 5); c.fill(); c.restore();
      c.fillStyle = '#17111f'; c.beginPath(); c.arc(X, Y, 10, 0, 6.283); c.fill(); c.fillStyle = hot ? '#ffffff' : '#65435d'; c.beginPath(); c.arc(X, Y, 8, 0, 6.283); c.fill(); sprAt(c, `s/${q.k}/${(f >> 2) & 1}`, X, Y, f * 0.1);
      if (d.fuse) { c.strokeStyle = '#ffd23f'; c.lineWidth = 2; c.beginPath(); c.arc(X, Y, 9, -1.571, -1.571 + 6.283 * Math.max(0, q.life / d.life)); c.stroke(); }
    }
  }
  back(s: State | null, ox: number, oy: number, biome = this.biome): void {
    const c = this.c, h = s ? s.H * TS : 360, low = s ? Math.max(-40, Math.min(40, (h - this.vh - oy) * 0.08)) : 0;
    for (let l = 0; l < 4; l++) { const im = bg(biome, l); if (!im) continue; const p = [0, 0.12, 0.26, 0.44][l], w = 640 * this.zoom, x = -(((ox * p) % w) + w) % w, y = l ? low * p * 3 : 0; for (let i = 0; i < 2; i++) c.drawImage(im, snapOrigin(Math.round(x + i * w), s && this.views.length > 2 ? 0.5 : 1), Math.round(y), w + 1, this.vh + (l ? 40 : 1)); }
  }
  private workshops(ox:number,oy:number,f:number):void {
    const c=this.c;
    ['TOOLS','CLINIC','CANTEEN'].forEach((name,i)=>{
      const x=864+i*98-ox, y=262-oy, goal=[1,4,8][i], open=this.workers>=goal;
      c.fillStyle='#17111f'; c.fillRect(x,y-38,88,40);
      c.fillStyle=open?'#65435d':'#342540'; c.fillRect(x+2,y-36,84,32);
      c.fillStyle=open?['#ff9d2e','#7dff8a','#66c4ff'][i]:'#60516a';
      c.fillRect(x-2,y-44,92,5); c.fillRect(x-2,y-2,92,4);
      for(let j=0;j<5;j++) c.fillRect(x+j*18,y-39,9,5);
      if(open) {
        spr(c,'h/'+['pip','doc','etta'][i]+'/'+((f>>5)&1),x+3,y-32);
        spr(c,['w/buzz','i/shield','i/life'][i],x+50,y-18);
      }
      text(c,name,x+46,y-56,'#fff4b1',1,.5);
      text(c,'DOWN + '+this.labels(0).skip,x+44,y+6,'#89ffcf',1,.5);
      if(!open)text(c,goal+' SAVED',x+44,y-29,'#b3a3bf',1,.5);
    });
  }
  private tiles(s: State, ox: number, oy: number): void {
    const px = CH * TS, x0 = Math.floor(ox / px), x1 = Math.floor((ox + this.vw) / px), y0 = Math.floor(oy / px), y1 = Math.floor((oy + this.vh) / px), W = s.W, H = s.H; let budget = 5;
    for (let gy = Math.max(0, y0); gy <= y1 && gy * CH < H; gy++) for (let gx = Math.max(0, x0); gx <= x1 && gx * CH < W; gx++) {
      let sum = 7; for (let y = gy * CH - 1; y <= gy * CH + CH; y++) { if (y < 0 || y >= H) continue; for (let x = Math.max(0, gx * CH - 1), e = Math.min(W - 1, gx * CH + CH); x <= e; x++) { const i = y * W + x; sum = (Math.imul(sum, 31) + s.t[i] * 7 + s.hp[i] + s.bg[i] * 4099) | 0; } }
      const id = gy * 1000 + gx; let k = this.chunks.get(id);
      if (!k) { const [cv] = mk(px + M * 2, px + M * 2); k = { solid: cv, sum: sum + 1, used: 0 }; this.chunks.set(id, k); if (this.chunks.size > 60) { let o = -1, u = Infinity; for (const [q, v] of this.chunks) if (v.used < u && q !== id) { u = v.used; o = q; } this.chunks.delete(o); } }
      if (k.sum !== sum && (budget-- > 0 || k.used === 0)) { this.paint(s, k, gx, gy); k.sum = sum; } k.used = this.frame;
      this.c.drawImage(k.solid, gx * px - M - ox, gy * px - M - oy);
    }
  }
  private paint(s: State, k: Chunk, gx: number, gy: number): void {
    const c = k.solid.getContext('2d')!; c.clearRect(0, 0, k.solid.width, k.solid.height);
    for (let y = 0; y < CH; y++) for (let x = 0; x < CH; x++) { const tx = gx * CH + x, ty = gy * CH + y; if (tx >= s.W || ty >= s.H) continue; const b = s.bg[ty * s.W + tx]; if (b) { const v = this.v(tx, ty); spr(c, b === 1 ? `t/${this.biome}/wall1/${v}` : `t/wall${b}/${v}`, x * TS + M, y * TS + M); } }
    this.decorate(s, c, gx, gy);
    const g = (x: number, y: number) => (x < 0 || x >= s.W || y >= s.H ? T.BEDROCK : y < 0 ? 0 : s.t[y * s.W + x]), sol = (x: number, y: number) => SOLID[g(x, y)] && g(x, y) !== T.GLASS;
    for (let y = 0; y < CH; y++) for (let x = 0; x < CH; x++) {
      const tx = gx * CH + x, ty = gy * CH + y, t = g(tx, ty); if (!t || tx >= s.W || ty >= s.H || MATS[t].fluid) continue;
      const e = MATS[t].solid ? (sol(tx, ty - 1) ? 0 : 1) | (sol(tx + 1, ty) ? 0 : 2) | (sol(tx, ty + 1) ? 0 : 4) | (sol(tx - 1, ty) ? 0 : 8) : 0;
      this.tile(c, t, tx, ty, x * TS + M, y * TS + M, e, s.hp[ty * s.W + tx]);
      // Darken with depth so open space reads clearly.
      if (!e && MATS[t].solid) { let d = 3; for (let r = 1; r <= 2 && d === 3; r++) for (let j = -r; j <= r && d === 3; j++) for (let i = -r; i <= r; i++) if (!sol(tx + i, ty + j)) { d = r; break; } c.fillStyle = `rgba(14,8,26,${d === 1 ? 0.08 : d === 2 ? 0.2 : 0.32})`; c.fillRect(x * TS + M, y * TS + M, TS, TS); }
    }
  }
  /** Furnishes rooms and plants the ground. Anything that loses its floor or its wall is simply gone. */
  private decorate(s: State, c: C2, gx: number, gy: number): void {
    const at = (x: number, y: number): number => (x < 0 || y < 0 || x >= s.W || y >= s.H ? 1 : s.t[y * s.W + x]), wall = (x: number, y: number) => s.bg[y * s.W + x] ?? 0;
    for (let y = 1; y < CH; y++) for (let x = 0, busy = 0; x < CH; x++) {
      const tx = gx * CH + x, ty = gy * CH + y, floor = at(tx, ty + 1); if (busy-- > 0 || tx >= s.W || ty >= s.H - 1 || at(tx, ty) || !SOLID[floor] || MATS[floor].falls && floor !== T.SAND) continue;
      const inside = !!wall(tx, ty), h = (Math.imul(tx * 73856093 ^ ty * 19349663, 1274126177) >>> 8) & 0xffff; if (h % 100 > (inside ? 46 : 38)) continue;
      if (!inside && ![T.DIRT, T.ROCK, T.SAND, T.ICE, T.CONCRETE, T.FLESH].some((k) => k === floor)) continue;
      const L = (inside ? INSIDE : OUTSIDE)[this.biome] ?? INSIDE.jungle, k = L[(h >> 7) % L.length]; let v = 0; while (v < 3 && size(`d/${k}/${v}`)[0]) v++;
      const n = `d/${k}/${(h >> 11) % (v || 1)}`, [w, H] = size(n), cw = Math.ceil(w / TS), ch = Math.ceil((H - 2) / TS); if (!w || x + cw > CH + 0 || y - ch + 1 < 0) continue;
      let ok = true; for (let i = 0; i < cw && ok; i++) { if (!SOLID[at(tx + i, ty + 1)]) ok = false; for (let j = 0; j < ch && ok; j++) if (at(tx + i, ty - j) || !!wall(tx + i, ty - j) !== inside) ok = false; }
      if (!ok) continue; c.globalAlpha = inside ? 0.8 : 0.92; spr(c, n, x * TS + M + ((cw * TS - w) >> 1), (y + 1) * TS + M - H + 1, (h & 64) > 0); c.globalAlpha = 1; busy = cw;
    }
  }
  private v(x: number, y: number): number { return (Math.imul(x * 374761393 + y * 668265263, 1274126177) >>> 13) & 3; }
  private tile(c: C2, t: number, tx: number, ty: number, x: number, y: number, e: number, hp: number): void {
    const m = MATS[t], v = this.v(tx, ty), themed = t === T.DIRT || t === T.ROCK || t === T.BRICK; x = Math.round(x); y = Math.round(y);
    spr(c, themed ? `t/${this.biome}/${m.name}/${v}` : `t/${m.name}/${v}`, x, y);
    if (e && t !== T.GLASS && t !== T.GRATE) {
      c.fillStyle = '#17111f'; if (e & 2) c.fillRect(x + 15, y, 1, 16); if (e & 8) c.fillRect(x, y, 1, 16); if (e & 4) c.fillRect(x, y + 15, 16, 1);
      if (e & 1) { if (t === T.DIRT || t === T.ROCK) spr(c, `t/${this.biome}/cap/${v}`, x, y - 3); else { c.fillRect(x, y, 16, 1); c.fillStyle = 'rgba(255,245,220,0.35)'; c.fillRect(x + 1, y + 1, 14, 1); } }
    }
    if (m.hp > 1 && m.hp < 255 && hp < m.hp) spr(c, `t/crack/${Math.min(2, Math.floor((1 - hp / m.hp) * 3))}`, x, y);
  }
  private liquids(s: State, ox: number, oy: number, f: number): void {
    const x0 = Math.max(0, Math.floor(ox / TS)), x1 = Math.min(s.W - 1, Math.floor((ox + this.vw) / TS)), y0 = Math.max(0, Math.floor(oy / TS)), y1 = Math.min(s.H - 1, Math.floor((oy + this.vh) / TS));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const t = s.t[y * s.W + x]; if (t !== T.LAVA && t !== T.ACID) continue; spr(this.c, `t/${MATS[t].name}/${((f >> 4) + x) & 3}`, x * TS - ox, y * TS - oy); if (y === 0 || s.t[(y - 1) * s.W + x] === 0) { this.c.fillStyle = t === T.LAVA ? '#fff3a0' : '#e8ffb0'; this.c.fillRect(x * TS - ox, y * TS - oy + (((f >> 3) + x) % 3 === 0 ? -1 : 0), 16, 2); } }
  }
  private player(s: State, p: Player, ox: number, oy: number, f: number, slots: number[]): void {
    const c = this.c, [x, y] = this.at('p' + p.slot, p.x, p.y), X = x - ox, Y = y - oy, fl = p.face < 0; if (this.budget.flash && p.inv > 0 && p.inv < 200 && (f >> 2) % 2 && p.mech <= 0) return;
    const col = SLOT_COLOR[p.slot];
    if (p.mech > 0) { const fr = Math.abs(p.vx) > 0.3 ? 1 + ((s.tick >> 3) % 3) : 0; spr(c, `o/mechsuit/${fr}`, X - (fl ? 21 : 19), Y - 39, fl); }
    else {
      const rise = RISE[p.hero] ?? 0; let fr = 0, sx = 1, sy = 1, hop = 0, tilt = 0;
      const was = this.air.get(p.slot) ?? 0; if (p.ground && was > 3.4) this.squash.set(p.slot, 7); this.air.set(p.slot, p.ground ? 0 : Math.max(p.vy, 0.01)); const sq = this.squash.get(p.slot) ?? 0; if (sq > 0) { this.squash.set(p.slot, sq - 1); sx = 1 + sq * 0.035; sy = 1 - sq * 0.03; } else if (!p.ground && !p.climb && !p.wall && p.vy < -3) { sx = 0.92; sy = 1.08; }
      if (p.hold) fr = 15; else if (p.melT > 12) fr = 14; else if (p.ram > 0 || p.dashT > 0) fr = 2; else if (p.melT > 5) fr = 12; else if (p.taunt > 0 && !(p.prev&256)) fr = 13; else if (p.climb || p.wall) fr = 10 + ((s.tick >> 3) & (Math.abs(p.vy) > 0.2 ? 1 : 0)); else if (!p.ground) fr = p.vy < 0 ? 8 : 9; else if (Math.abs(p.vx) > 0.25) { const g = GAIT[p.hero] ?? [9, 1, 0], ph = (s.tick * Math.abs(p.vx)) / g[0]; fr = 2 + (Math.floor(ph) % 6); hop = Math.round(Math.abs(Math.sin((ph * Math.PI) / 3)) * g[1]); tilt = g[2] * p.face; } else fr = sq > 2 ? 18 : (s.tick >> 5) & 1;
      if(!this.reduced){
        if (s.phase==='won') {fr=13;hop+=Math.max(0,Math.round(Math.sin((f+p.slot*13)*.13)*5));}
        else if(p.ground && !p.climb && !p.hold && p.melT===0 && Math.abs(p.vx)<.2) {
          const cycle=(f+p.hero.charCodeAt(0)*7)%320;
          tilt+=Math.sin(cycle*.06)*.032*p.face;
          if(cycle>287 && !p.shotT)fr=p.hero==='ton'||p.hero==='jill'?14:13;
        }
        const heavy=['ton','bruno','jill','etta'].includes(p.hero);
        tilt-=p.face*Math.min(1,p.shotT/5)*(heavy?.14:p.gun?.095:.055);
        if(p.melT>5){tilt+=p.face*(p.melT>12?-.13:.18);sy*=.93}
        else if(p.hold){sy*=.94;tilt-=p.face*.09}
        else if(p.climb)tilt+=Math.sin(f*.32)*.06;
        else if(p.ground&&Math.abs(p.vx)>.5)hop+=Math.abs(Math.sin(f*.24))*(heavy?1:2);
      }
      // Body, hat, tool and gun lean and bounce as one.
      c.save(); c.translate(X, Y - hop); c.rotate(tilt); c.translate(-X, -Y);
      if (p.flip > 0 && !p.hold) {
        // A full backwards turn about the belt, tucked in the middle.
        if (p.flip >= RULES.flip - 1 || !this.flips.has(p.slot)) this.flips.set(p.slot, p.face);
        const t = 1 - p.flip / RULES.flip, u = t * t * (3 - 2 * t); if (t > 0.12 && t < 0.86 && p.melT <= 5) { fr = 18; sx = sy = 1; }
        c.translate(X, Y - 11); c.rotate(-(this.flips.get(p.slot) ?? 1) * u * Math.PI * 2); c.translate(-X, -(Y - 11));
      }
      if (p.cloak > 0) c.globalAlpha = 0.35; const outfit=(slots.includes(p.slot)?this.uniforms.includes(p.hero):p.uniforms?.split(',').includes(p.hero))?'night':'h';
      const n = `${outfit}/${p.hero}/${fr}`; sprFeet(c, n, X + (fl ? -0 : 0), Y + 2, fl, sx, sy, p.ram > 0 || p.dashT > 0 ? p.face * 0.3 : 0);
      if (p.over > 0 || (p.rush > 0 && p.hero === 'intern')) sprTint(c, n, '#ffe14a', X - 16, Y - 30, fl, 0.25 + 0.2 * Math.sin(f * 0.4));
      const h = HATS[p.hat]; if (p.hat && h) spr(c, `hat/${h}`, X - 8 + (fl ? 1 : -1), Y - 33 - rise + (fr === 1 || fr === 3 ? 1 : 0), fl);
      if (p.melT > 5 && !p.hold) {
        // The hero's own tool, swung from behind the shoulder through the target.
        const t = p.melT > 12 ? 0 : Math.min(1, (13 - p.melT) / 4), base = p.melD === 1 ? -1.5 : p.melD === 2 ? 1.5 : 0, a = base + (p.melT > 12 ? -2.3 : -1.1 + t * 1.5), z = 1.15;
        c.save(); c.translate(Math.round(X + p.face * 4), Math.round(Y - 11 - rise)); c.scale(p.face * z, z); c.rotate(a); spr(c, `m/${p.hero}`, 0, -12); c.restore();
      } else if (!p.climb && !p.wall && !p.hold && (p.taunt <= 0 || p.prev&256)) { const w = p.gun || HERO[p.hero].weapon, kick = p.shotT > 0 ? Math.min(5, p.shotT) : 0, bob = fr === 1 || fr === 3 || fr === 6 ? 1 : 0; c.save(); c.translate(Math.round(X - p.face * kick), Math.round(Y - 8 - rise + bob)); c.scale(p.face, 1); c.rotate(-kick * 0.045); spr(c, `w/${w}`, -6, -7); c.restore(); }
      if(slots.includes(p.slot) && this.lamp) {
        c.fillStyle='#17111f';c.fillRect(X+p.face*6-3,Y-24-rise,6,6);
        c.fillStyle='#6fe3ff';c.fillRect(X+p.face*6-2,Y-23-rise,4,4);
        c.fillStyle='#ffffff';c.fillRect(X+p.face*6-1,Y-23-rise,2,2);
      }
      c.restore();
      c.globalAlpha = 1;
    }
    if (slots.includes(p.slot) && this.mastery[p.hero]>=3) {
      c.fillStyle='#ffd23f';
      for(let k=-4;k<=4;k++) c.fillRect(Math.round(X)+k,Math.round(Y)-32-(RISE[p.hero]??0)-Math.abs(k),1,3);
    }
    if(p.mech && s.job?.mode==='dig') {
      c.fillStyle='#17111f';c.fillRect(X-18,Y-9,36,9);
      c.fillStyle='#ffc044';
      for(let j=0;j<4;j++) c.fillRect(X-16+j*9,Y-7,5,5);
      for(let j=0;j<6;j++) c.fillRect(X+(16+j*2)*p.face,Y-22+j,2,12-2*j);
    }
    if (p.shield) { c.strokeStyle = p.shieldT > 0 && p.shieldT < 90 && (f >> 2) % 2 ? '#ffffff' : '#ffb13d'; c.lineWidth = 2; c.globalAlpha = 0.8; c.beginPath(); c.arc(X, Y - 9, 14 + Math.sin(f * 0.15), 0, 6.283); c.stroke(); c.globalAlpha = 1; }
    if (p.jet > 0) { c.fillStyle = '#c4562e'; c.fillRect(Math.round(X - p.face * 8 - 2), Math.round(Y - 14), 4, 8); }
    if (p.burn > 4) spr(c, `fx/fire/${(f >> 2) % 6}`, X - 10, Y - 26);
    if (p.grap > 0) { c.strokeStyle = '#c8b48a'; c.lineWidth = 2; c.beginPath(); c.moveTo(X, Y - 9); c.lineTo(p.gx - ox, p.gy - oy - 9); c.stroke(); }
    if (s.players.filter((q) => q.on).length > 1) { c.fillStyle = col; c.fillRect(Math.round(X) - 3, Math.round(Y) - 42 - (p.mech ? 12 : 0), 6, 2); c.fillRect(Math.round(X) - 2, Math.round(Y) - 40 - (p.mech ? 12 : 0), 4, 2); c.fillRect(Math.round(X) - 1, Math.round(Y) - 38 - (p.mech ? 12 : 0), 2, 2); }
    if(slots.includes(p.slot)&&s.players.filter(q=>q.on).length>1) text(c,'P'+(p.slot+1),X,Y-(p.mech?66:54),col,1,0.5);
  }
  private enemy(s: State, e: Enemy, ox: number, oy: number, f: number): void {
    const c = this.c, d = ENEMIES[e.k], [x, y] = this.at('e' + e.id, e.x, e.y), X = x - ox, Y = y - oy, fl = e.face < 0; if (X < -90 || X > this.vw + 90 || Y < -20 || Y > this.vh + 130) return;
    if (d.boss) {
      const act = e.a === 1 ? (this.reduced?1:(f >> 3) % 2) : e.a === 2 ? 1 : 0, n = `b/${e.k}/${((s.tick >> 3) & 1) + act * 2}`;
      if (e.k === 'auditor') { let t = this.trails.get(e.id); if (!t) this.trails.set(e.id, (t = [])); if (!t.length || Math.hypot(t[0][0] - x, t[0][1] - y) > 6) t.unshift([x, y]); if (t.length > 26) t.pop(); for (let i = Math.min(t.length - 1, 24); i > 3; i -= 4) { c.fillStyle = i % 8 ? '#a8442a' : '#c4562e'; c.beginPath(); c.arc(t[i][0] - ox, t[i][1] - oy - 12, 15 - i * 0.35, 0, 6.283); c.fill(); c.strokeStyle = '#17111f'; c.lineWidth = 1; c.stroke(); } }
      const up = e.k === 'auditor' && e.vy > 1; if (up) { c.save(); c.translate(Math.round(X), Math.round(Y - 20)); c.scale(1, -1); spr(c, n, -64, -98); c.restore(); } else spr(c, n, X - 64, Y - 118, fl);
      bossSignal(c,e,X,Y,oy,d.w,d.h,this.reduced?0:f);
      if(e.a===1) {
        const attacks=d.attacks![bossPhase(e,d)], act=attacks[e.st%attacks.length];
        const danger=act==='charge'||act==='laser';
        if(e.k==='rainmaker' && act==='volley'){
          const target=s.players.filter(p=>p.on&&p.alive&&!p.out).sort((a,b)=>Math.hypot(a.x-e.x,a.y-e.y)-Math.hypot(b.x-e.x,b.y-e.y))[0];
          if(target)for(const offset of [-40,0,40]){
            const sx=X+e.face*d.w*.4,sy=Y-d.h*.55;
            c.fillStyle='#ffe14a';
            for(let i=1;i<10;i++)c.fillRect(Math.round(sx+(target.x-ox-sx)*i/10),Math.round(sy+(target.y-oy-8+offset-sy)*i/10),3,2);
          }
        }
        if(act==='bombs'){for(let i=0;i<7;i++){c.fillStyle=i%2?'#ff6751':'#fff491';c.fillRect(X-4,Y+5+i*14,8,6)}}
        if(danger) { c.fillStyle='#ff4060';for(let dx=44;dx<380;dx+=14) c.fillRect(X+dx*e.face,Y-d.h/2,8,2); }
        const label=act.toUpperCase()+' !', ly=Math.max(8,Y-d.h-22);
        c.fillStyle='#17111f';c.fillRect(Math.round(X)-label.length*3-3,Math.round(ly)-2,label.length*6+6,11);
        text(c,label,X,ly,danger?'#ff7568':'#ffe14a',1,0.5);
      }
      if (e.hurt > 2) sprTint(c, n, '#ffffff', X - 64, Y - 118, fl && !up, 0.55); if (bossPhase(e, d) > 0 && s.tick % 9 === 0) this.fx.puff(x + (Math.random() - 0.5) * d.w, y - d.h * Math.random(), 1, 1); return;
    }
    const hum = HUMAN.has(e.k), w = hum ? 32 : 48, h = hum ? 32 : 40, fy = hum ? 30 : 38; let fr = 0;
    if (e.burst > 0 || (e.k === 'sniper' && e.st > 0) || (e.k === 'bomber' && e.st > 0 && (f >> 2) % 2)) fr = 5; else if (Math.abs(e.vx) > 0.15 || e.k === 'drone' || e.k === 'crawler' || e.k === 'nest') fr = 1 + ((s.tick >> (Math.abs(e.vx) > 1.4 ? 2 : 3)) & 3);
    const loose = hum && (e.toss > 0 || !!e.held), out = hum && !loose && e.stun > 14 && e.ground, wildly = hum && e.fear > 0; if (loose || wildly) fr = 6 + ((s.tick >> 2) & 1); else if (out) fr = 6;
    const n = `e/${e.k==='fare'?'shield':e.k==='pointsman'?'watchman':e.k==='patcher'?'welder':e.k}/${fr}`; if (e.k === 'burrow' && e.st === 1) return;
    const scale=enemyScale(s.job?.flags,d.boss);
    if(scale!==1){c.save();c.translate(X,Y);c.scale(scale,scale);c.translate(-X,-Y);}
    if (e.cloak&&!e.visible) c.globalAlpha = 0.14 + 0.06 * Math.sin(f * 0.2);
    if (loose || out) sprPart(c, n, [0, 0, 32, 32], X, Y - (out ? 5 : 9), e.held ? Math.PI / 2 : out ? (fl ? 1 : -1) * Math.PI / 2 : (sign(e.vx) || 1) * s.tick * 0.32, fl);
    else if (e.down > 0) { c.save(); c.translate(Math.round(X), Math.round(Y - 4)); c.rotate((fl ? -1 : 1) * Math.PI / 2); spr(c, n, -16, -16); c.restore(); }
    else if (e.k === 'crawler' && e.a & 3) { c.save(); c.translate(Math.round(X), Math.round(Y - d.h / 2)); c.rotate([0, -Math.PI / 2, Math.PI, Math.PI / 2][e.a & 3]); spr(c, n, -24, -38 + d.h / 2, fl); c.restore(); }
    else spr(c, n, X - w / 2, Y - fy, fl);
    if(e.k==='fare'&&!e.stun&&!e.froz){
      c.fillStyle='#ffd252';c.fillRect(X+e.face*11-1,Y-24,3,24);
      c.fillRect(X+e.face*11-4,Y-25,9,3)
    }
    if(scale!==1)c.restore();
    c.globalAlpha = 1;
    if (out && (f >> 3) & 1) text(c, '*', X + Math.sin(f * 0.15) * 7, Y - 22, '#ffe14a', 1, 0.5);
    if (e.mark) { text(c, 'v', X, Y - 46 + Math.sin(f * 0.1) * 2, '#ff9d2e', 2, 0.5); this.bar(X, Y - 28, e.hp / e.max, '#ff4060'); }
    if (loose || out) return;
    if (e.hurt > 2) sprTint(c, n, '#ffffff', X - w / 2, Y - fy, fl, 0.75); if (e.froz > 0) sprTint(c, n, '#a8e4ff', X - w / 2, Y - fy, fl, 0.6); if (e.stun > 0 && (f >> 2) % 3 === 0) sprTint(c, n, '#9ff3ff', X - w / 2, Y - fy, fl, 0.5);
    if (e.burn > 0) spr(c, `fx/fire/${(f >> 2) % 6}`, X - 10, Y - 26); if (e.k === 'sniper' && e.st > 6) { const p = s.players.find((q) => q.on && q.alive); if (p) { c.strokeStyle = `rgba(255,64,96,${0.25 + 0.5 * (e.st / 46)})`; c.lineWidth = 1; c.beginPath(); c.moveTo(X + e.face * 8, Y - 9); c.lineTo(p.x - ox, p.y - oy - 8); c.stroke(); } }
    if (e.k === 'payloader' || e.k === 'nest') { c.fillStyle = '#17111f'; c.fillRect(Math.round(X - 15), Math.round(Y - d.h - 9), 30, 4); c.fillStyle = '#e5383b'; c.fillRect(Math.round(X - 14), Math.round(Y - d.h - 8), Math.round(28 * Math.max(0, e.hp / e.max)), 2); }
  }
  private shot(q: State['shots'][number], ox: number, oy: number, f: number): void {
    const [x, y] = this.at('s' + q.id, q.x, q.y), X = x - ox, Y = y - oy, d = SHOTS[q.k]; if (X < -20 || X > this.vw + 20 || Y < -20 || Y > this.vh + 20) return;
    const n = `s/${q.k}/${(f >> 2) & 1}`; if (d.trail === 'smoke' && f % 3 === 0) this.fx.puff(q.x, q.y, 1, 0.2);
    if (q.k === 'flame' || q.k === 'eflame' || q.k === 'frost') { const z = 0.6 + (1 - q.life / d.life) * 1.1; this.c.globalAlpha = Math.min(1, q.life / 8); sprAt(this.c, n, X, Y, q.id, z, z); this.c.globalAlpha = 1; return; }
    { const v = Math.hypot(q.vx, q.vy); if (v > 5 && !q.stuck && d.type !== 'crush') { const L = Math.min(34, v * 2.6), own = q.own < 0 ? '255,64,96' : '255,225,120', g = this.c.createLinearGradient(X, Y, X - (q.vx / v) * L, Y - (q.vy / v) * L); g.addColorStop(0, `rgba(${own},.75)`); g.addColorStop(1, `rgba(${own},0)`); this.c.strokeStyle = g; this.c.lineWidth = 2; this.c.beginPath(); this.c.moveTo(X, Y); this.c.lineTo(X - (q.vx / v) * L, Y - (q.vy / v) * L); this.c.stroke(); } }
    const spin = ['dynamite', 'molotov', 'egrenade', 'buzz', 'saw', 'esnow', 'sticky'].includes(q.k) && !q.stuck; sprAt(this.c, n, X, Y, spin ? f * 0.2 + q.id : q.stuck ? 0 : Math.atan2(q.vy, q.vx));
    if ((q.k === 'dynamite' || q.k === 'sticky' || q.k === 'egrenade') && q.life < 30 && (f >> 1) % 2) { this.c.fillStyle = '#ffffff'; this.c.fillRect(Math.round(X) - 3, Math.round(Y) - 3, 6, 6); }
  }
  private pick(q: State['picks'][number], ox: number, oy: number, f: number): void {
    if (q.t > 1300 && (f >> 3) % 2) return; const X = q.x - ox, Y = q.y - oy - 10 + Math.sin(f * 0.08) * 2, c = this.c;
    c.fillStyle = 'rgba(255,240,180,0.25)'; c.beginPath(); c.arc(X, Y, 11 + Math.sin(f * 0.1), 0, 6.283); c.fill(); if (q.k !== 'mech' && WEAPONS[q.k]) spr(c, `w/${q.k}`, X - 14, Y - 7); else spr(c, `i/${q.k}`, X - 8, Y - 8);
  }
  private prop(s: State, o: State['props'][number], ox: number, oy: number, f: number, slots:number[]): void {
    const c = this.c, [x, y] = this.at('o' + o.id, o.x, o.y), X = Math.round(x - ox), Y = Math.round(y - oy); if (o.k !== 'train' && (X < -90 || X > this.vw + 90 || Y < -20 || Y > this.vh + 210) && o.k !== 'ray') return;
    const put = (n: string, flip = false) => { const [w, h] = size(n); spr(c, n, X - w / 2, Y - h + 1, flip); };
    switch (o.k) {
      case 'booth':
        c.fillStyle='#17111f'; c.fillRect(X-8,Y-18,16,18);
        c.fillStyle='#e5383b'; c.fillRect(X-6,Y-16,12,14); text(c,'X',X,Y-13,'#fff3e0',1,0.5);
        for(const dx of [-32,32]) if(s.t[(y/16-1)*s.W+(x-8)/16+dx/16]) {
          c.fillStyle='#17111f';c.fillRect(X+dx-8,Y-15,16,13);
          c.fillStyle='#ffd23f';for(let j=0;j<10;j++) c.fillRect(X+dx-7+j,Y-4-j,6,2);
        }
        break;
      case 'trainee':
        spr(c,'h/ton/13',X-16,Y-29);text(c,o.on?'READY':'BELT + JUMP',X,Y-39,'#8fffe5',1,.5);break;
      case 'cap': put(`o/cap/${(f >> 4) & 1}`); if (o.t>0 || (f >> 5) % 3 === 0) text(c, o.t>0?'HOLD':'HELP', X, Y - 36, '#fff3e0', 1, 0.5); if (o.t > 0) this.bar(X, Y - 30, o.t / 16, '#7dff8a'); if (o.s === 'vip') text(c, 'v', X, Y - 46 + Math.sin(f * 0.1) * 2, '#ffe14a', 1, 0.5); break;
      case 'cp': put(`o/cp/${o.on ? 1 : 0}`); break;
      case 'load': { const v = LOAD[o.s] ?? 0, sway = o.on ? 0 : Math.round(Math.sin(f * 0.03 + o.id) * 1.4); if (!o.on) { c.fillStyle = '#17111f'; c.fillRect(X - 1, Y - o.h - o.t, 3, o.t + 2); c.fillStyle = '#c8b48a'; c.fillRect(X, Y - o.h - o.t, 1, o.t + 2); } spr(c, `o/load/${v}`, X - 16 + sway, Y - 25);
        if (!o.on && !s.contract && (!s.job || s.job.mode==='weekly') && s.mission===10) text(c,'TNT',X,Y-16,'#ffd23f',1,.5);
        break; }
      case 'tank': { const j = o.on ? (f & 1) * 2 - 1 : 0; spr(c, `o/tank/${o.on && (f >> 2) & 1 ? 1 : 0}`, X - 18 + j, Y - 33); break; }
      case 'magnet':
        c.fillStyle='#222035';c.fillRect(X-2,Y-68,4,68);
        c.fillStyle=o.on?'#ffc345':'#78dbe8';c.fillRect(X-13,Y-68,26,8);
        for(const i of [-1,1])c.fillRect(X+i*9-4,Y-62,8,11);
        text(c,o.on?'IN':'OUT',X,Y-80,'#fff3e0',1,.5);break;
      case 'roller': if (o.on) sprAt(c, 'o/roller/0', X, Y - 11, x / 11); else put('o/roller/0'); break;
      case 'spire': if (o.on && o.t <= 1) {
        const at = this.fallen.get(o.id) ?? this.frame; this.fallen.set(o.id, at); const k = Math.min(1, (this.frame - at) / 34), dir = o.s === 'L' ? -1 : 1, n = 'o/spire/0';
        sprFeet(c, n, X, Y + 1, false, 1, 1, dir * k * k * 1.55); if (k < 1 && f % 2) this.fx.puff(o.x + dir * k * 60, o.y - 60 * (1 - k), 2, 1.4); break;
      } put(`o/spire/${(f >> 4) & 1}`); if (!o.on && o.n > 0) this.bar(X, Y - 104, o.n / 80, '#ff9d2e', 30); else if (!o.on) text(c, 'v', X, Y - 112 + Math.sin(f * 0.1) * 3, '#ff9d2e', 2, 0.5); if (o.on && (f >> 2) % 2) { c.fillStyle = '#ff4040'; c.fillRect(X - 3, Y - 60, 6, 6); } break;
      case 'tow':case 'foam':case 'decoy':case 'flare':case 'pocket':{
        c.fillStyle=o.k==='flare'?'#ff9449':'#82f3d3';c.fillRect(X-28,Y,56,4);
        if(o.k==='pocket'){c.strokeStyle='#86f6de';c.beginPath();c.arc(X,Y,110,0,7);c.stroke()}
        if(o.k==='decoy')sprTint(c,'h/whisper/0','#62fff1',X-16,Y-32,false,.65);
        text(c,o.k.toUpperCase()+' '+Math.ceil(o.t/60),X,Y-14,'#ffdfa0',1,.5);break}
      case 'clamp':case 'lever':case 'box':case 'ticket':case 'live':case 'leak':case 'coupler':{
        const rail=o.k==='live',hot=rail&&o.on&&s.time%105<33;
        c.fillStyle='#161828';c.fillRect(X-13,Y-(rail?6:25),26,rail?6:25);
        c.fillStyle=hot?'#ff593f':o.k==='coupler'||o.k==='clamp'?'#ffc850':o.k==='leak'?'#54dfff':'#399489';
        c.fillRect(X-11,Y-(rail?4:23),22,rail?4:19);
        fittings(c,o.k,X,Y,hot);
        const label=rail?(o.on?hot?'! LIVE !':'PULSE':'SAFE'):o.k==='lever'?'UP':o.k==='ticket'?'SAVE':o.k.toUpperCase();
        text(c,label,X,Y-(rail?20:44),hot?'#ff814a':'#fff198',1,.5);break
      }
      case 'counterweight':break; // Drawn by the support rig.
      case 'span':supportRig(c,X,Y,!!s.route,s.players.some(p=>slots.includes(p.slot)&&p.on&&!!(p.prev&256)));break;
      case 'brace':c.strokeStyle='#6edfd1';c.strokeRect(X-9,Y-9,18,18);text(c,'HOLD '+Math.ceil(o.t/60),X,Y-22,'#81ffdc',1,.5);break;
      case 'target': if(machine(c,s.mission,X,Y,this.reduced?0:f))break; put(`o/${o.s || 'target'}/${(f >> 4) & 1}`); if (o.h && size(`o/${o.s}/0`)[0]) { text(c, 'v', X, Y - size(`o/${o.s}/0`)[1] - 14 + Math.sin(f * 0.1) * 2, '#ff9d2e', 2, 0.5); break; } text(c, 'v', X, Y - 54 + Math.sin(f * 0.1) * 2, '#ff9d2e', 1, 0.5); break;
      case 'barrel': case 'gas': case 'crate': case 'sign': case 'dart': put(`o/${o.k}/0`, o.k === 'dart' && o.n < 0); if (o.k === 'sign') { const p = s.players.find((q) => slots.includes(q.slot) && q.on && q.alive && Math.abs(q.x - o.x) < 40 && Math.abs(q.y - o.y) < 40); if (p) {
        if(!s.job&&s.mission===1 && o.x<12*16 && (p.shotT>0||!p.ground||!s.t[21*s.W+27]))break;
        const labels=this.labels(p.slot);
        this.bubble(o.s.replace(/\{(\w+)\}/g,(_,a:keyof Prompts)=>labels[a]??a), X, Y - 30);
      } } break;
      case 'key': put(`o/key/${(o.n - 1) % 3}`); text(c, 'v', X, Y - 26 + Math.sin(f * 0.1) * 2, '#ffe14a', 1, 0.5); break;
      case 'boulder': sprAt(c, 'o/boulder/0', X, Y - 15, o.x / 14); break;
      case 'icicle': spr(c, 'o/icicle/0', X - 6 + (o.on && o.t > 0 ? (f & 1) * 2 - 1 : 0), Y - 18); break;
      case 'vent': put(`o/vent/${o.on ? 1 : 0}`); break;
      case 'cart': put(`o/cart/${(Math.floor(o.x / 4)) & 1}`); if (!s.goalDone) { if (!o.on) text(c, 'WAITING', X, Y - 40, '#ffb13d', 1, 0.5); this.bar(X, Y - 32, o.x / o.n, '#7dff8a', 30); } break;
      case 'ship': {
        if(s.mission===48){
          c.fillStyle='#1c2230';c.fillRect(X-50,Y-49,100,49);
          c.fillStyle='#278681';c.fillRect(X-47,Y-46,94,40);
          for(let j=0;j<5;j++){c.fillStyle='#ffdd85';c.fillRect(X-42+18*j,Y-40,13,18)}
          c.fillStyle='#422734';c.fillRect(X-8,Y-35,16,35);
          text(c,s.outT?'ALL ABOARD':'LAST TRAIN',X,Y-63,'#7dff8a',1,.5);break
        }
        const b = Math.sin(f * 0.05) * 2; spr(c, `o/ship/${(f >> 1) & 1}`, X - 42, Y - 58 + b); text(c, s.outT?'CREW ABOARD':'EVAC', X, Y - 72 + b, '#7dff8a', 1, 0.5); break; }
      case 'laser': { c.fillStyle = '#4a5268'; c.fillRect(X - 5, Y - o.h, 10, 5); c.fillRect(X - 5, Y - 5, 10, 5); if(!powered(s,o)){text(c,'OFF',X,Y-24,'#89ffcf',1,.5);break} const n = hazardPhase(s, o); if (o.on) { c.fillStyle = 'rgba(255,64,96,0.4)'; c.fillRect(X - 4, Y - o.h + 5, 8, o.h - 10); c.fillStyle = '#ffd1dc'; c.fillRect(X - 1, Y - o.h + 5, 2, o.h - 10); } else if (n > o.n - 24 && (f >> 1) % 2) { c.fillStyle = 'rgba(255,64,96,0.5)'; c.fillRect(X, Y - o.h + 5, 1, o.h - 10); } break; }
      case 'ray': if (o.on) { const w = o.w * (0.7 + 0.3 * Math.sin(f)); c.fillStyle = 'rgba(255,90,60,0.5)'; c.fillRect(X - w, 0, w * 2, this.vh); c.fillStyle = '#ffd08a'; c.fillRect(X - w / 2, 0, w, this.vh); c.fillStyle = '#fff'; c.fillRect(X - 2, 0, 4, this.vh); } else { c.fillStyle = `rgba(255,64,96,${(f >> 2) % 2 ? 0.55 : 0.2})`; c.fillRect(X - 1, 0, 2, this.vh); c.fillStyle = 'rgba(255,64,96,0.12)'; c.fillRect(X - o.w / 2, 0, o.w, this.vh); } break;
      case 'train': if (o.on) spr(c, 'o/train/0', X - 120, Y - 46, o.vx < 0); break;
      case 'dome': c.globalAlpha = 0.22; c.fillStyle = '#7dff8a'; c.beginPath(); c.arc(X, Y - 8, 40, 0, 6.283); c.fill(); c.globalAlpha = o.t < 60 && (f >> 2) % 2 ? 0.3 : 0.9; c.strokeStyle = '#d8ffe0'; c.lineWidth = 2; c.stroke(); c.globalAlpha = 1; break;
      case 'mechsuit': put('o/mechsuit/4'); text(c, this.labels(slots[0]??0).up, X, Y - 50, '#ff9d2e', 1, 0.5); break;
      case 'portal': { const open = o.n <= unlockedTo(s.cleared) || s.cleared.includes(o.n), done = s.cleared.includes(o.n); put(`o/portal/${done ? 2 : open ? 1 : 0}`); text(c, String(o.n), X, Y - 40, '#17111f', 1, 0.5, ''); const p = s.players.find((q) => slots.includes(q.slot) && q.on && q.alive && Math.abs(q.x - o.x) < 15 && Math.abs(q.y - o.y) < 20); if (p) this.bubble(open ? `${o.n}. ${META[o.n].name} - ${this.labels(p.slot).up} to go` : 'Locked. Clear the one before.', X, Y - 48); if (o.n === 1 || [7, 12, 17, 22, 27, 33, 41].includes(o.n)) text(c, REGIONS[META[o.n].region].name, X + 70, Y - 214, '#ffd08a', 1, 0.5); break; }
      case 'stand': { const own = heroesFor(s.cleared).includes(o.s); put(`o/stand/${own ? 1 : 0}`); if (own) spr(c, `h/${o.s}/${(s.tick >> 5) & 1}`, X - 16, Y - 38); else sprTint(c, `h/${o.s}/0`, '#17111f', X - 16, Y - 38, false, 0.9); const p = s.players.find((q) => slots.includes(q.slot) && q.on && q.alive && Math.abs(q.x - o.x) < 15 && Math.abs(q.y - o.y) < 20); if (p) { const h = HERO[o.s]; this.bubble(own ? `${h.name}: ${h.specName}. ${h.pasDesc}. ${this.labels(p.slot).up} to pick` : '??? Clear missions to recruit', X, Y - 44); } break; }
      case 'perk': case 'hat': { put(`o/${o.k}/0`); const p = s.players.find((q) => slots.includes(q.slot) && q.on && q.alive && Math.abs(q.x - o.x) < 15); if (p) this.bubble(o.k === 'perk' ? this.labels(p.slot).up+' change perk' : this.labels(p.slot).up+' change hat', X, Y - 46); break; }
    }
  }
  private bar(x: number, y: number, v: number, col: string, w = 22): void { const c = this.c; c.fillStyle = '#17111f'; c.fillRect(x - w / 2 - 1, y - 1, w + 2, 5); c.fillStyle = col; c.fillRect(x - w / 2, y, Math.round(w * Math.min(1, v)), 3); }
  private bubble(s: string, x: number, y: number): void { const c = this.c, w = Math.min(200, s.length * 6 + 10), n = Math.floor((w - 8) / 6), L: string[] = []; let l = ''; for (const k of s.split(' ')) { if ((l + ' ' + k).trim().length > n) { L.push(l); l = k; } else l = (l + ' ' + k).trim(); } L.push(l); const h = L.length * 10 + 6; x = Math.max(w / 2 + 4, Math.min(this.vw - w / 2 - 4, x)); c.fillStyle = '#17111f'; c.fillRect(Math.round(x - w / 2) - 1, y - h - 1, w + 2, h + 2); c.fillStyle = '#fff3e0'; c.fillRect(Math.round(x - w / 2), y - h, w, h); L.forEach((q, i) => text(c, q, x, y - h + 4 + i * 10, '#2a1c36', 1, 0.5, '')); }
  private chaser(s: State, ox: number, oy: number, f: number): void {
    if (!s.chK) return; const c = this.c;
    if (s.chD === 'up') { const y = Math.round(s.chP - oy); if (y > this.vh + 10) return; const l = s.chK === 'lava',water=s.chK==='water'; c.globalAlpha = 0.9; c.fillStyle = l ? '#e5482e' : water?'#2283ae':'#7ac04a'; c.fillRect(0, y, this.vw, this.vh - y + 4); c.globalAlpha = 1; for (let x = 0; x < this.vw; x += 8) { const h = Math.sin(x * 0.05 + f * 0.08) * 4 + Math.sin(x * 0.021 - f * 0.05) * 3; c.fillStyle = l ? '#ffd23f' : water?'#ceffff':'#e8ffb0'; c.fillRect(x, Math.round(y - 3 + h), 8, 3); c.fillStyle = l ? '#ff7a3c' : water?'#62c5e6':'#9be04a'; c.fillRect(x, Math.round(y + h), 8, 6); } return; }
    const d = s.chD === 'right' ? 1 : -1, x = Math.round(s.chP - ox); if (d > 0 ? x < -60 : x > this.vw + 60) return;
    if(s.chK==='wake'){
      c.fillStyle='#16648a';c.fillRect(0,0,Math.max(0,x),this.vh);
      c.fillStyle='#8beaff';for(let y=0;y<this.vh;y+=6)c.fillRect(x-5,y,9+Math.sin(y+f*.09)*5,6);return;
    }
    if (s.chK === 'avalanche') { c.fillStyle = '#e8f4ff'; c.fillRect(d > 0 ? 0 : x, 0, d > 0 ? Math.max(0, x - 14) : this.vw, this.vh); for (let i = 0; i < 26; i++) { const y = (i * 53 + f * 5) % (this.vh + 60) - 30, r = 16 + (i * 7) % 18; c.fillStyle = i % 3 ? '#ffffff' : '#c8e0f4'; c.beginPath(); c.arc(x - d * (12 + (i * 11) % 22) + Math.sin(f * 0.2 + i) * 4, y, r, 0, 6.283); c.fill(); } if (f % 2) this.fx.puff(s.chP, oy + Math.random() * this.vh, 1, 2); }
    else { c.fillStyle = '#3a3f58'; c.fillRect(d > 0 ? 0 : x, 0, d > 0 ? Math.max(0, x - 30) : this.vw, this.vh); c.fillStyle = '#e0a030'; c.fillRect(x - 44, 0, 30, this.vh); for (let y = -((f * 2) % 32); y < this.vh; y += 32) { c.fillStyle = '#2a2230'; c.beginPath(); c.moveTo(x - 44, y); c.lineTo(x - 14, y + 16); c.lineTo(x - 14, y + 30); c.lineTo(x - 44, y + 14); c.fill(); } for (let y = 14; y < this.vh; y += 44) { c.save(); c.translate(x - 8, y); c.rotate(f * 0.25); c.fillStyle = '#aab4c8'; for (let i = 0; i < 6; i++) { c.rotate(1.047); c.fillRect(6, -4, 14, 8); } c.fillStyle = '#566078'; c.beginPath(); c.arc(0, 0, 11, 0, 6.283); c.fill(); c.restore(); } this.fx.kick(0.12, 0); }
  }
  private spots(s: State, ox: number, oy: number): [number, number, number, string][] {
    const L: [number, number, number, string][] = [];
    if(this.budget.flash)for (const p of s.players) if (p.on && p.alive && p.shotT>1) L.push([p.x+18*p.face-ox,p.y-oy-10,24+p.shotT*5,HERO[p.hero].color]);
    for(const o of s.props) if(o.k==='cp'||o.k==='laser'&&o.on||o.k==='tank'&&o.on)L.push([o.x-ox,o.y-oy-23,38+6*Math.sin(s.tick*.1),o.on?'#ff7043':'#53ecff']);
    for (const q of s.fires) L.push([q.x * TS + 8 - ox, q.y * TS + 4 - oy, 62, '#ff9d2e']); for (const b of this.fx.booms) L.push([b.x - ox, b.y - oy, 150 * b.z * (1 - b.t / 24), '#ffd08a']);
    for (const q of s.shots) if (L.length < 90) { const d = SHOTS[q.k]; if (d.type !== 'crush' && !['harpoon', 'saw', 'buzz', 'edart', 'epaper'].includes(q.k)) L.push([q.x - ox, q.y - oy, d.type === 'fire' || d.type === 'shock' ? 40 : 26, q.own < 0 ? '#ff4060' : d.type === 'shock' ? '#6fe3ff' : '#ffd23f']); }
    return L.filter(([x,y,r])=>x+r>=0&&y+r>=0&&x-r<this.vw&&y-r<this.vh);
  }
  private lights(s: State, ox: number, oy: number): void { if(!this.budget.lights)return; const c = this.c; c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.2; for (const [x, y, r, col] of this.spots(s, ox, oy).slice(0,this.budget.lights)) this.blob(c, x, y, r, col); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
  private tg = new Map<string, HTMLCanvasElement>();
  private blob(c: C2, x: number, y: number, r: number, col: string): void { let g = this.tg.get(col); if (!g) { const [cv, q] = mk(128, 128); q.drawImage(this.glow, 0, 0); q.globalCompositeOperation = 'source-in'; q.fillStyle = col; q.fillRect(0, 0, 128, 128); g = cv; this.tg.set(col, g); } if (r > 1) c.drawImage(g, x - r, y - r, r * 2, r * 2); }
  private night(s: State, ox: number, oy: number): void {
    const d = this.dc; d.globalCompositeOperation = 'source-over'; d.clearRect(0, 0, this.vw, this.vh); d.fillStyle = 'rgba(6,4,18,0.9)'; d.fillRect(0, 0, this.vw, this.vh); d.globalCompositeOperation = 'destination-out';
    const hole = (x: number, y: number, r: number) => d.drawImage(this.glow, x - r, y - r, r * 2, r * 2);
    for (const p of s.players) if (p.on && p.alive) { hole(p.x - ox, p.y - oy - 8, p.hero==="inspector"?178:92); hole(p.x - ox + p.face * 70, p.y - oy - 8, 80); hole(p.x - ox + p.face * 130, p.y - oy - 8, 70); } for (const o of s.props) if (['cp', 'spire', 'ship', 'cap', 'crate'].includes(o.k)) hole(o.x - ox, o.y - oy - 20, o.k === 'crate' ? 34 : 64); else if (o.k === 'train' && o.on) { hole(o.x - ox, o.y - oy - 20, 170); hole(o.x + Math.sign(o.vx) * 190 - ox, o.y - oy - 20, 130); }
    for (const [x, y, r] of this.spots(s, ox, oy)) hole(x, y, r * 1.3); for (const e of s.ents) if (e.al > 0 || e.k === 'turret') hole(e.x - ox, e.y - oy - 9, 30);
    for(const o of s.props)if(o.k==='flare'){d.fillStyle='#fff';d.beginPath();d.arc(o.x-ox,o.y-oy,121,0,7);d.fill()}
    this.c.drawImage(this.dark, 0, 0); this.lights(s, ox, oy);
  }
  private weather(s: State, f: number): void {
    const w = s.mods.weather, c = this.c; if (!w || (this.low && w !== 'rain')) return; const wind = s.mods.wind;
    const K: Record<string, [string, number, number, number, number]> = { snow: ['#ffffff', 2, 2, -0.6 - wind * 2, 1.1], rain: ['rgba(170,200,255,0.5)', 1, 9, wind * 3, 9], sand: ['rgba(255,226,160,0.5)', 7, 1, 7, 0.6], dust: ['rgba(255,230,190,0.35)', 2, 2, 0.4, 0.1], spore: ['rgba(200,255,120,0.55)', 2, 2, 0.3, -0.4], smoke: ['rgba(60,50,60,0.45)', 4, 3, 1.2, -0.3], stars: ['rgba(200,220,255,0.4)', 1, 1, -0.1, 0] };
    const k = K[w]; if (!k) return; c.fillStyle = k[0]; for (const m of this.motes) { m[0] = (m[0] + k[3] * m[2] - (this.cx - (this.lastCx ?? this.cx)) * 0.9 + this.vw * 2) % this.vw; m[1] = (m[1] + k[4] * m[2] - (this.cy - (this.lastCy ?? this.cy)) * 0.9 + this.vh * 2) % this.vh; c.fillRect(Math.round(m[0] + (w === 'snow' || w === 'spore' ? Math.sin(f * 0.03 + m[2] * 9) * 6 : 0)), Math.round(m[1]), k[1], k[2]); } this.lastCx = this.cx; this.lastCy = this.cy;
  }
  private lastCx?: number; private lastCy?: number;
}
