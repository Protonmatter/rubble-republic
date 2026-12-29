// Terrain tiles, wall tiles, parallax backdrops, the bitmap font and the logo.
import { Px, dk, lt, loopNoise, mix, rng } from './px.ts';
export const BIOMES = ['jungle', 'city', 'desert', 'ice', 'bio', 'hq', 'hub'] as const;
interface Theme { dirt: string; rock: string; cap: string; cap2: string; sky: [string, string, string]; far: string; mid: string; near: string }
export const THEME: Record<string, Theme> = {
  jungle: { dirt: '#8a5a3c', rock: '#6a6478', cap: '#6cc04a', cap2: '#3d8a3a', sky: ['#2b3a67', '#e8845a', '#ffd08a'], far: '#5a4a70', mid: '#3a4a58', near: '#24383c' },
  city: { dirt: '#6b6476', rock: '#565a70', cap: '#a8b0c4', cap2: '#7a8298', sky: ['#1b1e3c', '#4a3a72', '#c8607a'], far: '#3a3560', mid: '#2a2a4a', near: '#1c1d36' },
  desert: { dirt: '#c08a4e', rock: '#94684a', cap: '#f0cc7a', cap2: '#d8a455', sky: ['#3a6aa0', '#f0b878', '#ffe9b0'], far: '#c88a68', mid: '#a0644e', near: '#704038' },
  ice: { dirt: '#7a94b8', rock: '#5a6c94', cap: '#ffffff', cap2: '#c8e0f4', sky: ['#16244a', '#3a6a9a', '#a8dcec'], far: '#6a90b8', mid: '#46688f', near: '#2c4468' },
  bio: { dirt: '#6a4668', rock: '#4c3a5c', cap: '#b8e04a', cap2: '#6fa03a', sky: ['#1c1230', '#4a2a5a', '#7a9a4a'], far: '#4a2f58', mid: '#382448', near: '#241634' },
  hq: { dirt: '#4a4e68', rock: '#3c3f58', cap: '#ffd23f', cap2: '#a87a1e', sky: ['#0e0c1e', '#2a1c42', '#7a2a4a'], far: '#2a2444', mid: '#1e1a34', near: '#141226' },
  hub: { dirt: '#7a5a48', rock: '#5a5468', cap: '#c8b48a', cap2: '#94805a', sky: ['#1c1a38', '#5a3a62', '#f0905a'], far: '#4a3558', mid: '#332844', near: '#221c32' },
};
type Tile = (v: number, th: Theme) => Px;
const T = () => new Px(16, 16);
/** Terrain that must join seamlessly: speckle and pebbles, no borders. */
const soil = (c: string, seed: number, peb: number): Tile => (v) => { const p = T(), r = rng(seed + v * 13); p.rect(0, 0, 16, 16, c); for (let i = 0; i < 26; i++) p.set(r() * 16, r() * 16, r() < 0.5 ? dk(c, 0.14) : lt(c, 0.09)); for (let i = 0; i < peb; i++) { const x = 1 + r() * 11, y = 1 + r() * 11, w = 2 + r() * 2; p.rect(x, y, w, 2, dk(c, 0.26)).rect(x, y, w - 1, 1, lt(c, 0.16)); } return p; };
const stone = (c: string, seed: number): Tile => (v) => { const p = T(), r = rng(seed + v * 7); p.rect(0, 0, 16, 16, c); for (let i = 0; i < 3; i++) { const x = r() * 12, y = r() * 12, w = 4 + r() * 5, h = 3 + r() * 4; p.rect(x, y, w, h, lt(c, 0.1)).rect(x, y + h - 1, w, 1, dk(c, 0.3)).rect(x + w - 1, y, 1, h, dk(c, 0.22)).rect(x, y, w, 1, lt(c, 0.2)); } return p; };
export const TILES: Record<string, Tile> = {
  dirt: (v, t) => soil(t.dirt, 11, 2)(v, t), rock: (v, t) => stone(t.rock, 31)(v, t),
  brick: (v, t) => { const p = T(), c = t === THEME.desert ? '#c9a066' : '#b0563e', m = dk(c, 0.45), r = rng(50 + v); p.rect(0, 0, 16, 16, m); for (let j = 0; j < 4; j++) for (let i = -1; i < 3; i++) { const x = i * 8 + (j % 2 ? 4 : 0), k = mix(c, r() < 0.5 ? '#ffd0a0' : '#3a1a2a', r() * 0.16); p.rect(x, j * 4, 7, 3, k).rect(x, j * 4, 7, 1, lt(k, 0.18)); } return p; },
  steel: (v) => { const p = T(); p.box(0, 0, 16, 16, '#7a86a4', 0.25); for (const [x, y] of [[2, 2], [12, 2], [2, 12], [12, 12]]) p.rect(x, y, 2, 2, '#aab4c8').set(x + 1, y + 1, '#3a4258'); if (v % 2) p.line(4, 11, 11, 4, '#66718e'); return p; },
  bedrock: (v) => { const p = T(), r = rng(70 + v); p.rect(0, 0, 16, 16, '#2a2438'); for (let i = 0; i < 5; i++) { const x = r() * 12, y = r() * 12; p.rect(x, y, 4, 3, '#3a324c').rect(x, y, 4, 1, '#4c4262'); } return p; },
  wood: (v) => { const p = T(), c = '#b07a44', r = rng(80 + v); p.rect(0, 0, 16, 16, c); for (let j = 0; j < 4; j++) { p.rect(0, j * 4 + 3, 16, 1, dk(c, 0.4)).rect(0, j * 4, 16, 1, lt(c, 0.18)); p.rect(r() * 10, j * 4 + 1, 4 + r() * 4, 1, dk(c, 0.16)); } p.rect(1, 1, 1, 1, '#4a3020').rect(14, 9, 1, 1, '#4a3020'); return p; },
  crate: () => { const p = T(), c = '#c98f4e'; p.box(0, 0, 16, 16, c, 0.3).rect(2, 2, 12, 12, dk(c, 0.18)).line(2, 2, 12, 12, c, 2).line(12, 2, 2, 12, c, 2).rect(0, 0, 16, 2, lt(c, 0.16)).rect(0, 14, 16, 2, dk(c, 0.3)); return p; },
  ladder: () => T().rect(2, 0, 2, 16, '#c98f4e').rect(12, 0, 2, 16, '#a87440').rect(3, 2, 10, 2, '#e0a860').rect(3, 7, 10, 2, '#e0a860').rect(3, 12, 10, 2, '#e0a860').rect(3, 4, 10, 1, '#6b4422').rect(3, 9, 10, 1, '#6b4422').rect(3, 14, 10, 1, '#6b4422'),
  plank: (v) => T().rect(0, 0, 16, 4, '#c98f4e').rect(0, 0, 16, 1, '#eab872').rect(0, 4, 16, 1, '#5f3c20').rect(v % 2 ? 5 : 11, 1, 1, 3, '#7a5028').rect(1, 5, 2, 2, '#8a8a94').rect(13, 5, 2, 2, '#8a8a94'),
  ice: (v) => { const p = T(), c = '#a4d8f4', r = rng(90 + v); p.rect(0, 0, 16, 16, c); for (let i = 0; i < 3; i++) { const x = r() * 12, y = r() * 10; p.line(x, y + 5, x + 5, y, '#dff4ff').line(x + 1, y + 6, x + 4, y + 3, '#c4e8fa'); } p.rect(0, 15, 16, 1, '#86bfe4'); return p; },
  sand: (v) => { const c = '#eac678', p = soil(c, 100, 0)(v, THEME.desert), r = rng(110 + v); for (let i = 0; i < 2; i++) { const y = 3 + r() * 10; for (let x = 0; x < 16; x++) p.set(x, y + Math.sin(x * 0.8 + v) * 1, dk(c, 0.13)); } return p; },
  glass: () => T().rect(0, 0, 16, 16, '#9fdcf044').rect(6, 0, 4, 16, '#bfeaf8bb').rect(6, 0, 1, 16, '#ffffff').rect(0, 0, 16, 1, '#e8f8ff88').line(7, 12, 9, 8, '#ffffff'),
  tnt: () => T().box(0, 0, 16, 16, '#d8362e', 0.25).rect(0, 5, 16, 6, '#f6f3ea').art(2, 6, ['ooo.o.o.ooo', '.o..ooo..o.', '.o..o.o..o.', '.o..o.o..o.'], { o: '#17111f' }),
  spike: () => { const p = T(); for (let i = 0; i < 4; i++) for (let j = 0; j < 9; j++) { const w = Math.floor(j / 2.6); p.rect(i * 4 + 2 - w * 0.5, 7 + j, w + 1, 1, j < 3 ? '#ffffff' : '#aab4c8').set(i * 4 + 2 + w * 0.5, 7 + j, '#5a6480'); } return p; },
  lava: (v) => { const p = T(), r = rng(120 + v); p.rect(0, 0, 16, 16, '#e5482e'); for (let i = 0; i < 6; i++) p.ell(r() * 16, r() * 16, 2.5, 1.5, r() < 0.5 ? '#ff9d2e' : '#ffd23f'); return p; },
  acid: (v) => { const p = T(), r = rng(130 + v); p.rect(0, 0, 16, 16, '#7ac04a'); for (let i = 0; i < 6; i++) p.ell(r() * 16, r() * 16, 2, 1.4, r() < 0.5 ? '#c8ff5a' : '#4c8a3a'); return p; },
  convL: () => T().box(0, 0, 16, 16, '#4a5268').art(3, 5, ['...oo', '..oo.', '.oo..', '..oo.', '...oo'], { o: '#ffd23f' }), convR: () => T().box(0, 0, 16, 16, '#4a5268').art(6, 5, ['oo...', '.oo..', '..oo.', '.oo..', 'oo...'], { o: '#ffd23f' }),
  bounce: (v) => { const c = '#e0609a', p = T(); p.rect(0, 0, 16, 16, dk(c, 0.2)).rect(0, 0, 16, 10, c).rect(0, 0, 16, 2, lt(c, 0.4)); p.ell(v % 2 ? 4 : 11, 5, 2.4, 1.8, '#ffe9f2').ell(v % 2 ? 12 : 4, 8, 1.6, 1.2, '#ffe9f2'); return p; },
  flesh: (v) => { const c = '#b0506e', p = soil(c, 140, 0)(v, THEME.bio), r = rng(150 + v); for (let i = 0; i < 2; i++) { let y = r() * 16; for (let x = 0; x < 16; x++) { p.set(x, y, dk(c, 0.3)); y += r() < 0.4 ? 1 : r() < 0.5 ? -1 : 0; } } p.ell(3 + r() * 9, 3 + r() * 9, 2, 2, lt(c, 0.2)); return p; },
  oil: (v) => { const p = soil('#2e2836', 160, 0)(v, THEME.desert), r = rng(170 + v); for (let i = 0; i < 3; i++) p.ell(r() * 14, r() * 14, 2.4, 1.4, '#5a4a78').set(r() * 14, r() * 14, '#c8b8f0'); return p; },
  door: () => T().rect(0, 0, 16, 16, '#3a3f58').rect(2, 0, 5, 16, '#ff9d2e').rect(9, 0, 5, 16, '#ff9d2e').rect(3, 0, 1, 16, '#ffd08a').rect(10, 0, 1, 16, '#ffd08a').rect(0, 7, 16, 2, '#241c30'),
  grate: () => { const p = T(); p.rect(0, 0, 16, 16, '#3a425a'); for (let i = 0; i < 4; i++) p.rect(i * 4, 0, 2, 16, '#7a86a4').rect(0, i * 4, 16, 1, '#8c98b4'); return p; },
  concrete: (v) => { const c = '#8a8c9c', p = T(), r = rng(180 + v); p.rect(0, 0, 16, 16, c); for (let i = 0; i < 14; i++) p.set(r() * 16, r() * 16, r() < 0.5 ? dk(c, 0.1) : lt(c, 0.12)); if (v % 4 === 1) p.line(3, 4, 8, 9, dk(c, 0.2)).line(8, 9, 7, 13, dk(c, 0.2)); if (v % 4 === 2) p.rect(0, 7, 16, 1, dk(c, 0.14)); return p; },
};
export const WALLS: Record<number, (v: number, t: Theme) => Px> = {
  1: (v, t) => TILES.dirt(v, t).tint('#120c1c', 0.62), 2: (v, t) => TILES.brick(v, t).tint('#1c1226', 0.58), 3: (v, t) => TILES.concrete(v, t).tint('#14121f', 0.62), 4: (v, t) => TILES.wood(v, t).tint('#1c1020', 0.6),
  5: () => T().rect(7, 0, 2, 16, '#5a3c26').line(0, 15, 15, 0, '#4a3020', 1).line(0, 0, 15, 15, '#4a3020', 1), 6: (v, t) => TILES.wood(v, t).tint('#1c1020', 0.64), 8: (v, t) => TILES.flesh(v, t).tint('#1a0818', 0.62),
  9: (v) => { const p = T(); p.rect(0, 0, 16, 16, '#24213a').rect(0, 0, 16, 1, '#332f50').rect(0, 0, 1, 16, '#332f50'); if (v === 1) p.rect(4, 7, 8, 1, '#4a2744'); if (v === 2) p.rect(3, 3, 10, 10, '#201d34').rect(5, 6, 6, 1, '#343a5c'); return p; },
  10: (v) => TILES.dirt(v, THEME.jungle).tint('#132016', 0.6), 11: (v) => TILES.brick(v, THEME.city).tint('#141228', 0.62), 12: (v) => TILES.sand(v, THEME.desert).tint('#3a1c18', 0.62), 13: (v) => TILES.ice(v, THEME.ice).tint('#122040', 0.66), 14: (v) => TILES.flesh(v, THEME.bio).tint('#1a0818', 0.62), 15: (v) => TILES.steel(v, THEME.hq).tint('#0e0c1e', 0.68),
};
/** Overhanging cap for exposed tops of dirt and rock. */
export function cap(b: string, v: number): Px {
  const p = new Px(16, 10), t = THEME[b], r = rng(200 + v * 3);
  if (b === 'hq' || b === 'city') { p.rect(0, 2, 16, 3, t.cap).rect(0, 2, 16, 1, lt(t.cap, 0.4)).rect(0, 5, 16, 1, dk(t.cap, 0.5)); if (b === 'hq') for (let i = 0; i < 4; i++) p.line(i * 4, 4, i * 4 + 2, 2, '#241c30', 1); return p; }
  p.rect(0, 2, 16, 3, t.cap).rect(0, 2, 16, 1, lt(t.cap, 0.35));
  for (let x = 0; x < 16; x++) { const d = Math.floor(r() * 4); p.rect(x, 5, 1, d, r() < 0.5 ? t.cap : t.cap2); if (b === 'jungle' && r() < 0.4) p.rect(x, 1 - Math.floor(r() * 2), 1, 2, r() < 0.5 ? t.cap : lt(t.cap, 0.2)); }
  if (b === 'bio' && v % 2) p.ell(4 + v * 2, 2, 2, 2, '#e0609a');
  return p;
}
export function crack(n: number): Px { const p = T(), r = rng(300 + n); for (let k = 0; k <= n; k++) { let x = 4 + r() * 8, y = 2 + r() * 4; for (let i = 0; i < 8 + n * 3; i++) { p.set(x, y, '#17111fcc'); if (r() < 0.3) p.set(x + 1, y, '#17111f66'); x += r() < 0.5 ? 1 : -1; y += r() < 0.7 ? 1 : 0; } } return p; }

