// Packs every sprite into assets/atlas.png plus assets/atlas.json, and writes backdrops and contact sheets.
import { fileURLToPath } from 'node:url';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { Px } from './px.ts';
import { FOE_LOOK, FRAMES, HERO_LOOK, SLATE, hat, person, portrait, tool, weapon } from './people.ts';
import { RISE } from '../../src/client/theme.ts';
import { DECOR } from './decor.ts';
import { mounts, machine, part } from './rig.ts';
import { CREATURES, POWER_ICON, PROPS, SHOT, boom, flame, slash, smoke } from './things.ts';
import { BIOMES, THEME, TILES, WALLS, backdrop, cap, crack, fontSheet, logo } from './scenery.ts';
import { MATS } from '../../src/sim/tiles.ts';
const out = fileURLToPath(new URL('../../assets/', import.meta.url)); mkdirSync(out, { recursive: true });
const items: { n: string; p: Px }[] = [], add = (n: string, p: Px) => { items.push({ n, p }); };

for (const [k, look] of Object.entries(HERO_LOOK)) {
  const face=part(k,['mags','vega','redline','etta','jill','whisper'].includes(k)?17:15,13);
  const day={...look,face};
  const night={...day,top:'#24455f',pants:'#352550',boots:'#17213b',stripe:'#71ffe7',glove:'#ffc355',
    pads:'#3781a0',over:'#2f5876',pouch:'#53eed4',coat:look.coat?'#335b8c':undefined};
  FRAMES.forEach((f, i) => {
    add(`h/${k}/${i}`, person(day, f, false, RISE[k] ?? 0));
    add(`night/${k}/${i}`, person(night, f, false, RISE[k] ?? 0));
  });
  add('p/'+k,portrait({...look,face:part(k,54,46)}));
  add('m/'+k,tool(k));
}
add('p/slate', portrait(SLATE, true)); FRAMES.forEach((f, i) => add(`h/slate/${i}`, person(SLATE, f, false, RISE.slate))); add('p/guard', portrait(FOE_LOOK.guard));
{ const q = new Px(60, 60); q.box(8, 14, 44, 36, '#3a3f58').ell(24, 32, 12, 12, '#17111f').ell(24, 32, 9, 9, '#5a6480').ell(24, 32, 4, 4, '#17111f').rect(40, 20, 8, 3, '#ff4040').rect(40, 27, 8, 2, '#8c96ae').rect(40, 32, 8, 2, '#8c96ae').rect(40, 37, 8, 2, '#8c96ae').rect(44, 2, 2, 12, '#8c96ae').ell(45, 3, 3, 3, '#ff4040').outline(); add('p/radio', q); }
for (const [k, L] of Object.entries(FOE_LOOK)) { const z = RISE[k] ?? 0; ['idle0', 'run0', 'run1', 'run3', 'run4'].forEach((f, i) => add(`e/${k}/${i}`, person(L, f, false, z))); add(`e/${k}/5`, person(L, 'idle0', true, z)); ['flail0', 'flail1'].forEach((f, i) => add(`e/${k}/${6 + i}`, person(L, f, false, z))); }
for (const [k, [w, h, n, d]] of Object.entries(DECOR)) for (let i = 0; i < n; i++) { const p = new Px(w, h); d(p, i); add(`d/${k}/${i}`, p.outline()); }
for (const [k, d] of Object.entries(CREATURES)) for (let i = 0; i < 6; i++) { const p = new Px(48, 40); d(p, i ? (i - 1) % 4 : 0, i === 5); add(`e/${k}/${i}`, p.outline()); }
for (const k of Object.keys(mounts)) {
  for (let i = 0; i < 4; i++) add('b/'+k+'/'+i,machine(k,i));
  add('pin/'+k,part(k,56,52));
}
for (const [k, [w, h, n, d]] of Object.entries(PROPS)) for (let i = 0; i < n; i++) { const p = new Px(w, h); d(p, i, false); add(`o/${k}/${i}`, k === 'lift' ? p : p.outline()); }
for (const [k, d] of Object.entries(POWER_ICON)) { const p = new Px(16, 16); d(p, 0, false); add(`i/${k}`, p.outline()); }
for (const k of ['coil','grout','bow','spray','rivet', 'nail', 'arc', 'pellet', 'lob', 'harpoon', 'saw', 'rico', 'shock', 'rail', 'beam', 'bean', 'flame', 'chain', 'bazooka', 'frost', 'laser', 'well', 'acid', 'buzz']) add(`w/${k}`, weapon(k));
for (const k of ['cone', 'crown', 'pan', 'propeller', 'plant', 'halo','buoy','captain']) add(`hat/${k}`, hat(k));
for (const [k, d] of Object.entries(SHOT)) for (let i = 0; i < 2; i++) { const p = new Px(20, 20); d(p, i, false); add(`s/${k}/${i}`, p); }
for (let i = 0; i < 8; i++) add(`fx/boom/${i}`, boom(i));
for (let i = 0; i < 6; i++) add(`fx/fire/${i}`, flame(i));
for (let i = 0; i < 5; i++) add(`fx/smoke/${i}`, smoke(i));
for (let v = 0; v < 3; v++) for (let i = 0; i < 3; i++) add(`fx/slash${v}/${i}`, slash(i, v));
add('logo', logo()); add('font', fontSheet());
for (const b of BIOMES) for (let v = 0; v < 4; v++) { for (const k of ['dirt', 'rock', 'brick']) add(`t/${b}/${k}/${v}`, TILES[k](v, THEME[b])); add(`t/${b}/cap/${v}`, cap(b, v)); add(`t/${b}/wall1/${v}`, WALLS[1](v, THEME[b])); }
for (const m of MATS) if (TILES[m.name] && !['dirt', 'rock', 'brick'].includes(m.name)) for (let v = 0; v < 4; v++) add(`t/${m.name}/${v}`, TILES[m.name](v, THEME.jungle));
for (const k of Object.keys(WALLS)) if (k !== '1') for (let v = 0; v < 4; v++) add(`t/wall${k}/${v}`, WALLS[Number(k)](v, THEME.city));
for (let i = 0; i < 3; i++) add(`t/crack/${i}`, crack(i));

