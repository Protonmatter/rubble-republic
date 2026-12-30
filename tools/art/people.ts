// Heroes, humanoid enemies, weapons, portraits.
import { Px, dk, lt, mix } from './px.ts';
import { RISE } from '../../src/client/theme.ts';
type Pal = Record<string, string>;
interface Look { pal: Pal; head: string[]; top: string; pants: string; boots: string; glove?: string; stripe?: string; belt?: string; tie?: string; bulk?: number; robot?: boolean; cape?: string; back?: string;
  /** Shape. pads: shoulder armour, bare: arms in skin colour, coat: long tails, tail: hair or scarf that streams behind [colour, length, rows above the torso]. */
  pads?: string; bare?: boolean; coat?: string; tail?: [string, number, number]; sling?: string; pouch?: string; pack?: (p: Px, x: number, y: number) => void; over?: string; belly?: number }
const SK = { a: '#e8b088', b: '#8a5638', c: '#c98a5e', d: '#f2c9a4', e: '#5f3a28' };
const P = (skin: string, hair: string, hat: string, c2 = '#ffffff'): Pal => ({ s: skin, S: dk(skin, 0.28), h: hair, H: dk(hair, 0.4), c: hat, C: dk(hat, 0.35), l: lt(hat, 0.45), d: c2, D: dk(c2, 0.35), e: '#1b1426', w: '#f6f3ea', g: '#6fe3ff', G: '#2a88b8', k: '#241c30', m: '#aab4c4', M: '#66708a', r: '#e5383b', y: '#ffd23f' });

