// Cosmetic particles, floating text, screen shake. Fed by simulation events, never read by the simulation.
import { hasSprite, spr, sprAt, sprPart, text } from './assets.ts';
import type { State, Ev } from '../sim/state.ts';
import { solidPx } from '../sim/world.ts';
import { SOLID } from '../sim/tiles.ts';
import { ENEMIES } from '../content/enemies.ts';
import { HEROES, PERKS } from '../content/heroes.ts';
import { POWERS, WEAPONS } from '../content/weapons.ts';
import { enemyFrame, THEME_DUST } from './theme.ts';

interface Bit { x: number; y: number; vx: number; vy: number; l: number; m: number; c: string; z: number; g: number; b: boolean; s: string; r: number; vr: number }
interface Boom { x: number; y: number; t: number; z: number; own?: number }
/** A body, or a piece of one. It tumbles, slides, lies still and fades. */
interface Body { x: number; y: number; vx: number; vy: number; r: number; vr: number; n: string; q: readonly [number, number, number, number]; f: boolean; l: number; h: number; blood: string; fire: boolean; still: boolean }
const WHOLE = [0, 0, 32, 32] as const, PIECES = [[9, 4, 14, 14], [9, 17, 14, 8], [9, 23, 7, 8], [16, 23, 8, 8]] as const;
const RED = ['#c81e2c', '#e5383b', '#8e1420'], GOO = ['#9be04a', '#c8ff5a', '#5a8a3a'];
interface Float { x: number; y: number; t: number; s: string; c: string; z?: number }
interface Arc { x: number; y: number; x2: number; y2: number; t: number; c: string }
const MATC: Record<number, string[]> = { 2: ['#8a8498', '#5a5468'], 3: ['#b0563e', '#7a3a2c'], 4: ['#aab4c8', '#66718e'], 6: ['#b07a44', '#7a5028'], 7: ['#c98f4e', '#7a5028'], 8: ['#c98f4e'], 9: ['#c98f4e', '#7a5028'], 10: ['#dff4ff', '#a4d8f4'], 11: ['#eac678', '#c9a45a'], 12: ['#dff4ff', '#9fdcf0'], 13: ['#d8362e', '#f6f3ea'], 14: ['#aab4c8'], 17: ['#4a5268'], 18: ['#4a5268'], 19: ['#e0609a', '#ffe9f2'], 20: ['#b0506e', '#7a2a48'], 21: ['#2e2836', '#5a4a78'], 23: ['#7a86a4'], 24: ['#a8aaba', '#6a6c7c'] };
interface Motion { kx:number; ky:number; shake:number; rumble:number }
const resting=():Motion=>({kx:0,ky:0,shake:0,rumble:0});
export class Fx {
  private splitMotion=Array.from({length:4},resting);
  motion(slot=-1):Motion { return this.splitMotion[slot]??this; }
  localEvent(e:Ev,s:State,view:import('./camera.ts').ViewOrigin,biome:string):void {
    if(view.slot<0)return this.event(e,s,view.x,view.y,biome);
    // Debris exists once in world space. Impulses belong to the closest camera.
    const {kx,ky,shake,rumble}=this;
    Object.assign(this,this.motion(view.slot));
    this.event(e,s,view.x,view.y,biome);
    this.splitMotion[view.slot]={kx:this.kx,ky:this.ky,shake:this.shake,rumble:this.rumble};
    Object.assign(this,{kx,ky,shake,rumble});
  }
  bits: Bit[] = []; booms: Boom[] = []; floats: Float[] = []; arcs: Arc[] = []; slashes: { x: number; y: number; t: number; d: number; v: number }[] = []; rings: { x: number; y: number; t: number; r: number; c: string }[] = [];
  bodies: Body[] = []; kx = 0; ky = 0;
  /** Blood and soot, keyed by the tile they sit on. They vanish with it. */
  stains = new Map<number, { x: number; y: number; w: number; h: number; c: string }[]>(); soot = new Map<number, number>();
  shake = 0; flash = 0; banner = ''; bannerT = 0; sub = ''; quality = 1; shakeScale = 1; rumble = 0;
  add(x: number, y: number, vx: number, vy: number, l: number, c: string, z = 2, g = 0.18, b = true, s = ''): void { if (this.bits.length > 1100 * this.quality) this.bits.splice(0, 40); this.bits.push({ x, y, vx, vy, l, m: l, c, z, g, b, s, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4 }); }
  burst(x: number, y: number, n: number, v: number, c: string[], z = 2, l = 40, up = 0): void { n = Math.ceil(n * this.quality); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, q = v * (0.3 + Math.random() * 0.7); this.add(x, y, Math.cos(a) * q, Math.sin(a) * q - up, l * (0.5 + Math.random() * 0.6), c[(Math.random() * c.length) | 0], z * (0.6 + Math.random() * 0.8)); } }
  clear(): void { this.splitMotion=Array.from({length:4},resting); Object.assign(this,resting()); this.bits = []; this.booms = []; this.bodies = []; this.stains.clear(); this.soot.clear(); this.arcs = []; this.rings = []; this.floats = []; this.kx = this.ky = 0; }
  /** Directional camera punch, against the direction of the blow. */
  punch(x: number, y: number, d: number): void { const k = Math.max(0, 1 - d / 420); this.kx = Math.max(-9, Math.min(9, this.kx + x * k)); this.ky = Math.max(-9, Math.min(9, this.ky + y * k)); }
  /** Thick smoke that hangs around after something large. */
  smoke(x: number, y: number, n: number, spread: number, z = 1.6): void { n = Math.ceil(n * this.quality); for (let i = 0; i < n; i++) this.add(x + (Math.random() - 0.5) * spread, y + (Math.random() - 0.5) * spread * 0.5, (Math.random() - 0.5) * 0.7, -0.25 - Math.random() * 0.6, 50 + Math.random() * 60, '', z * (0.6 + Math.random()), -0.003, false, 'fog'); }
  embers(x: number, y: number, n: number, v: number): void { n = Math.ceil(n * this.quality); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, q = v * (0.4 + Math.random()); this.add(x, y, Math.cos(a) * q, Math.sin(a) * q - 1.4, 50 + Math.random() * 60, Math.random() < 0.5 ? '#ffb13d' : '#fff3a0', 1.4, 0.06, true, 'ember'); } }
  chunks(x: number, y: number, n: number, v: number, c: string[]): void { n = Math.ceil(n * this.quality); for (let i = 0; i < n; i++) this.add(x + (Math.random() - 0.5) * 12, y + (Math.random() - 0.5) * 12, (Math.random() - 0.5) * v * 2, -Math.random() * v * 1.3, 70 + Math.random() * 70, c[(Math.random() * c.length) | 0], 3 + Math.random() * 4, 0.24, true, 'chunk'); }
  spray(x: number, y: number, dir: number, n: number, c: string[], v = 3): void { n = Math.ceil(n * this.quality); for (let i = 0; i < n; i++) this.add(x, y, dir * v * (0.2 + Math.random()) + (Math.random() - 0.5) * 1.6, -Math.random() * 2.6, 60 + Math.random() * 40, c[(Math.random() * c.length) | 0], 1.4 + Math.random() * 1.8, 0.2, true, 'blood'); }
  stain(s: State, x: number, y: number, c: string, z: number): void { const tx = Math.floor(x / 16), ty = Math.floor(y / 16), k = ty * s.W + tx; if (tx < 0 || ty < 0 || tx >= s.W || ty >= s.H || !SOLID[s.t[k]]) return; let l = this.stains.get(k); if (!l) { if (this.stains.size > 420) this.stains.delete(this.stains.keys().next().value!); this.stains.set(k, (l = [])); } if (l.length < 7) { const w = Math.min(z + 1, 16 - (Math.round(x) - tx * 16)); l.push({ x: Math.round(x), y: Math.round(y), w, h: 1 + (Math.random() * 3 | 0), c }); } }
  scorch(s: State, x: number, y: number, r: number): void { const q = Math.ceil(r / 16) + 1, cx = Math.floor(x / 16), cy = Math.floor(y / 16); for (let j = -q; j <= q; j++) for (let i = -q; i <= q; i++) { const d = Math.hypot((cx + i) * 16 + 8 - x, (cy + j) * 16 + 8 - y), k = (cy + j) * s.W + cx + i; if (d > r + 14 || cx + i < 0 || cy + j < 0 || cx + i >= s.W || cy + j >= s.H || !SOLID[s.t[k]]) continue; if (this.soot.size > 700) this.soot.delete(this.soot.keys().next().value!); this.soot.set(k, Math.min(0.6, (this.soot.get(k) ?? 0) + 0.42 * (1 - d / (r + 20)))); } }
  body(n: string, x: number, y: number, dir: number, how: string, f: boolean, blood: string[]): void {
    if (!hasSprite(n)) return;
    const wild = how === 'blast' || how === 'crush' || how === 'chop', v = how === 'blast' ? 4.6 : how === 'melee' ? 4 : wild ? 2.6 : 2.4;
    const put = (q: Body['q'], k: number) => this.bodies.push({ x: x + (Math.random() - 0.5) * 6, y: y - 4, vx: dir * v * (0.5 + Math.random() * 0.7) + (Math.random() - 0.5) * k, vy: -1.8 - Math.random() * v * 0.9, r: 0, vr: (dir || 1) * (0.1 + Math.random() * 0.22), n, q, f, l: 420 + Math.random() * 120, h: q === WHOLE ? 6 : 3, blood: blood[0], fire: how === 'fire', still: false });
    if (wild && this.quality === 1) for (const q of PIECES) put(q, 5); else put(WHOLE, 1);
    while (this.bodies.length > 46 * this.quality) this.bodies.shift();
  }
  puff(x: number, y: number, n = 1, v = 0.4): void { for (let i = 0; i < n; i++) this.add(x + (Math.random() - 0.5) * 8, y + (Math.random() - 0.5) * 6, (Math.random() - 0.5) * v * 2, -Math.random() * v, 24 + Math.random() * 12, '', 1, -0.004, false, 'smoke'); }
  say(x: number, y: number, s: string, c = '#ffe14a'): void { this.floats.push({ x, y, t: 0, s, c }); if (this.floats.length > 14) this.floats.shift(); }
  kick(v: number, d: number): void { this.shake = Math.min(14, this.shake + v * Math.max(0, 1 - d / 420)); this.rumble = Math.max(this.rumble, Math.min(1, v / 8) * Math.max(0, 1 - d / 300)); }

  event(e: Ev, s: State, cx: number, cy: number, biome: string): void {
    const q0 = Math.hypot(e.x - cx, e.y - cy);
    // Keep the off-screen blast indicator and global announcements, cull distant debris.
    if (q0 > 700 && !['boom', 'won', 'lost', 'goal', 'phase', 'bossin', 'load', 'unlock'].includes(e.e)) return;
    const mine = e.e === 'boom' && Number(e.own) >= 0 && Number(e.own) < 4;
    const d = mine ? Math.min(q0, 290) : q0;
    const dust = THEME_DUST[biome] ?? THEME_DUST.jungle;
    switch (e.e) {
      case 'brk': { const m = Number(e.m), c = MATC[m] ?? dust; for (let i = 0; i < 3; i++) this.add(e.x + (Math.random() - 0.5) * 12, e.y + (Math.random() - 0.5) * 12, (Math.random() - 0.5) * 3, -Math.random() * 3, 50 + Math.random() * 40, c[i % c.length], 2 + Math.random() * 2.5); this.chunks(e.x, e.y, 2, 2.4, c); if (Math.random() < 0.4) this.puff(e.x, e.y); break; }
      case 'chip': this.burst(e.x, e.y, 2, 1.6, MATC[Number(e.m)] ?? dust, 1.6, 24); break;
      case 'spark': case 'ric': this.burst(e.x, e.y, 4, 2.2, ['#fff3a0', '#ff9d2e', '#fff'], 1.3, 12); break;
      case 'ping': case 'clang': case 'parry': this.burst(e.x, e.y, 6, 2.6, ['#fff', '#a8dcf8'], 1.4, 14); break;
      case 'boom': { const r = Number(e.r); this.booms.push({ x: e.x, y: e.y, t: 0, z: r / 34, own: mine ? Number(e.own) : -1 }); this.burst(e.x, e.y, r / 3.4, 3.6, ['#ffe14a', '#ff9d2e', '#fff3a0', '#c4462e'], 2, 34); this.embers(e.x, e.y, r / 3, 1.4 + r / 22); this.smoke(e.x, e.y, r / 7, r * 1.1, 0.8 + r / 40); if (r > 26) { this.rings.push({ x: e.x, y: e.y, t: 0, r: r * 2.1, c: '#fff3d0' }); this.chunks(e.x, e.y, r / 7, 2 + r / 18, dust); for (let i = 0; i < 3; i++) this.booms.push({ x: e.x + (Math.random() - 0.5) * r * 1.3, y: e.y + (Math.random() - 0.5) * r, t: -3 - i * 3, z: r / 70 }); } this.scorch(s, e.x, e.y, r); { const q = q0 || 1; this.punch(((cx - e.x) / q) * r / 9, ((cy - e.y) / q) * r / 9, d); } this.kick(r / 5.5, d); if (r > 40 && d < 260) this.flash = Math.max(this.flash, 0.25); break; }
      case 'gib': case 'shatter': {
        const ice = e.e === 'shatter', k = String(e.k), D = ENEMIES[k], dir = Number(e.d) || 0, n = 6 + (D ? D.w / 3 : 0);
        if (ice) { this.burst(e.x, e.y, 14, 3, ['#dff4ff', '#a4d8f4', '#fff'], 3, 50); break; }
        if (D?.mech) { this.burst(e.x, e.y, 14, 3.4, ['#7a86a4', '#aab4c8', '#ffd23f', '#2a3042'], 3, 70, 1); break; }
        const bug = ['crawler', 'spitter', 'nest', 'mite', 'leech', 'burrow'].includes(k);
        const how = String(e.ty ?? 'bullet'), wet = bug ? GOO : RED;
        this.spray(e.x, e.y, dir, n * 2, wet, how === 'blast' ? 5 : 3.4); this.burst(e.x, e.y, n * 0.7, 2.8, wet, 2.4, 60, 1); this.punch(-dir * 1.6, 0, d);
        if (how !== 'acid') this.body(enemyFrame(k, 6), e.x, e.y + 8, dir, how, dir > 0, wet);
        // Office workers burst into paperwork.
        if (!bug) for (let i = 0; i < 7; i++) this.add(e.x, e.y - 4, dir * 1.6 + (Math.random() - 0.5) * 4, -2 - Math.random() * 3, 110 + Math.random() * 60, '#f6f3ea', 4, 0.05, true, 'paper');
        break;
      }
      case 'bossdie': this.kick(14, 0); this.flash = 0.8; this.burst(e.x, e.y, 60, 6, ['#ffe14a', '#ff9d2e', '#7a86a4', '#fff'], 4, 110, 2); this.big(`${ENEMIES[String(e.k)].name} DISMANTLED`, ''); break;
      case 'hit': { const k = String(e.k), D = ENEMIES[k]; this.burst(e.x, e.y, 4, 2.2, ['#fff', '#ffd1a0'], 1.8, 12); if (!D?.mech) this.spray(e.x, e.y, Number(e.d) || 0, 4, D?.fear || D?.light ? RED : GOO, 2.6); break; }
      case 'creak': if (e.tip) this.big2(e.x, e.y - 14, 'TIMBER!', '#ffe14a'); else this.say(e.x,e.y-12,'FALLING  '+e.n,'#ffb13d'); this.puff(e.x,e.y,7,3); this.kick(e.tip ? 2 : 3,d); break;
      case 'crash': { const n = Number(e.n), v = Number(e.v); this.smoke(e.x, e.y, Math.min(26, 4 + n / 3), Math.min(150, 30 + n * 1.6), 1.5); this.chunks(e.x, e.y, Math.min(20, n / 3), 4, dust); this.kick(Math.min(13, 3 + n / 9), d); this.punch(0, Math.min(8, 2 + v), d); this.rings.push({ x: e.x, y: e.y, t: 0, r: Math.min(110, 30 + n), c: '#e8d8c0' }); break; }
      case 'panic': if (this.floats.filter((q) => q.t < 40 && Math.abs(q.x - e.x) < 90 && Math.abs(q.y - e.y) < 24).length) break; this.say(e.x, e.y, ['AAAH!', 'NOPE!', 'RUN!', 'I QUIT!', 'HELP!', 'NOT PAID ENOUGH!'][(Math.random() * 6) | 0], '#fff3e0'); break;
      case 'trip': this.puff(e.x, e.y, 3, 0.8); break;
      case 'smack': this.burst(e.x, e.y, 9, 3, ['#fff', '#ffe14a'], 2.2, 14); this.puff(e.x, e.y, 2, 0.8); this.kick(3, d); break;
      case 'whack': { const f = Number(e.d); this.burst(e.x, e.y, 10, 3.4, ['#fff', '#fff3a0', '#ffb13d'], 2.4, 12); this.rings.push({ x: e.x, y: e.y, t: 6, r: 26, c: '#ffffff' }); this.punch(f * 3, 0, d); this.kick(2.6, d); break; }
      case 'grab': this.puff(e.x, e.y, 2); break;
      case 'throw': this.puff(e.x, e.y, 3, 0.8); this.punch(-Number(e.d) * 2, 0, d); break;
      case 'snap': this.burst(e.x, e.y, 6, 2.2, ['#c8b48a', '#fff3a0'], 1.6, 24); this.say(e.x, e.y - 8, 'SNAP', '#ffe14a'); break;
      case 'hiss': this.say(e.x, e.y - 34, 'RUN!', '#ff7568'); this.burst(e.x, e.y - 24, 10, 2.4, ['#ffffff', '#ffd08a'], 2, 24, 1); break;
      case 'sleep': this.say(e.x, e.y, 'ZZZ', '#a8e4ff'); break;
      case 'gale': for (let i = 0; i < 14; i++) this.add(e.x + Math.random() * 14 * Number(e.d), e.y + (Math.random() - 0.5) * 26, Number(e.d) * (4 + Math.random() * 3), (Math.random() - 0.5) * 0.6, 14, '#e8f4ffaa', 3, 0, false); break;
      case 'pdie': this.say(e.x,e.y-20,'P'+(Number(e.slot)+1)+'  '+String(e.ty).toUpperCase(),'#ff7568'); this.burst(e.x, e.y, 20, 3.6, ['#e5383b', '#ff9d2e', '#fff3a0'], 2.6, 70, 1); this.add(e.x, e.y - 10, (Number(e.d) || 1) * 1.6, -4.4, 130, '', 1, 0.16, true, 'helmet'); this.spray(e.x, e.y, Number(e.d) || 0, 22, RED, 4); this.body(`h/${e.h}/16`, e.x, e.y + 8, Number(e.d) || 0, String(e.ty), (Number(e.d) || 1) > 0, RED); this.kick(7, d); break;
      case 'shot': { const f = Number(e.d) || 1, k = String(e.k), jet = ['beam', 'flame', 'frost', 'acid'].includes(k), big = ['shotgun', 'rail', 'rocket', 'hammer', 'thump'].includes(k); if (!jet) this.add(e.x - f * 8, e.y, -f * (0.8 + Math.random() * 1.2), -2 - Math.random() * 1.4, 110, big ? '#e5383b' : '#ffd23f', 2, 0.2, true, 'shell'); this.add(e.x + f * 6, e.y, 0, 0, 4, '', big ? 1.9 : 1.2, 0, false, f > 0 ? 'muzzle' : 'muzzleL'); if (!jet) { this.burst(e.x + f * 8, e.y, big ? 6 : 2, 2, ['#fff3a0', '#ff9d2e'], 1.4, 9); this.punch(-f * (big ? 3.4 : 0.9), 0, d); } if (big) { this.kick(2.2, d); this.puff(e.x + f * 10, e.y, 3, 0.8); } break; }
      case 'eshot': this.add(e.x, e.y, 0, 0, 4, '', 1, 0, false, Number(e.d) < 0 ? 'muzzleL' : 'muzzle'); break;
      case 'tell': case 'btell': if(e.e==='btell')this.bannerT=0; this.rings.push({ x: e.x, y: e.y, t: 0, r: e.e === 'btell' ? 30 : 9, c: '#fff3a0' }); break;
      case 'alert': this.floats.push({ x: e.x, y: e.y - 4, t: 0, s: '!', c: '#ff4060' }); break;
      case 'swing': this.slashes.push({ x: e.x, y: e.y, t: 0, d: Number(e.d), v: Number(e.v) }); break;
      case 'arc': this.arcs.push({ x: e.x, y: e.y, x2: Number(e.x2), y2: Number(e.y2), t: 0, c: '#9ff3ff' }); break;
      case 'emp': this.rings.push({ x: e.x, y: e.y, t: 0, r: Number(e.r), c: '#9ff3ff' }); this.flash = 0.3; for (let i = 0; i < 8; i++) { const a = Math.random() * 6.28; this.arcs.push({ x: e.x, y: e.y, x2: e.x + Math.cos(a) * 110, y2: e.y + Math.sin(a) * 110, t: 0, c: '#9ff3ff' }); } break;
      case 'warp': case 'cloak': case 'rush': case 'dome': this.rings.push({ x: e.x, y: e.y, t: 0, r: 70, c: e.e === 'cloak' ? '#b48cff' : '#7dff8a' }); break;
      case 'tele': case 'spawn': case 'board': this.burst(e.x, e.y, 12, 2, e.e === 'tele' ? ['#9a5cff', '#d8b8ff'] : ['#fff3a0', '#ff9d2e'], 2, 26); this.rings.push({ x: e.x, y: e.y, t: 0, r: 22, c: '#fff3a0' }); break;
      case 'quake': this.kick(9, d); for (let i = -6; i <= 6; i++) this.add(e.x + i * 8, e.y - 2, i * 0.25, -1.4 - Math.random() * 2, 40, dust[Math.abs(i) % dust.length], 3); break;
      case 'land': { const n = Number(e.n); this.kick(Math.min(9, 1 + n / 14), d); for (let i = 0; i < Math.min(14, n); i++) this.puff(e.x + (Math.random() - 0.5) * Math.min(120, n * 5), e.y, 1, 0.8); break; }
      case 'thud': if (Number(e.v) > 4) this.puff(e.x, e.y, 2); break;
      case 'jump': case 'wjump': this.puff(e.x, e.y); break;
      case 'djump': this.puff(e.x, e.y, 5, 0.9); this.rings.push({ x: e.x, y: e.y - 2, t: 4, r: 18, c: '#fff3d0' }); break;
      case 'climb': this.burst(e.x, e.y, 2, 0.9, dust, 1.4, 16); break;
      case 'dash': for (let i = 0; i < 5; i++) this.add(e.x - Number(e.d) * i * 6, e.y, 0, 0, 14, '#b48cff88', 6, 0, false); break;
      case 'jet': this.add(e.x, e.y + 4, (Math.random() - 0.5), 2, 14, Math.random() < 0.5 ? '#ffe14a' : '#ff7a3c', 3, 0, false); break;
      case 'gust': for (let i = 0; i < 2; i++) this.add(e.x + (Math.random() - 0.5) * 22, e.y, 0, -4 - Math.random() * 2, 24, '#d8f4ff66', 2, 0, false); break;
      case 'dig': this.burst(e.x, e.y, 4, 2, dust, 2.4, 26, 1); break;
      case 'burst': this.burst(e.x, e.y, 18, 4, dust, 3, 50, 2); this.kick(4, d); break;
      case 'grap': this.arcs.push({ x: e.x, y: e.y, x2: Number(e.x2), y2: Number(e.y2), t: -8, c: '#c8b48a' }); break;
      case 'rescue': this.say(e.x, e.y - 14, 'P'+(Number(e.slot)+1)+'  '+String(e.s), '#7dff8a'); this.burst(e.x, e.y, 14, 2.4, ['#7dff8a', '#fff3a0'], 2, 40, 1); break;
      case 'swap': { const h = HEROES.find((q) => q.id === e.h); if (h) this.say(e.x, e.y - 24, h.name.toUpperCase(), h.color); this.rings.push({ x: e.x, y: e.y, t: 0, r: 26, c: h?.color ?? '#fff' }); break; }
      case 'get': { const k = String(e.s); this.say(e.x, e.y, (POWERS[k]?.name ?? WEAPONS[k]?.name ?? PERKS[k]?.name ?? k).toUpperCase()); break; }
      case 'cp': this.say(e.x, e.y - 20, 'CHECKPOINT', '#ff9d2e'); break;
      case 'key': this.say(e.x, e.y - 10, 'KEYCARD', '#3fd6c0'); break;
      case 'guardbreak': this.say(e.x, e.y - 12, 'GUARD BROKEN', '#6fe3ff'); break;
      case 'variant':this.say(e.x,e.y-10,String(e.s),'#9effda');break;
      case 'planted': this.say(e.x, e.y - 20, 'CHARGE SET', '#ff9d2e'); this.kick(5, d); break;
      case 'heal': this.say(e.x, e.y, '+', '#46c46a'); break;
      case 'taunt': { const h = HEROES.find((q) => q.id === e.h); if (h) this.say(e.x, e.y, h.quote, '#fff3e0'); break; }
      case 'bossin': this.big(ENEMIES[String(e.k)].name, ENEMIES[String(e.k)].intro ?? ''); this.kick(6, 0); break;
      case 'phase': this.kick(7, 0); this.rings.push({ x: e.x, y: e.y, t: 0, r: 120, c: '#ff4060' }); break;
      case 'goal': this.big('JOB DONE', 'GET TO THE DROPSHIP'); break;
      case 'lost': this.big('CREW DOWN', s.cp>=0?'Back to the last flag':'Restarting from the start'); break;
      case 'stomp': this.kick(2, d); this.burst(e.x, e.y, 6, 2, ['#fff'], 1.6, 14); break;
      case 'jumpfx': break;
    }
    void s;
  }
  big2(x: number, y: number, s: string, c: string): void { this.floats.push({ x, y, t: 0, s, c, z: 2 }); }
  big(a: string, b: string): void { this.banner = a; this.sub = b; this.bannerT = 150; }
  update(s: State): void {
    for(const m of this.splitMotion){m.shake*=0.86;m.kx*=0.78;m.ky*=0.78;m.rumble*=0.85;}
    this.shake *= 0.86; this.kx *= 0.78; this.ky *= 0.78; this.flash *= 0.84; this.rumble *= 0.85; if (this.bannerT > 0) this.bannerT--;
    let n = 0; for (const p of this.bits) { p.l--; if (p.l <= 0) continue; p.vy += p.g; p.vx *= p.s === 'paper' ? 0.95 : 0.99; if (p.s === 'paper') { p.vy = Math.min(p.vy, 0.9); p.vx += Math.sin(p.l * 0.13 + p.r) * 0.09; } p.r += p.vr; const nx = p.x + p.vx, ny = p.y + p.vy; if (p.b && solidPx(s, nx, ny)) { if (p.s === 'blood') { this.stain(s, nx, ny, p.c, Math.round(p.z)); p.l = 0; continue; } if (solidPx(s, p.x, ny)) { p.vy *= -0.35; p.vx *= 0.7; p.vr *= 0.5; } else p.vx *= -0.5; } else { p.x = nx; p.y = ny; } this.bits[n++] = p; } this.bits.length = n;
    for (const b of this.bodies) {
      b.l--; if (b.still && solidPx(s, b.x, b.y + 2)) continue;
      b.still = false; b.vy = Math.min(b.vy + 0.24, 7); b.r += b.vr; const nx = b.x + b.vx, ny = b.y + b.vy;
      if (solidPx(s, nx, b.y - 2)) { if (Math.abs(b.vx) > 2) this.stain(s, nx + Math.sign(b.vx) * 2, b.y - 3, b.blood, 2); b.vx *= -0.4; } else b.x = nx;
      if (solidPx(s, b.x, ny)) { if (b.vy > 2) { this.stain(s, b.x, ny + 1, b.blood, 4); this.puff(b.x, b.y, 1); } b.vy = b.vy > 1.6 ? -b.vy * 0.36 : 0; b.vx *= 0.72; b.vr *= 0.5; if (Math.abs(b.vx) < 0.12 && !b.vy) { b.still = true; b.r = Math.round(b.r / Math.PI - 0.5) * Math.PI + Math.PI / 2; } } else b.y = ny;
      if (b.fire && b.l % 5 === 0 && b.l > 240) this.add(b.x, b.y - 4, 0, -0.6, 16, Math.random() < 0.5 ? '#ff9d2e' : '#ffe14a', 3, 0, false);
      if (b.y > s.H * 16 + 40) b.l = 0;
    }
    this.bodies = this.bodies.filter((b) => b.l > 0);
    this.booms = this.booms.filter((b) => ++b.t < 24); this.floats = this.floats.filter((f) => ++f.t < (f.s.length > 12 ? 110 : 60)); this.arcs = this.arcs.filter((a) => ++a.t < 8); this.slashes = this.slashes.filter((q) => ++q.t < 9); this.rings = this.rings.filter((r) => ++r.t < 18);
  }
  /** Stains and soot lie on the ground, under everyone. */
  under(c: CanvasRenderingContext2D, s: State, ox: number, oy: number, w: number, h: number): void {
    for (const [k, v] of this.soot) { const x = (k % s.W) * 16 - ox, y = Math.floor(k / s.W) * 16 - oy; if (!SOLID[s.t[k]]) { this.soot.delete(k); continue; } if (x < -16 || y < -16 || x > w || y > h) continue; c.fillStyle = `rgba(16,10,20,${v})`; c.fillRect(x, y, 16, 16); }
    for (const [k, l] of this.stains) { if (!SOLID[s.t[k]]) { this.stains.delete(k); continue; } const x = (k % s.W) * 16 - ox, y = Math.floor(k / s.W) * 16 - oy; if (x < -16 || y < -16 || x > w || y > h) continue; for (const q of l) { c.fillStyle = q.c; c.fillRect(q.x - ox, q.y - oy, q.w, q.h); } }
    for (const b of this.bodies) { if (b.l < 40 && b.l & 2) continue; const x = b.x - ox, y = b.y - oy; if (x < -30 || y < -30 || x > w + 30 || y > h + 30) continue; sprPart(c, b.n, b.q, x, y - b.h, b.r, b.f); }
  }
  draw(c: CanvasRenderingContext2D, ox: number, oy: number): void {
    for (const p of this.bits) {
      const x = p.x - ox, y = p.y - oy;
      if (p.s === 'smoke') spr(c, `fx/smoke/${Math.min(4, ((1 - p.l / p.m) * 5) | 0)}`, x - 10, y - 10);
      else if (p.s === 'fog') { const t = 1 - p.l / p.m; c.globalAlpha = 0.75 * (1 - t * t); sprAt(c, `fx/smoke/${Math.min(3, 1 + ((t * 3) | 0))}`, x, y, p.r, p.z * (0.7 + t), p.z * (0.7 + t)); c.globalAlpha = 1; }
      else if (p.s === 'muzzle' || p.s === 'muzzleL') { const f = p.s === 'muzzle' ? 1 : -1, z = p.z * (0.6 + 0.4 * (p.l / p.m)), R = (dx: number, dy: number, w: number, h: number, k: string) => { c.fillStyle = k; c.fillRect(Math.round(x + (f > 0 ? dx * z : -(dx + w) * z)), Math.round(y + dy * z), Math.round(w * z), Math.round(h * z)); }; R(0, -5, 7, 10, '#ff9d2e'); R(3, -3, 12, 6, '#ffe14a'); R(0, -7, 3, 14, '#ffe14a'); R(0, -2, 9, 4, '#ffffff'); }
      else if (p.s === 'chunk') { const z = Math.round(p.z * Math.min(1, p.l / 14)); c.save(); c.translate(Math.round(x), Math.round(y)); c.rotate(p.r); c.fillStyle = '#17111f'; c.fillRect(-z / 2 - 1, -z / 2 - 1, z + 2, z + 2); c.fillStyle = p.c; c.fillRect(-z / 2, -z / 2, z, z); c.restore(); }
      else if (p.s === 'shell') { c.fillStyle = p.c; if (Math.cos(p.r) > 0) c.fillRect(Math.round(x), Math.round(y), 3, 1); else c.fillRect(Math.round(x), Math.round(y), 1, 3); }
      else if (p.s === 'ember') { c.fillStyle = p.l & 4 ? p.c : '#ff7a3c'; c.fillRect(Math.round(x), Math.round(y), p.l > 20 ? 2 : 1, p.l > 20 ? 2 : 1); }
      else if (p.s === 'helmet') sprAt(c, 'i/shield', x, y, p.r);
      else if (p.s === 'paper') { const w = Math.abs(Math.cos(p.r + p.l * 0.1)) * 4 + 1; c.fillStyle = w > 3 ? '#f6f3ea' : '#c8ccd8'; c.fillRect(Math.round(x), Math.round(y), Math.round(w), 4); }
      else { const z = Math.max(1, Math.round(p.z * Math.min(1, p.l / 14))); c.fillStyle = p.c; c.fillRect(Math.round(x), Math.round(y), z, z); }
    }
    for (const b of this.booms) if (b.t >= 0) sprAt(c, `fx/boom/${Math.min(7, (b.t / 3) | 0)}`, b.x - ox, b.y - oy, 0, b.z, b.z);
    for (const q of this.slashes) { const f = Math.min(2, (q.t / 3) | 0); if (q.d < 0 && q.v === 0) spr(c, `fx/slash0/${f}`, q.x - ox - 26, q.y - oy - 20, true); else spr(c, `fx/slash${q.v}/${f}`, q.x - ox - (q.v ? 20 : 14), q.y - oy - 20 + (q.v === 1 ? -4 : q.v === 2 ? 6 : 0)); }
    c.lineWidth = 2; for (const a of this.arcs) { c.strokeStyle = a.c; c.beginPath(); let x = a.x - ox, y = a.y - oy; c.moveTo(x, y); if (a.t >= 0) for (let i = 1; i < 5; i++) { x = a.x + ((a.x2 - a.x) * i) / 5 - ox + (Math.random() - 0.5) * 12; y = a.y + ((a.y2 - a.y) * i) / 5 - oy + (Math.random() - 0.5) * 12; c.lineTo(x, y); } c.lineTo(a.x2 - ox, a.y2 - oy); c.stroke(); }
    for (const r of this.rings) { c.globalAlpha = 1 - r.t / 18; c.strokeStyle = r.c; c.lineWidth = 3 - r.t / 9; c.beginPath(); c.arc(r.x - ox, r.y - oy, r.r * Math.sqrt(r.t / 18), 0, 6.283); c.stroke(); } c.globalAlpha = 1;
    for (const f of this.floats) { const long = f.s.length > 14; text(c, f.s, f.x - ox, f.y - oy - Math.min(16, f.t * 0.6), f.c, f.z ?? (f.s === '!' ? 2 : 1), 0.5); void long; }
  }
}
