// Heroes, humanoid enemies, weapons, portraits.
import { Px, dk, lt, mix } from './px.ts';
type Pal = Record<string, string>;
interface Look { pal: Pal; head: string[]; top: string; pants: string; boots: string; glove?: string; stripe?: string; belt?: string; tie?: string; bulk?: number; robot?: boolean; cape?: string; back?: string }
const SK = { a: '#e8b088', b: '#8a5638', c: '#c98a5e', d: '#f2c9a4', e: '#5f3a28' };
const P = (skin: string, hair: string, hat: string, c2 = '#ffffff'): Pal => ({ s: skin, S: dk(skin, 0.28), h: hair, H: dk(hair, 0.4), c: hat, C: dk(hat, 0.35), l: lt(hat, 0.45), d: c2, D: dk(c2, 0.35), e: '#1b1426', w: '#f6f3ea', g: '#6fe3ff', G: '#2a88b8', k: '#241c30', m: '#aab4c4', M: '#66708a', r: '#e5383b', y: '#ffd23f' });

export const HERO_LOOK: Record<string, Look> = {
  pip: { pal: P(SK.b, '#201b38', '#48d6c4'), top: '#307b88', stripe: '#a3ffdd', pants: '#34577a', boots: '#4b384a', glove: '#ffc750', head: [
    '..yy..yy....', '.ycllcccCy..', '.ycckggkcC..', '.CCCCCCCCCC.', '.hssssssss..', 'hhsswesswe..', '.hssssssss..', '.hhhSwwShh..', '..hhhhhhh...'] },
  etta: { pal: P(SK.c, '#6a2636', '#fc7242'), top: '#ad3348', stripe: '#ffcc7e', pants: '#432242', boots: '#20172a', glove: '#ffe4c8', head: [
    '.h..cccc....', 'hhclllcccC..', '.hccyyyycc..', 'hhCCCCCCCCCC', 'hhsGggGGggG.', 'hhsGGGGGGGG.', 'hhssssssss..', 'h.hssSwwss..', '...SssssS...'] },
  mags: { pal: P(SK.a, '#7a3b1e', '#ff9d2e'), top: '#ff9d2e', stripe: '#fff3a0', pants: '#46506b', boots: '#6b3f22', glove: '#d8c49a', head: [
    '....llcc....', '..lcccccc...', '.lccccccccc.', '.CCCCCCCCCCC', '.hhsssssss..', 'hhhsswesswe.', 'hhhsssssss..', '.hhsssSSss..', '..hSssssS...'] },
  ton: { pal: P(SK.b, '#1d1620', '#4fb0ff'), top: '#3b82c4', stripe: '#d8ecff', pants: '#2f3547', boots: '#20242f', glove: '#b8c4d8', bulk: 2, head: [
    '...cccccc...', '..clccccccC.', '..CCCCCCCCCC', '..ssssssss..', '..skkkkkkkk.', '..skGGkkGGk.', '..ssssssss..', '..hhhhhhhh..', '...hhhhhh...'] },
  sparks: { pal: P(SK.e, '#23172b', '#ffe14a'), top: '#3a3f58', stripe: '#ffe14a', pants: '#2b2f42', boots: '#ffe14a', glove: '#ffe14a', head: [
    '..hhhhhhh...', '.hhhhhhhhh..', 'hhhhhhhhhhh.', 'hhcccccccccc', 'hhcggGcggGc.', 'hhccccccccc.', '.hhsssssss..', '.hhssswwss..', '..hSssssS...'] },
  fuse: { pal: P(SK.d, '#ff5a3c', '#ff5a3c'), top: '#8b2f2a', stripe: '#ffb13d', pants: '#3a2b33', boots: '#1f1720', glove: '#1f1720', head: [
    '...y.h.y....', '..hyhhyhh...', '.hhhhyhhhy..', '.hhhhhhhhhh.', '.hhsssssss..', '.hsswesswe..', '.hsssssssss.', '..ssSwwwS...', '...SssssS...'] },
  vega: { pal: P(SK.c, '#2a1530', '#ff6fb0'), top: '#a8326e', stripe: '#ffd1e6', pants: '#3c2347', boots: '#241530', glove: '#241530', head: [
    '....hhhhh...', '..hhhhhhhhh.', '.hhHhhhhhhh.', 'hrrhhhhhhhs.', 'hrrhsssssss.', 'hhhhswesswe.', 'hhhhsssssss.', '.hhhsssrrs..', '.hh.SssssS..'] },
  hook: { pal: P(SK.a, '#d8a13a', '#3fd6c0'), top: '#1f7f78', stripe: '#c8fff4', pants: '#4a4033', boots: '#33291f', glove: '#7a5a34', head: [
    '..cccccccc..', '.clccccccccC', '.CCCCCCCCCCC', '..hhssssss..', '..hsswesswe.', '..hssssssss.', '..hhhhhhhh..', '..hhhSSShh..', '...hhhhhh...'] },
  whisper: { pal: P(SK.d, '#2b2440', '#6a4bb0', '#b48cff'), top: '#33284f', stripe: '#6a4bb0', pants: '#221a36', boots: '#151022', glove: '#6a4bb0', cape: '#6a4bb0', head: [
    '...cccccc...', '..clccccccc.', '.cccccccccc.', '.ccCCCCCCCC.', '.ccsssssss..', '.ccswesswe..', '.cccccccccc.', '..CcccccccC.', '...CCCCCC...'] },
  doc: { pal: P(SK.c, '#e8e8f0', '#7dff8a'), top: '#e9eef2', stripe: '#e5383b', pants: '#5b8f8a', boots: '#30404a', glove: '#8fe0d6', head: [
    '..hhhhhhh...', '.hhhhhhhhh..', '.hhhmmhhhhh.', '.hhmwwmsss..', '.hssmmsssss.', '.hskkkskkk..', '.sskgkskgk..', '..sswwwwww..', '...swwwww...'] },
  jill: { pal: P(SK.d, '#c0392b', '#ffd08a'), top: '#c7782e', stripe: '#fff3a0', pants: '#3f4a63', boots: '#2a2230', glove: '#2a2230', bulk: 1, head: [
    '...rrrrrr...', '..rwrrwrrrr.', '.hrrrrrrrrr.', 'hhhhssssss..', 'hhsswesswe..', 'hhsssssssss.', 'hh.sssSSs...', 'hh.SssssS...', '.h..........'] },
  pigeon: { pal: P(SK.d, '#c9d3e6', '#4a5a7a'), top: '#4a5a7a', stripe: '#ffd23f', pants: '#2f394f', boots: '#1f2533', glove: '#f6f3ea', cape: '#3a4862', head: [
    '..cccccccc..', '..clccyccccC', '..CCCCCCCCCC', '..hsssssss..', '..hswesswgg.', '..hssssssgg.', '..hhhhhhhhh.', '..hhwwwwhh..', '...sssss....'] },
  unit: { pal: P('#9aa7b8', '#66708a', '#3fd6c0'), top: '#9aa7b8', stripe: '#3fd6c0', pants: '#66708a', boots: '#40485c', glove: '#e0e6ee', robot: true, head: [
    '......r.....', '......M.....', '..mmmmmmmm..', '.mmwmmmmmmM.', '.mkkkkkkkkM.', '.mkggkkggkM.', '.mkkkkkkkkM.', '.mmMMMMMmmM.', '..MMMMMMMM..'] },
  intern: { pal: P(SK.a, '#6b4a2a', '#e8b06a'), top: '#f3f0e6', stripe: '#c43b3b', tie: '#c43b3b', pants: '#4b4f6b', boots: '#2b2233', glove: SK.a, head: [
    '...hhhhhh...', '..hhhhhhhhh.', '.hhhhhhhhhh.', '.hhhsshhsh..', '.hhsssssss..', '.hskggkkggk.', '.sssggssggs.', '..sssswwss..', '...SssssS...'] },
};
const grey = '#7d8499';
export const FOE_LOOK: Record<string, Look & { gun?: string }> = {
  guard: { pal: P(SK.d, '#3a2b2b', '#59627d'), top: '#6f7893', tie: '#e5383b', pants: '#3d4357', boots: '#1d1a26', gun: 'smg', head: ['...cccccc...', '..clccycccC.', '..CCCCCCCCCC', '..hsssssss..', '..hskesske..', '..sssssssss.', '..ssSSSSs...', '...sssss....'] },
  lobber: { pal: P(SK.c, '#2a2230', '#8a9a4a'), top: '#8a9a4a', stripe: '#d8e08a', pants: '#4a4a35', boots: '#26231c', gun: 'bag', head: ['...cccccc...', '..clcccccc..', '.cccccccccc.', '..hsssssss..', '..hskesske..', '..sssssssss.', '..hhhhhhh...', '...hhhhh....'] },
  bomber: { pal: P('#f0b090', '#3a2b2b', '#e5383b'), top: '#f3f0e6', tie: '#e5383b', pants: '#5a2b35', boots: '#241420', gun: 'vest', head: ['....h.h.....', '..hhhhhhh...', '.rrrrrrrrrr.', '..hsssssss..', '..swwesswwe.', '..sssssssss.', '..skwwwwwk..', '...sssss....'] },
  shield: { pal: P(SK.d, '#2a2230', '#3d5a8a'), top: '#3d5a8a', stripe: '#b8d0f0', pants: '#26324a', boots: '#161a26', bulk: 1, gun: 'shield', head: ['..cccccccc..', '.clcccccccC.', '.cccccccccC.', '.cgggggggggC', '.cgggggggggC', '.cCCCCCCCCC.', '..Csssss....', '...ssss.....'] },
  sniper: { pal: P(SK.c, '#2a2230', '#5b4a6b'), top: '#5b4a6b', stripe: '#8d78a6', pants: '#332a40', boots: '#1a1422', gun: 'rifle', head: ['...ccccc....', '..clccccc...', 'CCCCCCCCCCCC', '..hsssssss..', '..hsrrsske..', '..sssssssss.', '..cccccccc..', '...ccccc....'] },
  jet: { pal: P(SK.a, '#2a2230', '#ffb13d'), top: '#f3f0e6', tie: '#ffb13d', pants: '#3d4357', boots: '#1d1a26', gun: 'smg', back: '#c4562e', head: ['...hhhhhh...', '..hhhhhhhh..', '..CccccccC..', '..cggggggggc', '..cggggggggc', '..sssssssss.', '..sswwwwws..', '...sssss....'] },
  medic: { pal: P(SK.d, '#d08a4a', '#f6f3ea'), top: '#f6f3ea', stripe: '#46c46a', pants: '#8fd0a8', boots: '#4a7a66', gun: 'kit', head: ['...cccccc...', '..cccrrccc..', '..ccrrrrcc..', '..hhcrrcsh..', '..hskesske..', '..sssssssss.', '..ssswwss...', '...sssss....'] },
  wrecker: { pal: P(SK.b, '#1d1620', '#c4562e'), top: '#8a4a2e', stripe: '#ffb13d', pants: '#3a2b26', boots: '#1f1714', bulk: 1, gun: 'tube', head: ['..cccccccc..', '.clccccccccC', '.CCCCCCCCCCC', '..kkkkkkkkk.', '..kggkkkggk.', '..sssssssss.', '..hhhhhhhh..', '...hhhhh....'] },
  retiree: { pal: P('#a9b890', '#d8d8d8', '#c9b48a'), top: '#b8a47a', stripe: '#e8dcb8', pants: '#8a7a5a', boots: '#5a4c38', gun: 'cane', head: ['...hhhhh....', '..hhsssshh..', '..hssssssh..', '..ssrsssrs..', '..skrsskrs..', '..sssssssss.', '..sSkwkwkS..', '...sssss....'] },
  flamer: { pal: P(SK.d, '#2a2230', '#e07a2e'), top: '#e07a2e', stripe: '#ffe14a', pants: '#5a3a2a', boots: '#241a18', bulk: 1, gun: 'torch', back: '#b0b8c8', head: ['..cccccccc..', '.clcccccccC.', '.ccccccccccC', '.ckkkkkkkkC.', '.ckyykkyykC.', '.ckkkkkkkkC.', '.cCMMMMMMC..', '..CMMMMMC...'] },
  skier: { pal: P(SK.d, '#6b4a2a', '#e54b8a'), top: '#e54b8a', stripe: '#ffd1e6', pants: '#3a4a7a', boots: '#d8e4f4', gun: 'pole', head: ['....w.......', '...cccccc...', '..clccccccc.', '..wwwwwwwww.', '..cggggggggc', '..sssssssss.', '..ssSwwws...', '...sssss....'] },
  cloaker: { pal: P('#b8c0d8', '#2a2f45', '#3a4160'), top: '#3a4160', stripe: '#59627d', pants: '#252a40', boots: '#141726', gun: 'knife', head: ['...cccccc...', '..clccccccc.', '.cccccccccc.', '.ccCkkkkkkC.', '.ccgekkkgek.', '.cccccccccc.', '..CccccccC..', '...CCCCC....'] },
  consultant: { pal: P(SK.d, '#d8b04a', '#ffd23f'), top: '#2b2f45', stripe: '#ffd23f', tie: '#9a5cff', pants: '#2b2f45', boots: '#101020', gun: 'laptop', head: ['..hhhhhhhh..', '.hhhhhhhhhh.', '.hhhhhhhhsh.', '..hsssssss..', '..kkkkkkkkk.', '..skkkskkk..', '..sssssssss.', '..sswwwws...'] },
  exo: { pal: P(SK.d, '#2a2230', '#e8ecf4'), top: '#e8ecf4', stripe: '#5ab0ff', pants: '#a8b0c4', boots: '#5a6480', bulk: 1, robot: true, gun: 'orb', head: ['..cccccccc..', '.clcccccccC.', '.ckkkkkkkkkC', '.ckggggggkkC', '.ckgggggkkkC', '.ckkkkkkkkkC', '.cCCCCCCCCC.', '..CCCCCCCC..'] },
  enforcer: { pal: P(SK.c, '#1d1620', '#ffd23f'), top: '#d8a42a', stripe: '#fff3a0', tie: '#241c30', pants: '#3a2f1a', boots: '#1a140c', bulk: 1, gun: 'smg', head: ['...cccccc...', '..clccccccC.', '..cccccccccC', '..kkkkkkkkk.', '..kwkkkkwkk.', '..sssssssss.', '..shhhhhhs..', '...ssssss...'] },
  dummy: { pal: P('#d8b880', '#d8b880', '#d8b880'), top: '#c9a468', stripe: '#e5383b', pants: '#a8864e', boots: '#6b4a2a', head: ['...ssssss...', '..ssssssss..', '..ssssssss..', '..skskskss..', '..ssksskss..', '..skskskss..', '..ssssssss..', '...ssssss...'] },
};