export const HERO_LOOK: Record<string, Look> = {
  pip: { over: '#48d6c4', pack: (p, x, y) => { p.rect(x - 3, y - 7, 2, 13, '#ffc750').rect(x - 3, y - 8, 7, 2, '#ffc750').rect(x + 2, y - 6, 1, 3, '#d8e0ee'); }, pal: P(SK.b, '#201b38', '#48d6c4'), top: '#307b88', stripe: '#a3ffdd', pants: '#34577a', boots: '#4b384a', glove: '#ffc750', head: [
    '..yy..yy....', '.ycllcccCy..', '.ycckggkcC..', '.CCCCCCCCCC.', '.hssssssss..', 'hhsswesswe..', '.hssssssss..', '.hhhSwwShh..', '..hhhhhhh...'] },
  etta: { coat: '#7a2436', pads: '#fc7242', pack: (p, x, y) => { p.box(x - 5, y, 4, 6, '#8c96ae').rect(x - 6, y - 3, 2, 3, '#ffcc7e'); }, pal: P(SK.c, '#6a2636', '#fc7242'), top: '#ad3348', stripe: '#ffcc7e', pants: '#432242', boots: '#20172a', glove: '#ffe4c8', head: [
    '.h..cccc....', 'hhclllcccC..', '.hccyyyycc..', 'hhCCCCCCCCCC', 'hhsGggGGggG.', 'hhsGGGGGGGG.', 'hhssssssss..', 'h.hssSwwss..', '...SssssS...'] },
  mags: { tail: ['#7a3b1e', 6, 3], pouch: '#ffd23f', over: '#ff9d2e', pal: P(SK.a, '#7a3b1e', '#ff9d2e'), top: '#ff9d2e', stripe: '#fff3a0', pants: '#46506b', boots: '#6b3f22', glove: '#d8c49a', head: [
    '....llcc....', '..lcccccc...', '.lccccccccc.', '.CCCCCCCCCCC', '.hhsssssss..', 'hhhsswesswe.', 'hhhsssssss..', '.hhsssSSss..', '..hSssssS...'] },
  ton: { pads: '#4fb0ff', bare: true, pouch: '#20242f', pal: P(SK.b, '#1d1620', '#4fb0ff'), top: '#3b82c4', stripe: '#d8ecff', pants: '#2f3547', boots: '#20242f', glove: '#b8c4d8', bulk: 4, head: [
    '...cccccc...', '..clccccccC.', '..CCCCCCCCCC', '..ssssssss..', '..skkkkkkkk.', '..skGGkkGGk.', '..ssssssss..', '..hhhhhhhh..', '...hhhhhh...'] },
  sparks: { sling: '#ffe14a', pack: (p, x, y) => { p.box(x - 5, y - 1, 5, 8, '#ffe14a').rect(x - 4, y + 1, 3, 1, '#2b2f42').rect(x - 4, y + 3, 3, 1, '#2b2f42').rect(x - 4, y - 4, 1, 3, '#9ff3ff').rect(x - 2, y - 3, 1, 2, '#9ff3ff'); }, pal: P(SK.e, '#23172b', '#ffe14a'), top: '#3a3f58', stripe: '#ffe14a', pants: '#2b2f42', boots: '#ffe14a', glove: '#ffe14a', head: [
    '..hhhhhhh...', '.hhhhhhhhh..', 'hhhhhhhhhhh.', 'hhcccccccccc', 'hhcggGcggGc.', 'hhccccccccc.', '.hhsssssss..', '.hhssswwss..', '..hSssssS...'] },
  fuse: { tail: ['#ffb13d', 4, 6], sling: '#ffe14a', bare: true, pouch: '#e5383b', pal: P(SK.d, '#ff5a3c', '#ff5a3c'), top: '#8b2f2a', stripe: '#ffb13d', pants: '#3a2b33', boots: '#1f1720', glove: '#1f1720', head: [
    '...y.h.y....', '..hyhhyhh...', '.hhhhyhhhy..', '.hhhhhhhhhh.', '.hhsssssss..', '.hsswesswe..', '.hsssssssss.', '..ssSwwwS...', '...SssssS...'] },
  vega: { tail: ['#2a1530', 8, 4], pads: '#ff6fb0', bare: true, pal: P(SK.c, '#2a1530', '#ff6fb0'), top: '#a8326e', stripe: '#ffd1e6', pants: '#3c2347', boots: '#241530', glove: '#241530', head: [
    '....hhhhh...', '..hhhhhhhhh.', '.hhHhhhhhhh.', 'hrrhhhhhhhs.', 'hrrhsssssss.', 'hhhhswesswe.', 'hhhhsssssss.', '.hhhsssrrs..', '.hh.SssssS..'] },
  hook: { sling: '#c8b48a', belly: 1, pack: (p, x, y) => { p.ell(x - 1, y + 3, 4, 4, '#c8b48a', 0.3).ell(x - 1, y + 3, 1.6, 1.6, '#4a4033'); }, pal: P(SK.a, '#d8a13a', '#3fd6c0'), top: '#1f7f78', stripe: '#c8fff4', pants: '#4a4033', boots: '#33291f', glove: '#7a5a34', bulk: 2, head: [
    '..cccccccc..', '.clccccccccC', '.CCCCCCCCCCC', '..hhssssss..', '..hsswesswe.', '..hssssssss.', '..hhhhhhhh..', '..hhhSSShh..', '...hhhhhh...'] },
  whisper: { tail: ['#b48cff', 10, 0], pal: P(SK.d, '#2b2440', '#6a4bb0', '#b48cff'), top: '#33284f', stripe: '#6a4bb0', pants: '#221a36', boots: '#151022', glove: '#6a4bb0', cape: '#6a4bb0', head: [
    '...cccccc...', '..clccccccc.', '.cccccccccc.', '.ccCCCCCCCC.', '.ccsssssss..', '.ccswesswe..', '.cccccccccc.', '..CcccccccC.', '...CCCCCC...'] },
  doc: { coat: '#e9eef2', pouch: '#e5383b', pal: P(SK.c, '#e8e8f0', '#7dff8a'), top: '#e9eef2', stripe: '#e5383b', pants: '#5b8f8a', boots: '#30404a', glove: '#8fe0d6', head: [
    '..hhhhhhh...', '.hhhhhhhhh..', '.hhhmmhhhhh.', '.hhmwwmsss..', '.hssmmsssss.', '.hskkkskkk..', '.sskgkskgk..', '..sswwwwww..', '...swwwww...'] },
  jill: { tail: ['#c0392b', 5, 1], bare: true, pack: (p, x, y) => { p.rect(x - 4, y - 6, 3, 13, '#8c96ae').rect(x - 6, y - 7, 7, 2, '#ffd23f').rect(x - 3, y + 7, 1, 4, '#d8e0ee'); }, pal: P(SK.d, '#c0392b', '#ffd08a'), top: '#c7782e', stripe: '#fff3a0', pants: '#3f4a63', boots: '#2a2230', glove: '#2a2230', bulk: 1, head: [
    '...rrrrrr...', '..rwrrwrrrr.', '.hrrrrrrrrr.', 'hhhhssssss..', 'hhsswesswe..', 'hhsssssssss.', 'hh.sssSSs...', 'hh.SssssS...', '.h..........'] },
  pigeon: { coat: '#3a4862', sling: '#c9d3e6', pack: (p, x, y) => { p.ell(x + 1, y - 3, 3, 2.4, '#aab4c8', 0.25).rect(x + 3, y - 6, 2, 2, '#8c96ae').set(x + 5, y - 5, '#ff9d2e').set(x + 4, y - 6, '#e5383b'); }, pal: P(SK.d, '#c9d3e6', '#4a5a7a'), top: '#4a5a7a', stripe: '#ffd23f', pants: '#2f394f', boots: '#1f2533', glove: '#f6f3ea', cape: '#3a4862', head: [
    '..cccccccc..', '..clccyccccC', '..CCCCCCCCCC', '..hsssssss..', '..hswesswgg.', '..hssssssgg.', '..hhhhhhhhh.', '..hhwwwwhh..', '...sssss....'] },
  unit: { pads: '#e0e6ee', pack: (p, x, y) => { p.box(x - 4, y, 4, 7, '#66708a').rect(x - 3, y - 2, 2, 2, '#ff7a3c'); }, pal: P('#9aa7b8', '#66708a', '#3fd6c0'), top: '#9aa7b8', stripe: '#3fd6c0', pants: '#66708a', boots: '#40485c', glove: '#e0e6ee', robot: true, bulk: 3, head: [
    '......r.....', '......M.....', '..mmmmmmmm..', '.mmwmmmmmmM.', '.mkkkkkkkkM.', '.mkggkkggkM.', '.mkkkkkkkkM.', '.mmMMMMMmmM.', '..MMMMMMMM..'] },
  intern: { over: '#c98a4a', pouch: '#f6f3ea', pal: P(SK.a, '#6b4a2a', '#e8b06a'), top: '#f3f0e6', stripe: '#c43b3b', tie: '#c43b3b', pants: '#4b4f6b', boots: '#2b2233', glove: SK.a, head: [
    '...hhhhhh...', '..hhhhhhhhh.', '.hhhhhhhhhh.', '.hhhsshhsh..', '.hhsssssss..', '.hskggkkggk.', '.sssggssggs.', '..sssswwss..', '...SssssS...'] },
};
const grey = '#7d8499';
export const FOE_LOOK: Record<string, Look & { gun?: string }> = {
  guard: { belly: 1, pouch: '#ffd23f', pal: P(SK.d, '#3a2b2b', '#59627d'), top: '#6f7893', tie: '#e5383b', pants: '#3d4357', boots: '#1d1a26', gun: 'smg', head: ['...cccccc...', '..clccycccC.', '..CCCCCCCCCC', '..hsssssss..', '..hskesske..', '..sssssssss.', '..ssSSSSs...', '...sssss....'] },
  lobber: { belly: 2, sling: '#26231c', pouch: '#3c4a30', pal: P(SK.c, '#2a2230', '#8a9a4a'), top: '#8a9a4a', stripe: '#d8e08a', pants: '#4a4a35', boots: '#26231c', gun: 'bag', head: ['...cccccc...', '..clcccccc..', '.cccccccccc.', '..hsssssss..', '..hskesske..', '..sssssssss.', '..hhhhhhh...', '...hhhhh....'] },
  bomber: { pal: P('#f0b090', '#3a2b2b', '#e5383b'), top: '#f3f0e6', tie: '#e5383b', pants: '#5a2b35', boots: '#241420', gun: 'vest', head: ['....h.h.....', '..hhhhhhh...', '.rrrrrrrrrr.', '..hsssssss..', '..swwesswwe.', '..sssssssss.', '..skwwwwwk..', '...sssss....'] },
  shield: { pads: '#8aa8d8', pal: P(SK.d, '#2a2230', '#3d5a8a'), top: '#3d5a8a', stripe: '#b8d0f0', pants: '#26324a', boots: '#161a26', bulk: 2, gun: 'shield', head: ['..cccccccc..', '.clcccccccC.', '.cccccccccC.', '.cgggggggggC', '.cgggggggggC', '.cCCCCCCCCC.', '..Csssss....', '...ssss.....'] },
  sniper: { coat: '#443752', pal: P(SK.c, '#2a2230', '#5b4a6b'), top: '#5b4a6b', stripe: '#8d78a6', pants: '#332a40', boots: '#1a1422', gun: 'rifle', head: ['...ccccc....', '..clccccc...', 'CCCCCCCCCCCC', '..hsssssss..', '..hsrrsske..', '..sssssssss.', '..cccccccc..', '...ccccc....'] },
  jet: { pal: P(SK.a, '#2a2230', '#ffb13d'), top: '#f3f0e6', tie: '#ffb13d', pants: '#3d4357', boots: '#1d1a26', gun: 'smg', back: '#c4562e', head: ['...hhhhhh...', '..hhhhhhhh..', '..CccccccC..', '..cggggggggc', '..cggggggggc', '..sssssssss.', '..sswwwwws..', '...sssss....'] },
  medic: { coat: '#e8ece8', pal: P(SK.d, '#d08a4a', '#f6f3ea'), top: '#f6f3ea', stripe: '#46c46a', pants: '#8fd0a8', boots: '#4a7a66', gun: 'kit', head: ['...cccccc...', '..cccrrccc..', '..ccrrrrcc..', '..hhcrrcsh..', '..hskesske..', '..sssssssss.', '..ssswwss...', '...sssss....'] },
  wrecker: { pads: '#ffb13d', bare: true, belly: 1, pal: P(SK.b, '#1d1620', '#c4562e'), top: '#8a4a2e', stripe: '#ffb13d', pants: '#3a2b26', boots: '#1f1714', bulk: 3, gun: 'tube', head: ['..cccccccc..', '.clccccccccC', '.CCCCCCCCCCC', '..kkkkkkkkk.', '..kggkkkggk.', '..sssssssss.', '..hhhhhhhh..', '...hhhhh....'] },
  retiree: { pal: P('#a9b890', '#d8d8d8', '#c9b48a'), top: '#b8a47a', stripe: '#e8dcb8', pants: '#8a7a5a', boots: '#5a4c38', gun: 'cane', head: ['...hhhhh....', '..hhsssshh..', '..hssssssh..', '..ssrsssrs..', '..skrsskrs..', '..sssssssss.', '..sSkwkwkS..', '...sssss....'] },
  flamer: { pads: '#5a3a2a', sling: '#ffe14a', pal: P(SK.d, '#2a2230', '#e07a2e'), top: '#e07a2e', stripe: '#ffe14a', pants: '#5a3a2a', boots: '#241a18', bulk: 2, gun: 'torch', back: '#b0b8c8', head: ['..cccccccc..', '.clcccccccC.', '.ccccccccccC', '.ckkkkkkkkC.', '.ckyykkyykC.', '.ckkkkkkkkC.', '.cCMMMMMMC..', '..CMMMMMC...'] },
  skier: { tail: ['#ffd1e6', 7, 1], pal: P(SK.d, '#6b4a2a', '#e54b8a'), top: '#e54b8a', stripe: '#ffd1e6', pants: '#3a4a7a', boots: '#d8e4f4', gun: 'pole', head: ['....w.......', '...cccccc...', '..clccccccc.', '..wwwwwwwww.', '..cggggggggc', '..sssssssss.', '..ssSwwws...', '...sssss....'] },
  cloaker: { tail: ['#59627d', 7, 1], pal: P('#b8c0d8', '#2a2f45', '#3a4160'), top: '#3a4160', stripe: '#59627d', pants: '#252a40', boots: '#141726', gun: 'knife', head: ['...cccccc...', '..clccccccc.', '.cccccccccc.', '.ccCkkkkkkC.', '.ccgekkkgek.', '.cccccccccc.', '..CccccccC..', '...CCCCC....'] },
  consultant: { pal: P(SK.d, '#d8b04a', '#ffd23f'), top: '#2b2f45', stripe: '#ffd23f', tie: '#9a5cff', pants: '#2b2f45', boots: '#101020', gun: 'laptop', head: ['..hhhhhhhh..', '.hhhhhhhhhh.', '.hhhhhhhhsh.', '..hsssssss..', '..kkkkkkkkk.', '..skkkskkk..', '..sssssssss.', '..sswwwws...'] },
  exo: { pal: P(SK.d, '#2a2230', '#e8ecf4'), top: '#e8ecf4', stripe: '#5ab0ff', pants: '#a8b0c4', boots: '#5a6480', bulk: 1, robot: true, gun: 'orb', head: ['..cccccccc..', '.clcccccccC.', '.ckkkkkkkkkC', '.ckggggggkkC', '.ckgggggkkkC', '.ckkkkkkkkkC', '.cCCCCCCCCC.', '..CCCCCCCC..'] },
  enforcer: { pads: '#ffd23f', belly: 1, pal: P(SK.c, '#1d1620', '#ffd23f'), top: '#d8a42a', stripe: '#fff3a0', tie: '#241c30', pants: '#3a2f1a', boots: '#1a140c', bulk: 3, gun: 'smg', head: ['...cccccc...', '..clccccccC.', '..cccccccccC', '..kkkkkkkkk.', '..kwkkkkwkk.', '..sssssssss.', '..shhhhhhs..', '...ssssss...'] },
  temp: { pal: P(SK.a, '#8a5a34', '#c8d4e8'), top: '#c8d8f0', tie: '#5ab0ff', pants: '#8a7f9a', boots: '#4a4058', gun: 'stapler', head: ['...hhhhh....', '..hhhhhhhh..', '..hhhhhhhh..', '..hsssssss..', '..hswesswe..', '..sssssssss.', '..sssswws...', '...sssss....'] },
  porter: { pal: P(SK.b, '#1d1620', '#4fb0ff'), top: '#2f6f9a', stripe: '#ffe14a', pants: '#28546f', boots: '#1a1a26', gun: 'hose', over: '#ffe14a', bulk: 1,
    pack: (p, x, y) => { p.box(x - 7, y - 6, 6, 13, '#e5383b').rect(x - 6, y - 8, 4, 2, '#8c96ae').rect(x - 7, y - 1, 6, 2, '#fff3a0'); }, head: ['..cccccccc..', '..clccccccC.', '..CCCCCCCCCC', '..sssssssss.', '..swwesswwe.', '..sssssssss.', '..sskkkkks..', '...sssss....'] },
  landlord: { pal: P(SK.d, '#4a3a2a', '#2a1a3a'), top: '#7a2450', tie: '#ffd23f', pants: '#3a1a30', boots: '#120a18', gun: 'smg', coat: '#5a1a40', pads: '#d8c49a', belly: 3, bulk: 2, head: ['..cccccccc..', '..cccccccc..', '..crrrrrrc..', 'cccccccccccc', '..hsssssss..', '..hskgsskg..', '..hhsssssss.', '..hhSSSSwwy.', '...sssss....'] },
  dummy: { pal: P('#d8b880', '#d8b880', '#d8b880'), top: '#c9a468', stripe: '#e5383b', pants: '#a8864e', boots: '#6b4a2a', head: ['...ssssss...', '..ssssssss..', '..ssssssss..', '..skskskss..', '..ssksskss..', '..skskskss..', '..ssssssss..', '...ssssss...'] },
};

