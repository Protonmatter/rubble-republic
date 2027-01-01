export const THEME_DUST: Record<string, string[]> = { jungle: ['#8a5a3c', '#6cc04a', '#5f3c28'], city: ['#a8aaba', '#6b6476'], desert: ['#eac678', '#c08a4e'], ice: ['#ffffff', '#a4d8f4', '#7a94b8'], bio: ['#b0506e', '#6a4668', '#b8e04a'], hq: ['#8a8c9c', '#4a4e68', '#ffd23f'], hub: ['#a8aaba', '#7a5a48'] };
export const SLOT_COLOR = ['#ff9d2e', '#4fb0ff', '#7dff8a', '#ff6fb0'];
export const LIGHT: Record<string, string> = { jungle: '#ffe0a0', city: '#c8b0ff', desert: '#fff0c0', ice: '#c8f0ff', bio: '#d8ff9a', hq: '#ff9aa8', hub: '#ffd0a0' };
/** How much taller than the common build someone is, in pixels. Shared by the art tools and the renderer. */
export const RISE: Record<string, number> = { mags: 1, ton: 2, sparks: 0, fuse: 0, vega: 3, hook: 1, whisper: 2, doc: 3, jill: 1, pigeon: 2, unit: 1, intern: 0, pip: -1, etta: 1, slate: 2, sniper: 3, shield: 2, wrecker: 2, enforcer: 2, consultant: 3, cloaker: 1, medic: 1, landlord: 1, flamer: 1, lobber: -1, bomber: -1, temp: -1, retiree: -1 };
/** How each hero runs: ticks per stride (more is heavier), bounce in pixels, forward lean in radians. */
export const GAIT: Record<string, [number, number, number]> = {
  mags: [9, 1, 0.06], ton: [13, 0.6, 0.02], sparks: [7, 2, 0.05], fuse: [7.5, 2.4, -0.04], vega: [10, 1.4, 0.14], hook: [11, 1.6, -0.06], whisper: [7, 0, 0.24],
  doc: [9.5, 0.8, 0], jill: [10, 1.4, 0.1], pigeon: [11, 0.8, -0.09], unit: [12, 0, 0], intern: [6, 2.2, 0.16], pip: [6.5, 2.6, 0.03], etta: [10.5, 1, 0.08],
};

/** Railway enemies borrow a sprite set but retain their own gameplay IDs. */
const enemySprites = new Map([
  ['fare', 'shield'],
  ['pointsman', 'watchman'],
  ['patcher', 'welder'],
]);
/** Sprites drawn 32 x 32 with the feet on row 30. Other enemies use 48 x 40 and row 38. */
const HUMAN = new Set([
  'rigger', 'watchman', 'skimmer', 'scrapper', 'welder', 'diver', 'surveyor', 'miner', 'guard', 'lobber',
  'bomber', 'shield', 'sniper', 'jet', 'medic', 'wrecker', 'retiree', 'flamer', 'skier', 'cloaker',
  'consultant', 'exo', 'enforcer', 'dummy', 'temp', 'porter', 'landlord',
]);
const enemySprite = (id: string): string => enemySprites.get(id) ?? id;
export const humanShaped = (id: string): boolean => HUMAN.has(enemySprite(id));
export function enemyFrame(id: string, frame: number): string {
  return `e/${enemySprite(id)}/${frame}`;
}