export const FRAMES = ['idle0', 'idle1', 'run0', 'run1', 'run2', 'run3', 'run4', 'run5', 'jump', 'fall', 'climb0', 'climb1', 'melee', 'cheer'];
/** Leg offsets per frame: [front dx, front lift, back dx, back lift, body bob]. */
const LEG: Record<string, number[]> = { idle0: [1, 0, -2, 0, 0], idle1: [1, 0, -2, 0, 1], run0: [4, 1, -4, 0, 0], run1: [3, 0, -3, 2, 1], run2: [0, 0, 0, 3, 0], run3: [-3, 0, 4, 1, 0], run4: [-3, 2, 3, 0, 1], run5: [0, 3, 0, 0, 0], jump: [3, 3, -3, 1, -1], fall: [3, 1, -3, 2, 0], climb0: [3, 3, 2, 0, 0], climb1: [3, 0, 2, 3, 0], melee: [4, 0, -4, 0, 1], cheer: [2, 0, -3, 0, -1] };

export function person(L: Look & { gun?: string }, f: string, tell = false): Px {
  const p = new Px(32, 32), [fx, fl, bx, bl, bob] = LEG[f], b = L.bulk ?? 0, X = 16, G = 30;
  const leg = (dx: number, up: number, c: string, bo: string) => { const x = X - 1 + dx - 1; p.rect(X - 2 + (dx > 0 ? 1 : 0), G - 6, 3, 3, c); p.rect(x, G - 4 - up, 3, 3, c); p.rect(x, G - 2 - up, 4, 2, bo); };
  const ty = G - 12 + bob, w = 8 + b;
  if (L.cape) { p.rect(X - 6, ty + 1, 4, 7, L.cape).rect(X - 7, ty + 4, 2, 6, dk(L.cape, 0.3)); }
  if (L.back) { p.box(X - 7 - (b >> 1), ty, 4, 7, L.back); }
  leg(bx, bl, dk(L.pants, 0.3), dk(L.boots, 0.25)); leg(fx, fl, L.pants, L.boots);
  // Torso.
  p.rect(X - (w >> 1), ty, w, 7, L.top).rect(X - (w >> 1), ty, 2, 7, dk(L.top, 0.2)).rect(X - (w >> 1) + 1, ty, w - 2, 1, lt(L.top, 0.25)).rect(X - (w >> 1), ty + 6, w, 1, dk(L.pants, 0.2));
  if (L.stripe) p.rect(X - (w >> 1), ty + 3, w, 1, L.stripe).rect(X - 2, ty, 1, 6, L.stripe);
  if (L.tie) p.rect(X + 1, ty, 2, 1, L.tie).rect(X + 1, ty + 1, 1, 4, L.tie).rect(X + 2, ty + 3, 1, 2, dk(L.tie));
  if (L.robot) p.rect(X, ty + 2, 3, 2, '#3fd6c0').set(X + 1, ty + 5, '#e5383b');
  // Head. Cells are drawn 12 wide and face right.
  p.art(X - 6, ty - L.head.length + 1, L.head, L.pal);
  // Arms.
  const gl = L.glove ?? L.pal.s, arm = (x0: number, y0: number, x1: number, y1: number) => { p.line(x0, y0, x1, y1, dk(L.top, 0.12), 2).rect(x1, y1, 3, 2, gl); };
  if (f.startsWith('climb')) { arm(X + 1, ty + 1, X + 5, ty - (f === 'climb0' ? 4 : 0)); arm(X + 1, ty + 3, X + 5, ty + (f === 'climb0' ? 1 : -3)); }
  else if (f === 'melee') { arm(X, ty + 2, X + 7, ty + 1); p.rect(X + 10, ty - 1, 6, 2, '#d8e0ee').rect(X + 10, ty + 1, 5, 1, '#8a94ac').rect(X + 9, ty - 2, 1, 5, '#6b3f22'); }
  else if (f === 'cheer') { arm(X + 1, ty + 1, X + 5, ty - 6); arm(X - 3, ty + 1, X - 7, ty - 6); }
  else if (L.gun) gun(p, L.gun, X, ty + (tell ? -1 : 0), tell, arm);
  else arm(X, ty + 2, X + 3, ty + 4);
  return p.outline();
}
function gun(p: Px, k: string, X: number, y: number, tell: boolean, arm: (a: number, b: number, c: number, d: number) => void): void {
  const m = '#4a5268', l = '#8c96ae', d = '#262b3a', hot = tell ? '#fff3a0' : l;
  switch (k) {
    case 'smg': arm(X, y + 2, X + 3, y + 3); p.rect(X + 4, y + 2, 8, 2, m).rect(X + 4, y + 2, 8, 1, l).rect(X + 6, y + 4, 2, 3, d).rect(X + 12, y + 2, 1, 1, hot); break;
    case 'rifle': arm(X, y + 2, X + 3, y + 3); p.rect(X + 1, y + 2, 14, 2, d).rect(X + 1, y + 2, 14, 1, m).rect(X + 5, y, 4, 1, l).rect(X + 15, y + 2, 1, 1, tell ? '#ff4040' : l); break;
    case 'tube': arm(X, y + 1, X + 2, y + 2); p.rect(X - 5, y - 2, 18, 4, '#5a6a4a').rect(X - 5, y - 2, 18, 1, '#8a9a70').rect(X + 11, y - 3, 3, 6, tell ? '#ff7a3c' : '#3a442e'); break;
    case 'torch': arm(X, y + 3, X + 4, y + 4); p.rect(X + 5, y + 3, 7, 3, m).rect(X + 5, y + 3, 7, 1, l).rect(X + 12, y + 3, 2, 2, tell ? '#ffe14a' : '#ff7a3c'); break;
    case 'shield': p.rect(X + 5, y - 5, 4, 16, '#a9cdf2').rect(X + 5, y - 5, 1, 16, '#e4f3ff').rect(X + 8, y - 5, 1, 16, '#4c79ac').rect(X + 5, y + 1, 4, 3, '#3d5a8a').rect(X + 9, y + 2, 4, 2, d); break;
    case 'bag': arm(X, y + 2, X + 2, y + (tell ? -5 : 4)); p.rect(X + 2, y + (tell ? -9 : 5), 4, 4, '#3c4a30').set(X + 4, y + (tell ? -10 : 4), '#ffb13d'); break;
    case 'vest': arm(X, y + 2, X + 5, y - 2); for (let i = 0; i < 3; i++) p.rect(X - 3 + i * 3, y + 2, 2, 4, '#e5383b').set(X - 3 + i * 3, y + 1, tell ? '#ffffff' : '#ffe14a'); break;
    case 'kit': arm(X, y + 2, X + 4, y + 4); p.box(X + 5, y + 3, 7, 5, '#f6f3ea').rect(X + 8, y + 4, 1, 3, '#46c46a').rect(X + 7, y + 5, 3, 1, '#46c46a'); break;
    case 'cane': arm(X, y + 2, X + 6, y + (tell ? -1 : 2)); arm(X, y + 3, X + 6, y + 3); break;
    case 'pole': arm(X, y + 2, X + 4, y + 3); p.line(X + 5, y - 3, X + 9, y + 11, '#c8d4e8').rect(X + 4, y + 2, 8, 2, m).rect(X - 6, 30, 16, 1, '#ffd23f'); break;
    case 'knife': arm(X, y + 2, X + 5, y + 2); p.rect(X + 8, y + 1, 6, 1, '#e8eef8').rect(X + 8, y + 2, 5, 1, '#8a94ac'); break;
    case 'laptop': arm(X, y + 2, X + 3, y + 4); p.rect(X + 4, y + 5, 7, 1, m).rect(X + 10, y, 1, 5, l).rect(X + 9, y + 1, 1, 3, tell ? '#ffffff' : '#9a5cff'); break;
    case 'orb': arm(X, y + 2, X + 4, y + 3); p.box(X + 5, y + 1, 7, 4, '#a8b0c4').rect(X + 11, y + 2, 2, 2, tell ? '#ffffff' : '#5ab0ff'); break;
  }
}