export const FRAMES = ['idle0', 'idle1', 'run0', 'run1', 'run2', 'run3', 'run4', 'run5', 'jump', 'fall', 'climb0', 'climb1', 'melee', 'cheer', 'wind', 'carry', 'flail0', 'flail1', 'land'];
/** Leg offsets per frame: [front dx, front lift, back dx, back lift, body bob, lean]. */
const LEG: Record<string, number[]> = {
  idle0: [2, 0, -3, 0, 0, 0], idle1: [2, 0, -3, 0, 1, 0], run0: [5, 1, -5, 1, 0, 2], run1: [4, 0, -4, 3, 1, 2], run2: [0, 0, -2, 4, 0, 1], run3: [-4, 1, 5, 1, 0, 2], run4: [-4, 3, 4, 0, 1, 2], run5: [-2, 4, 0, 0, 0, 1],
  jump: [4, 5, -4, 1, -1, 1], fall: [4, 1, -4, 4, 0, 0], climb0: [3, 4, 2, 0, 0, 0], climb1: [3, 0, 2, 4, 0, 0], melee: [6, 0, -5, 0, 1, 3], cheer: [3, 0, -3, 0, -1, 0],
  wind: [3, 0, -5, 0, 1, -2], carry: [3, 0, -3, 0, 1, 0], flail0: [5, 3, -5, 1, 0, 1], flail1: [-4, 1, 4, 4, 0, 1], land: [4, 0, -4, 0, 3, 0],
};