// Shelf packer with a 1 px gutter.
const W = 1024; let x = 1, y = 1, row = 0; const idx: Record<string, number[]> = {};
const order = [...items].sort((a, b) => b.p.h - a.p.h || (a.n < b.n ? -1 : 1));
const place: [Px, number, number][] = [];
for (const { n, p } of order) { if (x + p.w + 1 > W) { x = 1; y += row + 1; row = 0; } idx[n] = [x, y, p.w, p.h]; place.push([p, x, y]); x += p.w + 1; row = Math.max(row, p.h); }
const atlas = new Px(W, y + row + 1); for (const [p, a, b] of place) atlas.blit(p, a, b);
writeFileSync(out + 'atlas.png', atlas.png()); writeFileSync(out + 'atlas.json', JSON.stringify(idx));
for (const b of BIOMES) for (let l = 0; l < 4; l++) writeFileSync(out + `bg-${b}-${l}.png`, backdrop(b, l).png());

{ const i = new Px(64, 64); i.rect(0, 0, 64, 64, '#2a1f3a').rect(0, 52, 64, 12, '#ff9d2e'); for (let x = -8; x < 64; x += 16) for (let k = 0; k < 12; k++) i.rect(x + k, 52 + k, 8, 1, '#17111f'); i.blit(portrait({...HERO_LOOK.mags,face:part('mags',54,46)}), 2, -4); let b = i; for (let k = 0; k < 2; k++) b = b.x2(); writeFileSync(out + 'icon.png', b.png()); }

