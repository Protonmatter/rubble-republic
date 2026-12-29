// Furniture and plants. Drawn by the client only, so none of it can block, hide or desynchronise anything.
import { dk, lt, type Px } from './px.ts';
type Decor = [number, number, number, (p: Px, f: number) => void];
const O = '#17111f', W = '#8a5a34', M = '#566078', S = '#8c96ae';
export const DECOR: Record<string, Decor> = {
  desk: [34, 22, 2, (p, f) => { p.box(1, 10, 32, 3, W).rect(3, 13, 2, 8, dk(W)).box(21, 13, 10, 8, dk(W, 0.2)).rect(25, 16, 3, 1, S).box(8, 2, 11, 7, M).rect(9, 3, 9, 5, f ? '#6fe3ff' : '#7dff8a').rect(12, 9, 3, 1, M).rect(23, 7, 3, 3, '#f6f3ea').rect(4, 9, 3, 1, '#f6f3ea'); }],
  chair: [14, 20, 2, (p, f) => { const c = f ? '#c43b3b' : '#3b82c4'; p.box(2, 2, 3, 10, c).box(2, 10, 10, 3, c).rect(6, 13, 2, 4, M).rect(3, 17, 9, 2, dk(M)); }],
  files: [16, 28, 2, (p, f) => { p.box(1, 2, 14, 25, f ? '#6b7a5a' : '#6f7893'); for (let i = 0; i < 3; i++) p.rect(3, 5 + i * 8, 10, 6, dk('#6f7893', 0.2)).rect(6, 7 + i * 8, 4, 1, '#d8e0ee'); }],
  plant: [16, 26, 2, (p, f) => { p.box(4, 18, 8, 7, '#b8623a').rect(3, 17, 10, 2, '#d8845a'); for (const [x, y] of [[4, 11], [11, 10], [8, 5], [3, 6], [13, 5]]) p.line(8, 17, x, y, '#2f8f4e').ell(x, y, 2.6, 2.2, f ? '#7ac04a' : '#46c46a', 0.25); }],
  cooler: [14, 28, 1, (p) => p.box(2, 12, 10, 15, '#e8ecf4').ell(7, 7, 4.6, 5.6, '#6fc8ff', 0.25).rect(4, 15, 2, 2, '#e5383b').rect(8, 15, 2, 2, '#3b82c4').rect(4, 19, 6, 3, M)],
  vending: [22, 34, 2, (p, f) => { const c = f ? '#3b82c4' : '#e5383b'; p.box(1, 1, 20, 32, c).rect(3, 4, 12, 18, O); for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) p.rect(4 + i * 4, 5 + j * 4, 2, 3, ['#ffe14a', '#7dff8a', '#ff9d2e', '#6fe3ff'][(i + j) % 4]); p.rect(17, 7, 2, 5, '#f6f3ea').rect(4, 26, 11, 4, O); }],
  sofa: [36, 18, 2, (p, f) => { const c = f ? '#7a5a9a' : '#46846a'; p.box(3, 2, 30, 9, c).box(1, 7, 6, 10, dk(c, 0.1)).box(29, 7, 6, 10, dk(c, 0.1)).box(6, 9, 12, 6, lt(c, 0.12)).box(18, 9, 12, 6, lt(c, 0.12)); }],
  bed: [38, 18, 2, (p, f) => p.rect(2, 3, 2, 14, W).rect(34, 8, 2, 9, W).box(4, 8, 30, 6, '#e8ecf4').box(13, 7, 21, 7, f ? '#c43b3b' : '#3b82c4').box(5, 5, 8, 4, '#ffffff')],
  shelf: [28, 34, 2, (p, f) => { p.box(1, 1, 26, 32, W).rect(3, 3, 22, 28, dk(W, 0.55)); for (let j = 0; j < 3; j++) { p.rect(3, 12 + j * 10, 22, 1, W); for (let i = 0; i < 7; i++) if ((i * 7 + j * 3 + f) % 5) p.rect(4 + i * 3, 5 + j * 10 + ((i + j) & 1), 2, 7 - ((i + j) & 1), ['#e5383b', '#ffd23f', '#3fd6c0', '#5ab0ff', '#f6f3ea'][(i * 3 + j + f) % 5]); } }],
  lamp: [14, 30, 1, (p) => p.rect(6, 9, 2, 18, M).rect(3, 27, 8, 2, dk(M)).ell(7, 6, 6, 4.4, '#ffd08a', 0.2).rect(3, 9, 8, 1, '#fff3a0')],
  crates: [30, 28, 2, (p, f) => { const b = (x: number, y: number) => p.box(x, y, 13, 12, '#c98f4e').line(x + 1, y + 1, x + 11, y + 10, '#8a5a2c').rect(x, y + 5, 13, 1, '#8a5a2c'); b(1, 15); b(15, 15); b(f ? 3 : 10, 2); }],
  drums: [26, 22, 2, (p, f) => { for (const x of [1, 13]) p.box(x, 3, 11, 18, f ? '#3f7f9a' : '#7a6a3a').rect(x, 8, 11, 1, O).rect(x, 15, 11, 1, O).rect(x + 3, 10, 5, 3, '#fff3a0'); }],
  tools: [30, 26, 1, (p) => p.box(1, 1, 28, 16, '#7a5a3a').rect(4, 4, 2, 9, S).rect(2, 3, 6, 3, M).rect(11, 4, 8, 2, '#e5383b').rect(12, 6, 2, 6, W).ell(23, 8, 4, 4, '#ffd23f').ell(23, 8, 2, 2, '#7a5a3a').rect(3, 17, 2, 8, W).rect(25, 17, 2, 8, W)],
  server: [20, 34, 2, (p, f) => { p.box(1, 1, 18, 32, '#2a3042'); for (let i = 0; i < 7; i++) p.rect(3, 3 + i * 4, 14, 3, '#17111f').set(4, 4 + i * 4, (i + f) % 3 ? '#7dff8a' : '#ff4060').set(6, 4 + i * 4, '#6fe3ff').rect(10, 4 + i * 4, 6, 1, M); }],
  statue: [22, 38, 2, (p, f) => { const c = f ? '#d8a42a' : '#c8b48a'; p.box(2, 31, 18, 6, dk(c, 0.3)).box(6, 14, 10, 17, c).ell(11, 8, 5, 5.5, c, 0.25).rect(5, 4, 12, 2, dk(c, 0.2)).rect(7, 7, 2, 1, O).rect(13, 7, 2, 1, O).line(5, 16, 3, 25, dk(c, 0.2), 2); }],
  urn: [18, 24, 2, (p, f) => { const c = f ? '#c4562e' : '#c98a4a'; p.ell(9, 14, 7.6, 8.4, c, 0.3).rect(5, 2, 8, 4, dk(c, 0.1)).rect(3, 12, 13, 2, '#3fd6c0').rect(5, 22, 8, 2, dk(c)); }],
  sign: [30, 24, 2, (p, f) => { p.rect(5, 12, 2, 11, W).rect(23, 12, 2, 11, W).box(1, 2, 28, 12, f ? '#ffd23f' : '#ff9d2e'); for (let i = 0; i < 4; i++) p.line(4 + i * 7, 12, 9 + i * 7, 4, O, 2); }],
  cone: [12, 14, 1, (p) => p.rect(1, 11, 10, 2, '#c4562e').rect(3, 7, 6, 4, '#ff7a3c').rect(4, 5, 4, 2, '#ffffff').rect(4, 2, 3, 3, '#ff7a3c')],
  // Outdoors.
  fern: [30, 20, 3, (p, f) => { for (let i = 0; i < 7; i++) { const x = 3 + i * 4, y = 4 + Math.abs(i - 3) * 2 + ((i + f) % 3); p.line(15, 19, x, y, i & 1 ? '#2f8f4e' : '#46a45a', 2).set(x, y - 1, '#9be04a'); } }],
  bush: [32, 22, 3, (p, f) => { p.ell(9, 14, 8, 7, '#2f7a48', 0.3).ell(22, 14, 9, 8, '#2f7a48', 0.3).ell(15, 9, 8, 7, '#3f9a56', 0.3); if (f) for (const [x, y] of [[8, 11], [16, 6], [24, 12]]) p.rect(x, y, 2, 2, f > 1 ? '#ff6fb0' : '#ffd23f'); }],
  grass: [16, 10, 3, (p, f) => { for (let i = 0; i < 6; i++) p.line(2 + i * 2.4, 9, 2 + i * 2.4 + ((i + f) % 3) - 1, 2 + ((i * 5 + f) % 4), i & 1 ? '#7ac04a' : '#3f9a56'); }],
  palm: [44, 46, 2, (p, f) => { p.line(22, 45, 20 + f * 4, 14, '#8a5a34', 3).line(23, 45, 21 + f * 4, 14, '#6b4226'); for (const [x, y] of [[3, 18], [9, 5], [22, 2], [36, 6], [42, 20]]) p.line(21 + f * 3, 13, x, y, '#2f8f4e', 3).line(21 + f * 3, 12, x, y - 1, '#7ac04a'); p.ell(20 + f * 4, 15, 2, 2, '#6b4226'); }],
  cactus: [20, 32, 2, (p, f) => { p.box(8, 3, 5, 28, '#4a9a56').rect(3, 12 + f * 4, 5, 3, '#4a9a56').rect(3, 7 + f * 4, 3, 6, '#5ab068').rect(13, 17 - f * 3, 4, 3, '#4a9a56').rect(15, 11 - f * 3, 3, 7, '#5ab068').rect(9, 1, 3, 2, '#ff6fb0'); }],
  bones: [26, 14, 2, (p, f) => { p.ell(6, 8, 5, 5, '#f6f3ea', 0.2).rect(3, 7, 2, 2, O).rect(7, 7, 2, 2, O); for (let i = 0; i < 4; i++) p.rect(13 + i * 3, 4 + (f ? i : 0), 1, 9 - (f ? i : 0), '#e8dcc0'); p.rect(12, 9, 12, 1, '#e8dcc0'); }],
  pine: [32, 44, 2, (p, f) => { p.rect(14, 36, 4, 8, '#6b4226'); for (let i = 0; i < 4; i++) for (let j = 0; j < 10; j++) p.rect(16 - 3 - i * 1.5 - j * 0.9, 3 + i * 8 + j, 6 + i * 3 + j * 1.8, 1, j < 3 ? (f ? '#e8f4ff' : '#c8e4f4') : '#2a5a5a'); }],
  snowman: [20, 28, 1, (p) => p.ell(10, 20, 8, 7, '#f4faff', 0.15).ell(10, 9, 5.6, 5.4, '#f4faff', 0.15).rect(7, 7, 2, 2, O).rect(12, 7, 2, 2, O).rect(10, 10, 5, 1, '#ff9d2e').rect(5, 13, 10, 2, '#e5383b')],
  shroom: [28, 28, 3, (p, f) => { const c = ['#9a5cff', '#e0609a', '#3fd6c0'][f]; p.rect(11, 12, 6, 15, '#d8c8e8').rect(11, 12, 2, 15, '#a898c0').ell(14, 9, 13, 8, c, 0.3).rect(1, 11, 26, 3, dk(c, 0.3)); for (const [x, y] of [[7, 7], [15, 4], [21, 8]]) p.ell(x, y, 2, 1.6, lt(c, 0.7)); }],
  egg: [18, 20, 2, (p, f) => p.ell(9, 12, 7.6, 7.4, '#9be04a', 0.3).ell(7, 10, 2.4, 3, f ? '#e8ffb0' : '#c8ff5a').rect(1, 17, 16, 2, '#5a3a5a')],
  hydrant: [14, 18, 1, (p) => p.box(4, 5, 7, 12, '#e5383b').ell(7.5, 4, 3.6, 3, '#e5383b', 0.2).rect(2, 8, 11, 3, '#c43b3b').rect(3, 15, 9, 2, '#8a1f1c')],
  bench: [34, 16, 1, (p) => p.rect(2, 2, 30, 3, W).rect(2, 7, 30, 3, lt(W, 0.15)).rect(5, 5, 2, 10, M).rect(27, 5, 2, 10, M)],
  bin: [16, 22, 2, (p, f) => p.box(2, 5, 12, 16, f ? '#46846a' : '#59627d').rect(1, 3, 14, 3, M).rect(5, 8, 1, 10, O).rect(8, 8, 1, 10, O).rect(11, 8, 1, 10, O)],
};