export function person(L: Look & { gun?: string }, f: string, tell = false, rise = 0): Px {
  const p = new Px(32, 32), [fx, fl, bx, bl, bob, lean] = LEG[f], b = L.bulk ?? 0, X = 16, G = 30, n = FRAMES.indexOf(f);
  const ty = G - 12 - rise + bob, w = 8 + b, x0 = X - (w >> 1), hip = ty + 6, tx = x0 + (lean > 0 ? 1 : lean < 0 ? -1 : 0);
  const leg = (dx: number, up: number, c: string, bo: string) => {
    const foot = G - 2 - up, hx = X - 2 + (dx > 0 ? 1 + (b >> 2) : -(b >> 2)), kx = hx + Math.round(dx * 0.6) + (up > 1 ? 1 : 0), ky = Math.round((hip + foot) / 2);
    p.line(hx, hip, kx, ky, c, 3).line(kx, ky, X - 2 + dx, foot - 2, c, 3).rect(X - 2 + dx, foot, 4 + (b > 2 ? 1 : 0), 2, bo).rect(X - 2 + dx, foot, 3, 1, lt(bo, 0.22));
  };
  // Hair, scarves and coats stream behind, further the faster the pose.
  const flow = f.startsWith('run') || f === 'melee' ? 2 : f === 'fall' || f.startsWith('flail') ? 1 : 0;
  if (L.tail) { const [c, len, up] = L.tail; for (let i = 0; i < len; i++) { const y = ty - up + (flow === 2 ? Math.round(Math.sin(i * 0.9 + n * 1.9) * 1.2) : flow ? -i : Math.round(i * 0.8 + (n & 1) * 0.5)), x = X - 4 - (flow === 2 ? i : flow ? i * 0.6 : 2 + i * 0.25); p.rect(x, y, 2, i > len - 3 ? 1 : 3, i % 3 === 2 ? dk(c, 0.2) : c); } }
  if (L.coat) { const c = L.coat, k = flow === 2 ? 4 : flow ? 3 : 1; p.rect(tx - 1, ty + 4, w + 1, 5, dk(c, 0.18)); for (let i = 0; i < 6 + rise; i++) p.rect(tx - Math.round((i * k) / 5), ty + 6 + i - (flow === 2 ? i >> 1 : 0), 4, 1, i & 1 ? c : dk(c, 0.12)); }
  if (L.cape) p.rect(X - 6 - flow, ty + 1, 4 + flow, 7, L.cape).rect(X - 7 - flow * 2, ty + 4, 3, 6 - flow, dk(L.cape, 0.3));
  if (L.back) p.box(X - 7 - (b >> 1), ty, 4, 7, L.back);
  L.pack?.(p, tx, ty);
  leg(bx, bl, dk(L.pants, 0.3), dk(L.boots, 0.25)); leg(fx, fl, L.pants, L.boots);
  // Torso, lit from the upper left, wider at the shoulders.
  const top = L.top, bel = L.belly ?? 0;
  p.rect(tx, ty, w, 7, top).rect(tx, ty + 1, 2, 6, dk(top, 0.22)).rect(tx + 1, ty, w - 2, 1, lt(top, 0.35)).rect(tx + w - 1, ty + 1, 1, 3, lt(top, 0.2)).rect(tx + 1, ty + 5, w - 2, 1, dk(top, 0.14));
  if (bel) p.rect(tx + w - 1, ty + 3, bel + 1, 4, top).rect(tx + w - 1 + bel, ty + 3, 1, 3, lt(top, 0.2));
  p.rect(tx, ty + 6, w + bel, 1, dk(L.pants, 0.35)).rect(tx + (w >> 1), ty + 6, 2, 1, L.pouch ?? '#ffd23f');
  if (L.over) p.rect(tx + 2, ty, 1, 4, L.over).rect(tx + w - 3, ty, 1, 4, L.over).rect(tx + 2, ty + 3, w - 4, 3, L.over).rect(tx + 2, ty + 5, w - 4, 1, dk(L.over, 0.25));
  else if (L.stripe) p.rect(tx, ty + 3, w, 1, L.stripe).rect(X - 2, ty, 1, 6, L.stripe);
  if (L.sling) p.line(tx + 1, ty + 5, tx + w - 2, ty, L.sling).line(tx + 1, ty + 6, tx + w - 2, ty + 1, dk(L.sling, 0.3));
  if (L.tie) p.rect(X + 1, ty, 2, 1, L.tie).rect(X + 1, ty + 1, 1, 4, L.tie).rect(X + 2, ty + 3, 1, 2, dk(L.tie));
  if (L.robot) p.rect(X, ty + 2, 3, 2, '#3fd6c0').set(X + 1, ty + 5, '#e5383b');
  if (L.pouch) p.rect(tx, ty + 6, 2, 3, L.pouch).rect(tx + w - 2, ty + 7, 2, 2, dk(L.pouch, 0.2));
  // Head. Cells are drawn 12 wide and face right.
  p.art(X - 6 + (lean > 1 ? 1 : lean < 0 ? -1 : 0), ty - L.head.length + 1 + (f === 'land' ? 1 : 0), L.head, L.pal);
  // Arms.
  const gl = L.glove ?? L.pal.s, sl = L.bare ? dk(L.pal.s, 0.1) : dk(top, 0.12), t = b > 2 ? 3 : 2;
  const arm = (ax: number, ay: number, ex: number, ey: number) => { p.line(ax, ay, ex, ey, sl, t).rect(ex, ey, 3, t, gl); };
  const swing = [0, 0, -3, -2, 1, 3, 2, -1][n] ?? 0;
  if (f.startsWith('climb')) { arm(X + 1, ty + 1, X + 5, ty - (f === 'climb0' ? 5 : 0)); arm(X + 1, ty + 3, X + 5, ty + (f === 'climb0' ? 1 : -4)); }
  else if (f === 'melee') { arm(X, ty + 2, X + 7, ty + 1); arm(X - 2, ty + 2, X - 6, ty + 4); }
  else if (f === 'wind') { arm(X - 1, ty + 1, X - 8, ty - 3); arm(X + 1, ty + 2, X + 4, ty + 3); }
  else if (f === 'cheer' || f === 'carry') { arm(X + 1, ty + 1, X + 5, ty - 7); arm(X - 3, ty + 1, X - 7, ty - 7); }
  else if (f.startsWith('flail')) { const k = f === 'flail0' ? 1 : 0; arm(X + 1, ty + 1, X + 6, ty - 6 + k * 3); arm(X - 3, ty + 1, X - 8, ty - 3 - k * 3); }
  else if (L.gun) gun(p, L.gun, X, ty + (tell ? -1 : 0), tell, arm);
  else { if (swing) arm(X - 2, ty + 2, X - 4 - swing, ty + 4); arm(X, ty + 2, X + 3, ty + 4); }
  if (L.pads) p.rect(tx - 1, ty - 1, 4, 3, L.pads).rect(tx - 1, ty - 1, 4, 1, lt(L.pads, 0.4)).rect(tx + w - 3, ty - 1, 4, 3, dk(L.pads, 0.12)).rect(tx + w - 3, ty - 1, 4, 1, lt(L.pads, 0.25));
  return p.outline();
}
/** What each hero swings, 26 by 26, held at the left middle. */
// Shared workwear with a distinct silhouette and palette for each dock trade.
for(const [name,base,skin,coat,accent] of [
  ['bruno','ton',SK.b,'#b34545','#ffe169'],['connie','pip',SK.e,'#d58a49','#b4edd8'],
  ['redline','sparks',SK.c,'#228aba','#fc534b'],['inspector','doc',SK.a,'#30545c','#92efbe']
]){
  HERO_LOOK[name]={...HERO_LOOK[base],top:coat,stripe:accent,pants:'#22314c',pal:P(skin,'#392836',coat),
    pack:(p,x,y)=>{p.box(x-5,y-3,5,11,coat).rect(x-4,y-1,3,4,accent);
      if(name==='bruno')p.rect(x-6,y-6,7,3,accent);
      if(name==='redline')p.rect(x-5,y-10,2,10,'#73deff');
      if(name==='inspector')p.line(x-4,y,x-11,y-8,accent);}};
}
for(const [name,base,coat,accent] of [
  ['rigger','lobber','#a15d41','#ffcb45'],['watchman','sniper','#294958','#94ffee'],
  ['skimmer','jet','#206580','#f9a64f'],['scrapper','shield','#953f37','#ffdf5f'],
  ['welder','medic','#388075','#87f3db'],['diver','cloaker','#393871','#76ebff'],
  ['surveyor','guard','#733153','#ff9478'],['miner','wrecker','#70492a','#f6d877']
]) FOE_LOOK[name]={...FOE_LOOK[base],top:coat,stripe:accent,pants:'#26233b',pal:P(SK.c,'#1a1e2f',coat),pads:accent};