/** Weapons, 28 by 14, grip at (7, 8). */
export function weapon(k: string): Px {
  const p = new Px(28, 14), s = '#8c96ae', m = '#566078', d = '#2a3042', w = '#8a5a34';
  const W: Record<string, () => void> = {
    rivet: () => p.box(4, 5, 14, 4, '#c98a3a').rect(17, 6, 6, 2, s).rect(6, 9, 3, 4, w).rect(11, 9, 3, 3, d).rect(20, 5, 1, 1, '#ffe14a'),
    nail: () => { p.box(3, 4, 11, 6, '#3b82c4').rect(14, 4, 9, 1, s).rect(14, 6, 9, 1, m).rect(14, 8, 9, 1, s).rect(22, 3, 2, 7, d).rect(6, 10, 3, 3, d).ell(9, 11, 3, 2.5, '#ffd23f'); },
    arc: () => { p.box(4, 5, 10, 5, '#3a3f58').rect(14, 6, 5, 1, s).rect(14, 8, 5, 1, s).set(20, 6, '#9ff3ff').set(21, 7, '#ffffff').set(20, 8, '#9ff3ff').rect(6, 10, 3, 3, '#ffe14a').rect(8, 3, 4, 2, '#ffe14a'); },
    pellet: () => p.rect(2, 6, 7, 3, w).rect(9, 5, 14, 2, m).rect(9, 7, 14, 2, d).rect(12, 9, 5, 2, w).rect(22, 5, 2, 4, '#ff7a3c').rect(6, 9, 2, 3, w),
    lob: () => p.box(5, 3, 17, 7, '#a8326e').rect(20, 2, 4, 9, d).rect(21, 4, 2, 5, '#17111f').rect(8, 10, 3, 3, d).rect(10, 1, 4, 2, '#ffd1e6'),
    harpoon: () => p.box(4, 6, 12, 4, '#1f7f78').rect(12, 7, 11, 1, s).line(23, 7, 20, 4, '#e8eef8').line(23, 7, 20, 10, '#e8eef8').rect(24, 7, 2, 1, '#ffffff').rect(6, 10, 3, 3, w).ell(8, 5, 3, 2.5, '#c8b48a'),
    saw: () => { p.box(4, 6, 9, 4, '#33284f').ell(17, 7, 5.5, 5.5, '#c8d0e0').ell(17, 7, 2.5, 2.5, '#6a4bb0'); for (const [x, y] of [[17, 1], [23, 7], [17, 13], [11, 7]]) p.set(x, y, '#ffffff'); p.rect(6, 10, 3, 3, d); },
    rico: () => p.box(6, 5, 11, 4, '#e8eef2').rect(17, 6, 3, 2, m).rect(7, 9, 3, 4, '#5b8f8a').rect(12, 5, 2, 4, '#e5383b').rect(11, 9, 3, 1, m),
    shock: () => p.box(3, 3, 12, 8, '#e0a030').rect(15, 5, 4, 4, s).rect(19, 6, 7, 2, m).rect(1, 2, 3, 3, d).rect(1, 9, 3, 3, d).rect(7, 5, 5, 1, '#2a2230').rect(7, 7, 5, 1, '#2a2230'),
    rail: () => p.rect(2, 7, 7, 3, '#4a5a7a').rect(8, 6, 18, 1, s).rect(8, 8, 18, 1, m).rect(10, 7, 14, 1, '#7ae0ff').rect(11, 3, 6, 2, d).rect(16, 3, 1, 2, '#7ae0ff').rect(7, 9, 3, 4, d),
    beam: () => p.box(4, 5, 10, 5, '#9aa7b8').rect(14, 6, 6, 3, '#66708a').rect(20, 6, 2, 3, '#ff5a7a').rect(6, 10, 3, 3, d).rect(7, 6, 4, 2, '#3fd6c0'),
    bean: () => p.box(5, 2, 10, 3, '#e8b06a').rect(15, 3, 5, 1, s).rect(7, 5, 2, 2, d).box(5, 8, 10, 3, '#c98a4a').rect(15, 9, 5, 1, s).rect(7, 11, 2, 2, d),
    flame: () => p.box(3, 4, 10, 6, '#c4562e').rect(13, 6, 8, 2, m).rect(21, 5, 2, 4, '#ffe14a').ell(7, 11, 4, 2.5, '#e0e6ee').rect(23, 6, 2, 2, '#ff7a3c'),
    chain: () => { p.box(2, 3, 11, 8, '#4a5a3a'); for (let i = 0; i < 4; i++) p.rect(13, 3 + i * 2, 11, 1, i % 2 ? m : s); p.rect(23, 2, 2, 9, d).rect(5, 11, 3, 3, d); },
    bazooka: () => p.box(1, 4, 23, 6, '#5a6a4a').rect(23, 3, 3, 8, '#3a442e').rect(0, 3, 2, 8, '#3a442e').rect(8, 10, 3, 4, d).rect(10, 2, 5, 2, '#ffd23f'),
    frost: () => p.box(4, 4, 11, 6, '#d8ecff').rect(15, 5, 6, 4, '#5ab0ff').rect(21, 6, 3, 2, '#ffffff').rect(6, 10, 3, 3, '#3a4a7a').rect(6, 5, 5, 2, '#5ab0ff'),
    laser: () => p.box(3, 5, 14, 5, '#e8ecf4').rect(17, 6, 7, 3, '#e5383b').rect(24, 7, 2, 1, '#ffffff').rect(6, 10, 3, 3, d).rect(6, 6, 6, 1, '#e5383b'),
    well: () => p.box(3, 3, 13, 8, '#2b2f45').ell(20, 7, 5, 5.5, '#6a4bb0').ell(20, 7, 2.8, 3.2, '#120a22').rect(6, 11, 3, 3, d).rect(6, 5, 6, 1, '#b48cff'),
    acid: () => p.box(3, 5, 10, 5, '#f6f3ea').rect(13, 6, 8, 2, '#46c46a').rect(4, 1, 7, 4, '#9be04a').rect(5, 0, 5, 1, '#d8ff8a').rect(6, 10, 3, 3, d).set(22, 7, '#d8ff8a'),
    buzz: () => { p.box(2, 4, 13, 7, '#c4562e').ell(19, 7, 6.5, 6.5, '#d8e0ee').ell(19, 7, 2, 2, d); for (let i = 0; i < 8; i++) p.set(19 + [0, 5, 7, 5, 0, -5, -7, -5][i], 7 + [-7, -5, 0, 5, 7, 5, 0, -5][i], '#ffffff'); },
  };
  (W[k] ?? W.rivet)();
  return p.outline();
}
export function hat(k: string): Px {
  const p = new Px(16, 12);
  if (k === 'cone') p.rect(3, 9, 10, 2, '#e8602c').rect(5, 6, 6, 3, '#ff7a3c').rect(5, 5, 6, 1, '#ffffff').rect(6, 2, 4, 3, '#ff7a3c').rect(7, 0, 2, 2, '#ff7a3c');
  if (k === 'crown') p.rect(3, 6, 10, 4, '#ffd23f').set(3, 4, '#ffd23f').set(3, 5, '#ffd23f').rect(7, 3, 2, 3, '#ffd23f').set(12, 4, '#ffd23f').set(12, 5, '#ffd23f').rect(7, 7, 2, 2, '#e5383b').set(4, 8, '#5ab0ff').set(11, 8, '#5ab0ff');
  if (k === 'pan') p.rect(3, 4, 9, 6, '#6b7288').rect(3, 4, 9, 1, '#aab4c4').rect(12, 5, 4, 1, '#3a3f52').rect(2, 9, 11, 1, '#3a3f52');
  if (k === 'propeller') p.rect(4, 6, 8, 4, '#e5383b').rect(7, 6, 2, 4, '#ffd23f').rect(7, 3, 2, 3, '#8c96ae').rect(2, 2, 12, 1, '#5ab0ff');
  if (k === 'plant') p.rect(5, 6, 6, 5, '#b8623a').rect(4, 5, 8, 1, '#d8845a').rect(7, 2, 2, 3, '#2f8f4e').ell(5, 3, 2.5, 1.8, '#46c46a').ell(11, 2, 2.5, 1.8, '#46c46a');
  if (k === 'halo') p.ell(8, 4, 7, 2.6, '#ffe98a').ell(8, 4, 4.6, 1.2, '#00000000');
  if (k === 'halo') for (let x = 4; x < 12; x++) p.clr(x, 4);
  return p.outline();
}
/** 56 by 56 bust: the in-game head scaled with EPX, on shoulders. */
export function portrait(L: Look, slate = false): Px {
  const s = new Px(14, 14); s.rect(1, 11, 12, 3, L.top).rect(1, 11, 12, 1, lt(L.top, 0.3)).rect(5, 10, 4, 2, L.pal.S ?? '#888888');
  if (L.stripe) s.rect(3, 11, 1, 3, L.stripe).rect(10, 11, 1, 3, L.stripe); if (L.tie || slate) s.rect(7, 11, 1, 3, L.tie ?? '#e5383b');
  s.art(1, 11 - L.head.length, L.head, L.pal);
  const p = s.x2().x2(), o = new Px(60, 60); o.blit(p, 2, 4);
  return o.outline();
}
export const SLATE: Look = { pal: P('#f0c8a8', '#d8dce8', '#2b2f45'), top: '#23263a', stripe: '#4a5070', tie: '#e5383b', pants: '#23263a', boots: '#101020', glove: '#f0c8a8', head: ['..hhhhhhh...', '.hhhhhhhhhh.', '.hHhhhhhhhh.', '.hhsssssss..', '.hskkssskk..', '.hsswessswe.', '..sssssssss.', '..ssSwwwwS..', '...sssssS...'] };
void mix; void grey;