// Contact sheets for review.
rmSync(out + 'sheets', { recursive: true, force: true }); mkdirSync(out + 'sheets');
const by = new Map(items.map((i) => [i.n, i.p]));
export const up = (p: Px, z: number): Px => { const o = new Px(p.w * z, p.h * z); for (let j = 0; j < o.h; j++) for (let i = 0; i < o.w; i++) { const s = ((Math.floor(j / z)) * p.w + Math.floor(i / z)) * 4; o.d.set(p.d.subarray(s, s + 4), (j * o.w + i) * 4); } return o; };
const sheet = (name: string, rows: string[][], cw: number, ch: number, z = 3, bg = '#2b2740') => { const w = Math.max(...rows.map((r) => r.length)) * cw, s = new Px(w, rows.length * ch); s.rect(0, 0, s.w, s.h, bg); rows.forEach((r, j) => r.forEach((n, i) => { const p = by.get(n); if (p) s.blit(p, i * cw + ((cw - p.w) >> 1), j * ch + ch - p.h - 1); })); writeFileSync(out + `sheets/${name}.png`, up(s, z).png()); };
const H = Object.keys(HERO_LOOK), E = [...Object.keys(FOE_LOOK), ...Object.keys(CREATURES)];
sheet('heroes', H.map((h) => FRAMES.map((_, i) => `h/${h}/${i}`)), 34, 34);
sheet('portraits', [H.slice(0, 7).map((h) => `p/${h}`), [...H.slice(7), 'slate', 'radio'].map((h) => `p/${h}`)], 62, 62);
const half = (a: string[]) => a.map((e) => [0, 1, 2, 3, 4, 5, 6, 7].map((i) => `e/${e}/${i}`));
sheet('enemies-people', half(Object.keys(FOE_LOOK)), 34, 34); sheet('enemies-creatures', half(Object.keys(CREATURES)), 50, 42); void E;
sheet('bosses', [0, 1, 2,3,4].map((r) => Object.keys(mounts).slice(r * 3, r * 3 + 3).flatMap((b) => [`b/${b}/0`, `b/${b}/2`])), 130, 122, 2);
sheet('props', [['cap/0', 'cap/1', 'cp/0', 'cp/1', 'spire/0', 'target/0', 'barrel/0', 'gas/0', 'crate/0'], ['key/0', 'key/1', 'key/2', 'sign/0', 'dart/0', 'boulder/0', 'icicle/0', 'vent/1', 'cart/0'], ['ship/0', 'portal/0', 'portal/1', 'portal/2', 'perk/0', 'hat/0', 'mechsuit/0', 'car/0', 'stand/1'], ['load/0', 'load/1', 'load/2', 'load/3', 'tank/0', 'tank/1', 'roller/0', 'board/0', 'spore/0', 'anchor/0', 'spire/2']].map((r) => r.map((n) => `o/${n}`)), 88, 102, 2);
const wp = ['coil','grout','bow','spray','rivet', 'nail', 'arc', 'pellet', 'lob', 'harpoon', 'saw', 'rico', 'shock', 'rail', 'beam', 'bean', 'flame', 'chain', 'bazooka', 'frost', 'laser', 'well', 'acid', 'buzz'];
sheet('weapons', [wp.slice(0, 7), wp.slice(7, 14), wp.slice(14)].map((r) => r.map((n) => `w/${n}`)).concat([Object.keys(POWER_ICON).map((n) => `i/${n}`), ['cone', 'crown', 'pan', 'propeller', 'plant', 'halo'].map((n) => `hat/${n}`)]), 32, 20, 5);
const sk = Object.keys(SHOT); sheet('shots', [0, 1, 2, 3, 4].map((r) => sk.slice(r * 8, r * 8 + 8).map((n) => `s/${n}/0`)).concat([[0, 1, 2, 3, 4, 5].map((i) => `fx/fire/${i}`)]), 28, 28, 4); sheet('explosion', [[0, 1, 2, 3, 4, 5, 6, 7].map((i) => `fx/boom/${i}`)], 74, 74, 2);
sheet('tools', [H.slice(0, 7), H.slice(7)].map((q) => q.map((h) => `m/${h}`)), 32, 28, 5);
sheet('decor', Array.from({ length: Math.ceil(Object.keys(DECOR).length / 9) }, (_, j) => Object.keys(DECOR).slice(j * 9, j * 9 + 9).map((k) => `d/${k}/0`)), 52, 46, 3);
sheet('logo', [['logo']], 340, 120, 3, '#4a2f58');
sheet('tiles', [...BIOMES.map((b) => ['dirt', 'rock', 'brick'].flatMap((k) => [0, 1, 2, 3].map((v) => `t/${b}/${k}/${v}`))), Object.keys(TILES).filter((k) => !['dirt', 'rock', 'brick'].includes(k)).map((k) => `t/${k}/0`)], 18, 18, 4);
console.log(`${items.length} sprites, atlas ${atlas.w}x${atlas.h}`);