export function tool(k: string): Px {
  const p = new Px(28, 24), s = '#d8e0ee', m = '#8a94ac', d = '#2a3042', w = '#8a5a34', y = 12;
  const W: Record<string, () => void> = {
    bruno:()=>p.rect(3,y,17,2,s).box(17,y-6,4,12,'#915a45').rect(15,y+6,9,2,s),
    connie:()=>p.rect(3,y,17,2,'#ee9f43').box(16,y-4,6,8,s),
    redline:()=>p.box(3,y-3,16,6,'#3076a3').rect(17,y-2,6,4,'#8befee'),
    inspector:()=>p.rect(1,y,19,2,s).box(18,y-5,4,10,'#8bdf99'),
    mags: () => p.rect(2, y, 18, 2, '#e5383b').rect(2, y, 18, 1, '#ff7a70').rect(19, y - 3, 2, 5, '#e5383b').rect(20, y - 4, 4, 2, s),
    ton: () => p.box(2, y - 5, 9, 11, '#4fb0ff').rect(9, y - 4, 2, 9, s),
    sparks: () => p.rect(2, y - 3, 9, 1, '#e5383b').rect(2, y + 3, 9, 1, '#17111f').box(11, y - 5, 7, 4, '#ff9d2e').box(11, y + 2, 7, 4, '#46c46a').line(18, y - 3, 23, y, '#9ff3ff').line(18, y + 3, 23, y, '#ffffff'),
    fuse: () => p.rect(2, y, 11, 3, '#e5383b').rect(11, y, 2, 3, s).ell(18, y + 1, 5, 4, '#ff7a3c').ell(18, y + 1, 3, 2.4, '#ffe14a').ell(17, y + 1, 1.4, 1.2, '#ffffff'),
    vega: () => p.rect(2, y - 1, 9, 4, '#3c2347').box(10, y - 4, 7, 8, '#241530').rect(16, y - 5, 2, 9, s),
    hook: () => p.rect(2, y, 15, 2, w).line(17, y, 22, y - 3, s, 2).line(22, y - 3, 23, y + 3, s, 2).line(23, y + 4, 19, y + 5, s, 2),
    whisper: () => p.rect(2, y, 4, 3, '#33284f').line(6, y, 24, y - 4, s, 2).line(6, y + 1, 24, y - 3, m).rect(6, y - 2, 1, 6, '#b48cff'),
    doc: () => p.box(3, y - 1, 11, 4, '#e8f4ff').rect(6, y, 6, 2, '#7dff8a').rect(1, y - 2, 2, 6, m).rect(14, y, 9, 1, s),
    jill: () => p.box(2, y - 4, 9, 9, '#ffd23f').rect(3, y - 6, 3, 13, d).rect(11, y - 1, 11, 3, s).rect(22, y, 3, 1, '#ffffff'),
    pigeon: () => p.rect(2, y - 7, 9, 14, '#4a5a7a').rect(9, y - 9, 4, 18, '#3a4862').rect(13, y - 6, 1, 12, '#c9d3e6').rect(17, y - 4, 1, 8, '#ffffff').rect(21, y - 2, 1, 4, '#ffffff'),
    unit: () => p.rect(2, y - 1, 11, 4, m).rect(2, y - 1, 11, 1, s).box(12, y - 5, 10, 11, '#e0e6ee').rect(20, y - 4, 2, 9, m).rect(4, y - 3, 3, 2, '#ff5a7a'),
    intern: () => p.rect(3, y - 3, 13, 3, '#c43b3b').rect(3, y - 3, 13, 1, '#ff8a80').rect(3, y + 2, 13, 2, m).rect(3, y - 1, 3, 3, d).set(18, y, s).set(20, y - 2, s),
    pip: () => p.rect(2, y, 9, 1, '#ffc750').box(11, y - 7, 13, 13, '#c98f4e').line(11, y - 7, 23, y + 5, '#7a5028').rect(16, y - 9, 3, 2, m),
    etta: () => { p.box(2, y - 4, 8, 9, '#fc7242'); for (let i = 0; i < 7; i++) p.rect(10 + i * 2, y - 4 + (i >> 1), 2, 9 - (i & ~1), i & 1 ? m : s); },
  };
  (W[k] ?? W.mags)(); return p.outline();
}
function gun(p: Px, k: string, X: number, y: number, tell: boolean, arm: (a: number, b: number, c: number, d: number) => void): void {
  const m = '#4a5268', l = '#8c96ae', d = '#262b3a', hot = tell ? '#fff3a0' : l;
  switch (k) {
    case 'stapler': arm(X, y + 2, X + 4, y + 2); p.rect(X + 6, y + 1, 5, 2, '#c43b3b').rect(X + 6, y + 4, 4, 1, m).rect(X + 11, y + 1, 1, 1, hot); break;
    case 'hose': arm(X, y + 3, X + 3, y + 4); p.line(X - 4, y + 7, X + 4, y + 5, d).rect(X + 5, y + 3, 7, 2, l).rect(X + 12, y + 2, 2, 4, tell ? '#ffe14a' : m); break;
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
    coil:()=>p.box(4,4,17,6,'#a3403c').rect(15,4,8,2,s).rect(15,8,8,2,s).rect(9,5,3,4,'#ffe165'),
    grout:()=>p.box(3,5,18,6,'#edb563').box(7,1,8,5,s).rect(20,6,4,3,s),
    spray:()=>p.box(4,4,13,7,'#337ada').rect(16,6,8,3,s).rect(21,5,2,5,'#77eafa'),
    bow:()=>p.box(5,6,17,3,'#43514f').line(16,1,20,7,'#afffcd').line(20,7,16,12,'#afffcd').rect(10,6,15,1,s),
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
  if(k==='buoy')p.ell(8,5,7,3,'#fb5937').rect(6,2,4,6,'#fff8b4');
  if(k==='captain')p.box(1,2,14,5,'#fff9e2').rect(3,7,13,2,'#22314c').rect(7,3,3,3,'#efa232');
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