/** Parallax layers. All loop every 640 px. Layer 0 is opaque sky. */
export function backdrop(b: string, layer: number): Px {
  const p = new Px(640, 360), t = THEME[b], r = rng(400 + b.length * 17 + layer);
  if (layer === 0) {
    for (let y = 0; y < 360; y++) for (let x = 0; x < 640; x++) { const q = y / 250, d = ((x * 7 + y * 13) % 4) / 4 - 0.4, k = Math.max(0, Math.min(1.999, q * 2)), s = Math.floor((k + d * 0.09) * 9) / 9, u = Math.max(0, Math.min(1.999, s)); p.set(x, y, mix(t.sky[Math.floor(u)], t.sky[Math.floor(u) + 1], u % 1)); }
    if (b !== 'desert') for (let i = 0; i < 70; i++) p.set(r() * 640, r() * 130, '#ffffff' + (r() < 0.4 ? 'cc' : '66'));
    if (b === 'desert') p.ell(470, 90, 26, 26, '#fff6d8').ell(470, 90, 32, 32, '#fff6d833'); else if (b === 'hq') { p.ell(150, 100, 60, 60, '#3a2a5a').ell(140, 92, 52, 52, '#4a3a70').ell(120, 80, 9, 7, '#3a2a5a').ell(158, 108, 13, 9, '#3a2a5a'); } else p.ell(b === 'jungle' ? 460 : 180, b === 'jungle' ? 150 : 80, 24, 24, mix(t.sky[2], '#ffffff', 0.6));
    for (let i = 0; i < 9; i++) { const x = r() * 640, y = 40 + r() * 120, w = 30 + r() * 60; for (let k = 0; k < 4; k++) p.rect(x + k * w * 0.16, y + k * 3 - 6, w * (1 - k * 0.12), 3, mix(t.sky[1], '#ffffff', 0.25) + '44'); }
    return p;
  }
  const c = [t.far, t.far, t.mid, t.near][layer], n1 = loopNoise(500 + layer, 5 + layer * 3), n2 = loopNoise(600 + layer, 20 + layer * 8), base = 170 + layer * 38;
  const blocks = b === 'city' || b === 'hq' || (b === 'hub' && layer < 3);
  if (blocks) {
    let x = 0; const list: [number, number, number][] = [];
    while (x < 640) { const w = Math.min(640 - x, 22 + Math.floor(r() * 34)), h = base - 60 + Math.floor(r() * 80); list.push([x, w, h]); x += w + (r() < 0.3 ? 6 : 0); }
    for (const [X, w, h] of list) {
      p.rect(X, h, w, 360 - h, c).rect(X, h, w, 1, lt(c, 0.22)).rect(X, h, 1, 360 - h, lt(c, 0.1));
      for (let y = h + 6; y < 350; y += 8) for (let i = X + 4; i < X + w - 4; i += 6) if (r() < (layer === 1 ? 0.22 : 0.32)) p.rect(i, y, 3, 4, r() < 0.7 ? mix(c, '#ffd23f', 0.55) : mix(c, '#6fe3ff', 0.45));
      if (r() < 0.4) p.rect(X + (w >> 1), h - 14, 1, 14, c).set(X + (w >> 1), h - 15, '#ff4040');
      if (b === 'city' && layer === 2 && r() < 0.25 && w > 30) p.rect(X + 4, h + 12, w - 8, 14, '#c43b6b').rect(X + 6, h + 14, w - 12, 10, '#ffd1e6').rect(X + 9, h + 18, w - 18, 2, '#c43b6b');
    }
    if (b === 'hq' && layer === 1) p.rect(400, 20, 70, 340, '#1c1830').rect(400, 20, 3, 340, '#5a4a8a').ell(435, 70, 16, 16, '#e5383b').ell(435, 70, 9, 9, '#ff9d2e');
    return p;
  }
  for (let x = 0; x < 640; x++) {
    const k = x / 640; let h = base - 40 + n1(k * (5 + layer * 3)) * 70 + n2(k * (20 + layer * 8)) * 16;
    if (b === 'desert' && layer < 3) h = Math.round(h / 22) * 22 + (n2(k * 30) * 4);
    if (b === 'ice') h -= Math.abs(((x * (layer + 1)) % 80) - 40) * 0.8 - 14;
    h = Math.floor(h); p.rect(x, h, 1, 360 - h, c).rect(x, h, 1, b === 'ice' ? 6 : 2, b === 'ice' ? mix(c, '#ffffff', 0.55) : lt(c, 0.2));
    if ((x + layer * 31) % 37 < 9 && b !== 'ice') p.rect(x, h + 14, 1, 20 + ((x * 7) % 30), dk(c, 0.12));
  }
  const deco = (n: number, f: (x: number, h: number) => void) => { for (let i = 0; i < n; i++) { const x = Math.floor(20 + r() * 600); let h = 0; while (h < 359 && !p.a(x, h)) h++; f(x, h); } };
  if (b === 'jungle') deco(layer * 11, (x, h) => { const H = 26 + r() * 40 * layer * 0.5, k = dk(c, 0.12); p.rect(x, h - H, 2 + layer, H + 6, k); for (let i = 0; i < 5; i++) p.ell(x + (r() - 0.5) * 24, h - H + r() * 10, 9 + layer * 3, 5 + layer, i % 2 ? c : lt(c, 0.07)); });
  if (b === 'desert' && layer > 1) deco(7, (x, h) => { p.rect(x, h - 22, 5, 26, dk(c, 0.1)).rect(x - 6, h - 16, 4, 9, dk(c, 0.1)).rect(x - 6, h - 9, 8, 3, dk(c, 0.1)).rect(x + 7, h - 19, 4, 9, dk(c, 0.1)).rect(x + 3, h - 12, 8, 3, dk(c, 0.1)); });
  if (b === 'desert' && layer === 1) for (let i = 0; i < 70; i++) p.rect(300 - i, 150 + i, i * 2, 1, i % 6 ? lt(c, 0.12) : dk(c, 0.1));
  if (b === 'bio') deco(10 + layer * 3, (x, h) => { const H = 20 + r() * 50, z = 8 + r() * 14, k = r() < 0.5 ? mix(c, '#e0609a', 0.3) : mix(c, '#b8e04a', 0.25); p.rect(x, h - H, 3, H + 5, lt(c, 0.1)).ell(x + 1, h - H, z, z * 0.55, k, 0.2); for (let i = 0; i < 4; i++) p.ell(x + (r() - 0.5) * z, h - H - 1, 1.6, 1.2, lt(k, 0.4)); });
  if (b === 'hub') deco(9, (x, h) => { p.line(x, h + 4, x + 14, h - 44, dk(c, 0.1), 3).line(x + 14, h - 44, x + 40, h - 34, dk(c, 0.1), 2).rect(x + 38, h - 34, 1, 16, dk(c, 0.1)); });
  return p;
}

