// Material table. Index in MATS is the tile id stored in the grid.
export interface Mat {
  name: string; solid: boolean; hp: number; armor: number;
  flam?: boolean; falls?: boolean; oneway?: boolean; climb?: boolean; deadly?: boolean;
  boom?: number; bounce?: boolean; conv?: number; ice?: boolean; regrow?: boolean; fluid?: boolean;
}
const m = (name: string, solid: boolean, hp: number, armor = 0, x: Partial<Mat> = {}): Mat => ({ name, solid, hp, armor, ...x });
export const MATS: Mat[] = [
  m('air', false, 0),
  m('dirt', true, 2),
  m('rock', true, 5),
  m('brick', true, 4),
  m('steel', true, 10, 2),
  m('bedrock', true, 255, 255),
  m('wood', true, 2, 0, { flam: true }),
  m('crate', true, 2, 0, { flam: true, falls: true }),
  m('ladder', false, 2, 0, { climb: true }),
  m('plank', false, 1, 0, { oneway: true, flam: true }),
  m('ice', true, 2, 0, { ice: true }),
  m('sand', true, 1, 0, { falls: true }),
  m('glass', true, 1),
  m('tnt', true, 1, 0, { boom: 46 }),
  m('spike', false, 3, 0, { deadly: true }),
  m('lava', false, 0, 0, { deadly: true, fluid: true }),
  m('acid', false, 0, 0, { deadly: true, fluid: true }),
  m('convL', true, 8, 1, { conv: -1 }),
  m('convR', true, 8, 1, { conv: 1 }),
  m('bounce', true, 3, 0, { bounce: true }),
  m('flesh', true, 2, 0, { regrow: true }),
  m('oil', true, 1, 0, { flam: true, boom: 30 }),
  m('door', true, 255, 255),
  m('grate', true, 7, 0),
  m('concrete', true, 6, 0),
];
export const T = {
  AIR: 0, DIRT: 1, ROCK: 2, BRICK: 3, STEEL: 4, BEDROCK: 5, WOOD: 6, CRATE: 7, LADDER: 8, PLANK: 9, ICE: 10, SAND: 11,
  GLASS: 12, TNT: 13, SPIKE: 14, LAVA: 15, ACID: 16, CONVL: 17, CONVR: 18, BOUNCE: 19, FLESH: 20, OIL: 21, DOOR: 22,
  GRATE: 23, CONCRETE: 24,
} as const;
export const SOLID = MATS.map((x) => x.solid);
/** Man-made tiles. Only these topple; natural ground anchors them. */
const NATURAL = new Set(['air', 'dirt', 'rock', 'bedrock', 'ladder', 'plank', 'ice', 'sand', 'spike', 'lava', 'acid', 'flesh', 'door']);
export const BUILT = MATS.map((x) => !NATURAL.has(x.name));
export const FLUID = MATS.map((x) => !!x.fluid);
