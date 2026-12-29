// Cosmetic particles, floating text, screen shake. Fed by simulation events, never read by the simulation.
import { spr, sprAt, text } from './assets.ts';
import type { State, Ev } from '../sim/state.ts';
import { solidPx } from '../sim/world.ts';
import { ENEMIES } from '../content/enemies.ts';
import { HEROES, PERKS } from '../content/heroes.ts';
import { POWERS, WEAPONS } from '../content/weapons.ts';
import { THEME_DUST } from './theme.ts';

interface Bit { x: number; y: number; vx: number; vy: number; l: number; m: number; c: string; z: number; g: number; b: boolean; s: string; r: number; vr: number }
interface Boom { x: number; y: number; t: number; z: number }
interface Float { x: number; y: number; t: number; s: string; c: string }
interface Arc { x: number; y: number; x2: number; y2: number; t: number; c: string }
const MATC: Record<number, string[]> = { 2: ['#8a8498', '#5a5468'], 3: ['#b0563e', '#7a3a2c'], 4: ['#aab4c8', '#66718e'], 6: ['#b07a44', '#7a5028'], 7: ['#c98f4e', '#7a5028'], 8: ['#c98f4e'], 9: ['#c98f4e', '#7a5028'], 10: ['#dff4ff', '#a4d8f4'], 11: ['#eac678', '#c9a45a'], 12: ['#dff4ff', '#9fdcf0'], 13: ['#d8362e', '#f6f3ea'], 14: ['#aab4c8'], 17: ['#4a5268'], 18: ['#4a5268'], 19: ['#e0609a', '#ffe9f2'], 20: ['#b0506e', '#7a2a48'], 21: ['#2e2836', '#5a4a78'], 23: ['#7a86a4'], 24: ['#a8aaba', '#6a6c7c'] };
export class Fx {
  bits: Bit[] = []; booms: Boom[] = []; floats: Float[] = []; arcs: Arc[] = []; slashes: { x: number; y: number; t: number; d: number; v: number }[] = []; rings: { x: number; y: number; t: number; r: number; c: string }[] = [];
  shake = 0; flash = 0; banner = ''; bannerT = 0; sub = ''; quality = 1; shakeScale = 1; rumble = 0;
  add(x: number, y: number, vx: number, vy: number, l: number, c: string, z = 2, g = 0.18, b = true, s = ''): void { if (this.bits.length > 900 * this.quality) this.bits.splice(0, 40); this.bits.push({ x, y, vx, vy, l, m: l, c, z, g, b, s, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4 }); }
  burst(x: number, y: number, n: number, v: number, c: string[], z = 2, l = 40, up = 0): void { n = Math.ceil(n * this.quality); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, q = v * (0.3 + Math.random() * 0.7); this.add(x, y, Math.cos(a) * q, Math.sin(a) * q - up, l * (0.5 + Math.random() * 0.6), c[(Math.random() * c.length) | 0], z * (0.6 + Math.random() * 0.8)); } }
  puff(x: number, y: number, n = 1, v = 0.4): void { for (let i = 0; i < n; i++) this.add(x + (Math.random() - 0.5) * 8, y + (Math.random() - 0.5) * 6, (Math.random() - 0.5) * v * 2, -Math.random() * v, 24 + Math.random() * 12, '', 1, -0.004, false, 'smoke'); }
  say(x: number, y: number, s: string, c = '#ffe14a'): void { this.floats.push({ x, y, t: 0, s, c }); if (this.floats.length > 14) this.floats.shift(); }
  kick(v: number, d: number): void { this.shake = Math.min(14, this.shake + v * Math.max(0, 1 - d / 420)); this.rumble = Math.max(this.rumble, Math.min(1, v / 8) * Math.max(0, 1 - d / 300)); }

  event(e: Ev, s: State, cx: number, cy: number, biome: string): void {
    const d = Math.hypot(e.x - cx, e.y - cy), far = d > 700; if (far && !['won', 'lost', 'goal', 'phase', 'bossin', 'load', 'unlock'].includes(e.e)) return;
    const dust = THEME_DUST[biome] ?? THEME_DUST.jungle;
    switch (e.e) {
      case 'brk': { const m = Number(e.m), c = MATC[m] ?? dust; for (let i = 0; i < 5; i++) this.add(e.x + (Math.random() - 0.5) * 12, e.y + (Math.random() - 0.5) * 12, (Math.random() - 0.5) * 3, -Math.random() * 3, 50 + Math.random() * 40, c[i % c.length], 2 + Math.random() * 2.5); if (Math.random() < 0.35) this.puff(e.x, e.y); break; }
      case 'chip': this.burst(e.x, e.y, 2, 1.6, MATC[Number(e.m)] ?? dust, 1.6, 24); break;
      case 'spark': case 'ric': this.burst(e.x, e.y, 4, 2.2, ['#fff3a0', '#ff9d2e', '#fff'], 1.3, 12); break;
      case 'ping': case 'clang': case 'parry': this.burst(e.x, e.y, 6, 2.6, ['#fff', '#a8dcf8'], 1.4, 14); break;
      case 'boom': { const r = Number(e.r); this.booms.push({ x: e.x, y: e.y, t: 0, z: r / 34 }); this.burst(e.x, e.y, r / 3.4, 3.6, ['#ffe14a', '#ff9d2e', '#fff3a0', '#c4462e'], 2, 34); this.puff(e.x, e.y, Math.ceil(r / 14), 1); this.kick(r / 7, d); if (r > 40 && d < 260) this.flash = Math.max(this.flash, 0.25); break; }
      case 'gib': case 'shatter': {
        const ice = e.e === 'shatter', k = String(e.k), D = ENEMIES[k], dir = Number(e.d) || 0, n = 6 + (D ? D.w / 3 : 0);
        if (ice) { this.burst(e.x, e.y, 14, 3, ['#dff4ff', '#a4d8f4', '#fff'], 3, 50); break; }
        if (D?.mech) { this.burst(e.x, e.y, 14, 3.4, ['#7a86a4', '#aab4c8', '#ffd23f', '#2a3042'], 3, 70, 1); break; }
        const bug = ['crawler', 'spitter', 'nest', 'mite', 'leech', 'burrow'].includes(k);
        this.burst(e.x, e.y, n, 2.8, bug ? ['#9be04a', '#c8ff5a', '#5a8a3a'] : ['#e5383b', '#b52a30'], 2.4, 60, 1);
        // Office workers burst into paperwork.
        if (!bug) for (let i = 0; i < 7; i++) this.add(e.x, e.y - 4, dir * 1.6 + (Math.random() - 0.5) * 4, -2 - Math.random() * 3, 110 + Math.random() * 60, '#f6f3ea', 4, 0.05, true, 'paper');
        break;
      }
      case 'bossdie': this.kick(14, 0); this.flash = 0.8; this.burst(e.x, e.y, 60, 6, ['#ffe14a', '#ff9d2e', '#7a86a4', '#fff'], 4, 110, 2); this.big(`${ENEMIES[String(e.k)].name} DISMANTLED`, ''); break;
      case 'hit': this.burst(e.x, e.y, 3, 2, ['#fff', '#ffd1a0'], 1.6, 14); break;
      case 'creak': this.say(e.x,e.y-12,'FALLING  '+e.n,'#ffb13d'); this.puff(e.x,e.y,7,3); this.kick(3,d); break;
      case 'pdie': this.say(e.x,e.y-20,'P'+(Number(e.slot)+1)+'  '+String(e.ty).toUpperCase(),'#ff7568'); this.burst(e.x, e.y, 20, 3.6, ['#e5383b', '#ff9d2e', '#fff3a0'], 2.6, 70, 1); this.add(e.x, e.y - 10, (Number(e.d) || 1) * 1.6, -4.4, 130, '', 1, 0.16, true, 'helmet'); this.kick(5, d); break;
      case 'shot': { const f = Number(e.d); if (!['beam', 'flame', 'frost', 'acid'].includes(String(e.k))) this.add(e.x - f * 6, e.y, -f * (0.6 + Math.random()), -1.6 - Math.random(), 40, '#ffd23f', 1.4); this.add(e.x + f * 4, e.y, 0, 0, 3, '', 1, 0, false, 'muzzle'); if (['shotgun', 'rail', 'rocket', 'hammer', 'thump'].includes(String(e.k))) this.kick(1.6, d); break; }
      case 'eshot': this.add(e.x, e.y, 0, 0, 3, '', 1, 0, false, 'muzzle'); break;
      case 'tell': case 'btell': this.rings.push({ x: e.x, y: e.y, t: 0, r: e.e === 'btell' ? 30 : 9, c: '#fff3a0' }); break;
      case 'alert': this.floats.push({ x: e.x, y: e.y - 4, t: 0, s: '!', c: '#ff4060' }); break;
      case 'swing': this.slashes.push({ x: e.x, y: e.y, t: 0, d: Number(e.d), v: Number(e.v) }); break;
      case 'arc': this.arcs.push({ x: e.x, y: e.y, x2: Number(e.x2), y2: Number(e.y2), t: 0, c: '#9ff3ff' }); break;
      case 'emp': this.rings.push({ x: e.x, y: e.y, t: 0, r: Number(e.r), c: '#9ff3ff' }); this.flash = 0.3; for (let i = 0; i < 8; i++) { const a = Math.random() * 6.28; this.arcs.push({ x: e.x, y: e.y, x2: e.x + Math.cos(a) * 110, y2: e.y + Math.sin(a) * 110, t: 0, c: '#9ff3ff' }); } break;
      case 'warp': case 'cloak': case 'rush': case 'dome': this.rings.push({ x: e.x, y: e.y, t: 0, r: 70, c: e.e === 'cloak' ? '#b48cff' : '#7dff8a' }); break;
      case 'tele': case 'spawn': case 'board': this.burst(e.x, e.y, 12, 2, e.e === 'tele' ? ['#9a5cff', '#d8b8ff'] : ['#fff3a0', '#ff9d2e'], 2, 26); this.rings.push({ x: e.x, y: e.y, t: 0, r: 22, c: '#fff3a0' }); break;
      case 'quake': this.kick(9, d); for (let i = -6; i <= 6; i++) this.add(e.x + i * 8, e.y - 2, i * 0.25, -1.4 - Math.random() * 2, 40, dust[Math.abs(i) % dust.length], 3); break;
      case 'land': { const n = Number(e.n); this.kick(Math.min(9, 1 + n / 14), d); for (let i = 0; i < Math.min(14, n); i++) this.puff(e.x + (Math.random() - 0.5) * Math.min(120, n * 5), e.y, 1, 0.8); break; }
      case 'thud': if (Number(e.v) > 4) this.puff(e.x, e.y, 2); break;
      case 'jump': case 'wjump': case 'djump': this.puff(e.x, e.y); break;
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
  big(a: string, b: string): void { this.banner = a; this.sub = b; this.bannerT = 150; }
  update(s: State): void {
    this.shake *= 0.86; this.flash *= 0.84; this.rumble *= 0.85; if (this.bannerT > 0) this.bannerT--;
    let n = 0; for (const p of this.bits) { p.l--; if (p.l <= 0) continue; p.vy += p.g; p.vx *= p.s === 'paper' ? 0.95 : 0.99; if (p.s === 'paper') { p.vy = Math.min(p.vy, 0.9); p.vx += Math.sin(p.l * 0.13 + p.r) * 0.09; } p.r += p.vr; const nx = p.x + p.vx, ny = p.y + p.vy; if (p.b && solidPx(s, nx, ny)) { if (solidPx(s, p.x, ny)) { p.vy *= -0.35; p.vx *= 0.7; p.vr *= 0.5; } else p.vx *= -0.5; } else { p.x = nx; p.y = ny; } this.bits[n++] = p; } this.bits.length = n;
    this.booms = this.booms.filter((b) => ++b.t < 24); this.floats = this.floats.filter((f) => ++f.t < (f.s.length > 12 ? 110 : 60)); this.arcs = this.arcs.filter((a) => ++a.t < 8); this.slashes = this.slashes.filter((q) => ++q.t < 9); this.rings = this.rings.filter((r) => ++r.t < 18);
  }
  draw(c: CanvasRenderingContext2D, ox: number, oy: number): void {
    for (const p of this.bits) {
      const x = p.x - ox, y = p.y - oy;
      if (p.s === 'smoke') spr(c, `fx/smoke/${Math.min(4, ((1 - p.l / p.m) * 5) | 0)}`, x - 10, y - 10);
      else if (p.s === 'muzzle') { c.fillStyle = '#fff3a0'; c.fillRect(Math.round(x - 4), Math.round(y - 3), 8, 6); c.fillStyle = '#ffffff'; c.fillRect(Math.round(x - 2), Math.round(y - 2), 5, 4); }
      else if (p.s === 'helmet') sprAt(c, 'i/shield', x, y, p.r);
      else if (p.s === 'paper') { const w = Math.abs(Math.cos(p.r + p.l * 0.1)) * 4 + 1; c.fillStyle = w > 3 ? '#f6f3ea' : '#c8ccd8'; c.fillRect(Math.round(x), Math.round(y), Math.round(w), 4); }
      else { const z = Math.max(1, Math.round(p.z * Math.min(1, p.l / 14))); c.fillStyle = p.c; c.fillRect(Math.round(x), Math.round(y), z, z); }
    }
    for (const b of this.booms) sprAt(c, `fx/boom/${Math.min(7, (b.t / 3) | 0)}`, b.x - ox, b.y - oy, 0, b.z, b.z);
    for (const q of this.slashes) { const f = Math.min(2, (q.t / 3) | 0); if (q.d < 0 && q.v === 0) spr(c, `fx/slash0/${f}`, q.x - ox - 26, q.y - oy - 20, true); else spr(c, `fx/slash${q.v}/${f}`, q.x - ox - (q.v ? 20 : 14), q.y - oy - 20 + (q.v === 1 ? -4 : q.v === 2 ? 6 : 0)); }
    c.lineWidth = 2; for (const a of this.arcs) { c.strokeStyle = a.c; c.beginPath(); let x = a.x - ox, y = a.y - oy; c.moveTo(x, y); if (a.t >= 0) for (let i = 1; i < 5; i++) { x = a.x + ((a.x2 - a.x) * i) / 5 - ox + (Math.random() - 0.5) * 12; y = a.y + ((a.y2 - a.y) * i) / 5 - oy + (Math.random() - 0.5) * 12; c.lineTo(x, y); } c.lineTo(a.x2 - ox, a.y2 - oy); c.stroke(); }
    for (const r of this.rings) { c.globalAlpha = 1 - r.t / 18; c.strokeStyle = r.c; c.lineWidth = 3 - r.t / 9; c.beginPath(); c.arc(r.x - ox, r.y - oy, r.r * Math.sqrt(r.t / 18), 0, 6.283); c.stroke(); } c.globalAlpha = 1;
    for (const f of this.floats) { const long = f.s.length > 14; text(c, f.s, f.x - ox, f.y - oy - Math.min(16, f.t * 0.6), f.c, f.s === '!' ? 2 : 1, 0.5); void long; }
  }
}