// 5 by 7 font, printable ASCII. One hex byte per column, lowest bit at the top.
const F = '0000000000 00005f0000 0007000700 147f147f14 242a7f2a12 2313086462 3649552250 0005030000 001c224100 0041221c00 14083e0814 08083e0808 0050300000 0808080808 0060600000 2010080402 3e5149453e 00427f4000 4261514946 2141454b31 1814127f10 2745454539 3c4a494930 0171090503 3649494936 064949291e 0036360000 0056360000 0814224100 1414141414 0041221408 0201510906 324979413e 7e1111117e 7f49494936 3e41414122 7f4141221c 7f49494941 7f09090901 3e4149497a 7f0808087f 00417f4100 2040413f01 7f08142241 7f40404040 7f020c027f 7f0408107f 3e4141413e 7f09090906 3e4151215e 7f09192946 4649494931 01017f0101 3f4040403f 1f2040201f 3f4038403f 6314081463 0708700807 6151494543 007f414100 0204081020 0041417f00 0402010204 4040404040 0001020400 2054545478 7f48444438 3844444420 384444487f 3854545418 087e090102 0c5252523e 7f08040478 00447d4000 2040443d00 7f10284400 00417f4000 7c04180478 7c08040478 3844444438 7c14141408 081414187c 7c08040408 4854545420 043f444020 3c4040207c 1c2040201c 3c4030403c 4428102844 0c5050503c 4464544c44 0008364100 00007f0000 0041360800 1008081008'.split(' ');
export const glyph = (ch: string): number[] => { const g = F[ch.charCodeAt(0) - 32] ?? F[31]; return [0, 1, 2, 3, 4].map((i) => parseInt(g.slice(i * 2, i * 2 + 2), 16)); };
export function fontSheet(): Px { const p = new Px(16 * 6, 6 * 8); for (let i = 0; i < 95; i++) { const g = glyph(String.fromCharCode(32 + i)); g.forEach((c, x) => { for (let y = 0; y < 7; y++) if (c & (1 << y)) p.set((i % 16) * 6 + x, Math.floor(i / 16) * 8 + y, '#ffffff'); }); } return p; }
/** Block letters with chipped edges. */
export function logo(): Px {
  const p = new Px(330, 116), r = rng(42), z = 6;
  const word = (w: string, y: number, a: string, b: string, x0: number) => { [...w].forEach((ch, i) => { glyph(ch).forEach((c, x) => { for (let q = 0; q < 7; q++) if (c & (1 << q)) { const X = x0 + i * 6 * z + x * z, Y = y + q * z, k = mix(a, b, q / 6); p.rect(X, Y, z, z, k); if (!(q > 0 && c & (1 << (q - 1)))) p.rect(X, Y, z, 1, lt(k, 0.5)); if (r() < 0.12) p.rect(X + r() * 4, Y + r() * 4, 2, 2, dk(k, 0.35)); } }); }); };
  word('RUBBLE', 6, '#ffd23f', '#e8602c', 24); word('REPUBLIC', 60, '#fff3e0', '#c8b8a8', 20);
  for (let i = 0; i < 40; i++) { const x = r() * 330, y = r() * 112; if (p.a(x, y) && !p.a(x + 2, y)) for (let k = 0; k < 4; k++) p.clr(Math.floor(x) - k % 2, Math.floor(y) + (k >> 1)); }
  for (let i = 0; i < 46; i++) { const x = 60 + r() * 220, y = 48 + r() * 12, s = 1 + r() * 3; p.rect(x, y, s, s, r() < 0.5 ? '#e8602c' : '#c8b8a8'); }
  p.outline('#17111f'); p.outline('#17111f');
  return p;
}
