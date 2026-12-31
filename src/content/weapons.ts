// Projectile and weapon tables. Distances in px, times in ticks (60 per second).
export type Dmg = 'bullet' | 'blast' | 'fire' | 'shock' | 'melee' | 'crush' | 'acid' | 'ice';
export interface ShotDef {
  spd: number; life: number; dmg: number; tile: number; type: Dmg; size: number;
  g?: number; r?: number; blast?: number; pierce?: number; bounce?: number; fuse?: boolean; stick?: boolean;
  homing?: number; drag?: number; fire?: boolean; tileR?: number; trail?: string; boomerang?: boolean; ghost?: boolean;
}
export const SHOTS: Record<string, ShotDef> = {
  rivet: { spd: 9, life: 40, dmg: 2, tile: 1, type: 'bullet', size: 3 },
  nail: { spd: 8.5, life: 38, dmg: 1, tile: 1, type: 'bullet', size: 2 },
  arc: { spd: 13, life: 9, dmg: 2, tile: 1, type: 'shock', size: 5, pierce: 3 },
  pellet: { spd: 8, life: 15, dmg: 2, tile: 1, type: 'bullet', size: 3, fire: true },
  lob: { spd: 6, life: 90, dmg: 5, tile: 3, type: 'blast', size: 4, g: 0.16, r: 30, blast: 6 },
  harpoon: { spd: 10, life: 45, dmg: 5, tile: 3, type: 'bullet', size: 4, pierce: 4 },
  saw: { spd: 6.5, life: 80, dmg: 3, tile: 2, type: 'melee', size: 5, bounce: 3, pierce: 2 },
  rico: { spd: 9, life: 60, dmg: 3, tile: 1, type: 'bullet', size: 3, bounce: 3 },
  shock: { spd: 7, life: 9, dmg: 5, tile: 3, type: 'crush', size: 12, pierce: 9, tileR: 1 },
  rail: { spd: 15, life: 34, dmg: 9, tile: 5, type: 'bullet', size: 4, pierce: 9, ghost: true },
  beam: { spd: 14, life: 14, dmg: 1, tile: 1, type: 'fire', size: 3, pierce: 1 },
  bean: { spd: 9, life: 30, dmg: 1, tile: 1, type: 'bullet', size: 2 },
  dynamite: { spd: 5, life: 80, dmg: 0, tile: 0, type: 'blast', size: 4, g: 0.2, r: 52, blast: 14, bounce: 9, fuse: true },
  rocketlet: { spd: 5, life: 70, dmg: 4, tile: 3, type: 'blast', size: 4, r: 30, blast: 7, homing: 0.22, trail: 'smoke' },
  molotov: { spd: 5.5, life: 90, dmg: 2, tile: 1, type: 'fire', size: 4, g: 0.2, r: 34, blast: 4, fire: true },
  sticky: { spd: 6, life: 110, dmg: 0, tile: 0, type: 'blast', size: 4, g: 0.16, r: 46, blast: 14, stick: true, fuse: true },
  airbomb: { spd: 6, life: 140, dmg: 6, tile: 4, type: 'blast', size: 5, g: 0.1, r: 40, blast: 12, trail: 'smoke' },
  flame: { spd: 4.2, life: 20, dmg: 1, tile: 0, type: 'fire', size: 7, pierce: 9, drag: 0.96, fire: true },
  slug: { spd: 9.5, life: 40, dmg: 2, tile: 2, type: 'bullet', size: 3 },
  bazooka: { spd: 6, life: 90, dmg: 6, tile: 5, type: 'blast', size: 5, r: 44, blast: 14, trail: 'smoke' },
  frost: { spd: 6, life: 24, dmg: 1, tile: 0, type: 'ice', size: 6, pierce: 4, drag: 0.98 },
  laser: { spd: 15, life: 26, dmg: 2, tile: 4, type: 'fire', size: 3, pierce: 9, ghost: true },
  well: { spd: 4, life: 70, dmg: 0, tile: 0, type: 'crush', size: 6, r: 56, blast: 18, fuse: true, trail: 'well' },
  acidjet: { spd: 5.5, life: 40, dmg: 2, tile: 3, type: 'acid', size: 5, g: 0.12 },
  buzz: { spd: 7, life: 90, dmg: 4, tile: 4, type: 'melee', size: 8, bounce: 6, pierce: 9 },
  shell: { spd: 7.5, life: 60, dmg: 6, tile: 5, type: 'blast', size: 5, r: 36, blast: 10 },
  // Hostile.
  ebullet: { spd: 3.6, life: 90, dmg: 1, tile: 1, type: 'bullet', size: 3 },
  epellet: { spd: 4.4, life: 28, dmg: 1, tile: 1, type: 'bullet', size: 3 },
  egrenade: { spd: 4, life: 75, dmg: 0, tile: 0, type: 'blast', size: 4, g: 0.16, r: 34, blast: 6, bounce: 9, fuse: true },
  esniper: { spd: 10, life: 70, dmg: 2, tile: 2, type: 'bullet', size: 3 },
  erocket: { spd: 3.2, life: 130, dmg: 2, tile: 3, type: 'blast', size: 4, r: 34, blast: 7, trail: 'smoke' },
  ehoming: { spd: 2.4, life: 170, dmg: 2, tile: 2, type: 'blast', size: 4, r: 28, blast: 5, homing: 0.07, trail: 'smoke' },
  espit: { spd: 4, life: 90, dmg: 1, tile: 1, type: 'acid', size: 4, g: 0.12 },
  esnow: { spd: 4.4, life: 90, dmg: 1, tile: 2, type: 'crush', size: 7, g: 0.13 },
  eflame: { spd: 3.2, life: 24, dmg: 1, tile: 0, type: 'fire', size: 7, drag: 0.97, pierce: 9, fire: true },
  eorb: { spd: 2.2, life: 190, dmg: 1, tile: 1, type: 'shock', size: 5 },
  edart: { spd: 5, life: 90, dmg: 1, tile: 0, type: 'bullet', size: 3 },
  ebomb: { spd: 0, life: 200, dmg: 2, tile: 3, type: 'blast', size: 5, g: 0.12, r: 32, blast: 7 },
  ewave: { spd: 3.6, life: 46, dmg: 1, tile: 1, type: 'crush', size: 7, pierce: 9 },
  epaper: { spd: 2.8, life: 150, dmg: 1, tile: 0, type: 'bullet', size: 4 },
};
export interface WeaponDef { name: string; shot: string; rate: number; count?: number; spread?: number; spin?: number; recoil?: number; ammo?: number; lift?: number; sfx: string }
export const WEAPONS: Record<string, WeaponDef> = {
  coil:{name:'Arc Magnet',shot:'arc',rate:14,spread:.18,sfx:'beam',count:2},
  grout:{name:'Grout Pump',shot:'shock',rate:17,spread:.15,sfx:'rifle'},
  spray:{name:'Deck Hose',shot:'nail',rate:6,spread:1.6,count:3,sfx:'smg'},
  bow:{name:'Inspection Crossbow',shot:'rail',rate:31,spread:0,sfx:'rifle'},
  rivet: { name: 'Rivet Rifle', shot: 'rivet', rate: 7, spread: 0.25, sfx: 'rifle' },
  nail: { name: 'Rotary Nailgun', shot: 'nail', rate: 3, spread: 0.7, spin: 22, recoil: 0.12, sfx: 'nail' },
  arc: { name: 'Arc Welder', shot: 'arc', rate: 8, spread: 0.6, sfx: 'zap' },
  pellet: { name: 'Dragon Shotgun', shot: 'pellet', rate: 26, count: 6, spread: 1.5, recoil: 1.2, sfx: 'shotgun' },
  lob: { name: 'Pipe Mortar', shot: 'lob', rate: 24, lift: -2.2, sfx: 'thump' },
  harpoon: { name: 'Harpoon Gun', shot: 'harpoon', rate: 24, recoil: 0.6, sfx: 'harpoon' },
  saw: { name: 'Saw Blades', shot: 'saw', rate: 15, sfx: 'saw' },
  rico: { name: 'Ricochet Pistol', shot: 'rico', rate: 12, sfx: 'pistol' },
  shock: { name: 'Pneumatic Hammer', shot: 'shock', rate: 20, recoil: 0.8, sfx: 'hammer' },
  rail: { name: 'Survey Railgun', shot: 'rail', rate: 38, recoil: 1.6, sfx: 'rail' },
  beam: { name: 'Polish Laser', shot: 'beam', rate: 3, sfx: 'beam' },
  bean: { name: 'Twin Bean SMGs', shot: 'bean', rate: 4, count: 2, spread: 0.9, sfx: 'smg' },
  seam:{name:'Seam Saw',shot:'saw',rate:26,ammo:10,sfx:'saw'},
  foam:{name:'Foam Cannon',shot:'frost',rate:24,ammo:8,sfx:'frost'},
  flare:{name:'Signal Flare',shot:'flame',rate:35,ammo:6,sfx:'flame'},
  // Crate weapons: they replace the primary until the ammo runs out.
  flame: { name: 'Flamethrower', shot: 'flame', rate: 2, spread: 0.7, ammo: 160, sfx: 'flame' },
  chain: { name: 'Chain Gun', shot: 'slug', rate: 3, spread: 0.6, recoil: 0.1, ammo: 140, sfx: 'nail' },
  bazooka: { name: 'Bazooka', shot: 'bazooka', rate: 30, recoil: 1.4, ammo: 10, sfx: 'rocket' },
  frost: { name: 'Freeze Ray', shot: 'frost', rate: 4, spread: 0.5, ammo: 110, sfx: 'frost' },
  laser: { name: 'Laser Cutter', shot: 'laser', rate: 5, ammo: 90, sfx: 'beam' },
  well: { name: 'Pothole Launcher', shot: 'well', rate: 44, ammo: 6, sfx: 'well' },
  acid: { name: 'Drain Cleaner', shot: 'acidjet', rate: 5, spread: 0.6, lift: -1.1, ammo: 90, sfx: 'acid' },
  buzz: { name: 'Buzzsaw Cannon', shot: 'buzz', rate: 24, ammo: 16, sfx: 'saw' },
  mech: { name: 'Loader Cannon', shot: 'shell', rate: 18, recoil: 0.3, sfx: 'thump' },
};
export const CRATE_WEAPONS = ['flame', 'chain', 'bazooka', 'frost', 'laser', 'well', 'acid', 'buzz'];
export interface PowerDef { name: string; desc: string }
export const POWERS: Record<string, PowerDef> = {
  shield: { name: 'Hard Hat Shield', desc: 'Absorbs one hit' },
  ammo: { name: 'Special Refill', desc: 'Refills your special' },
  life: { name: 'Spare Contract', desc: 'One extra life' },
  overtime: { name: 'Overtime', desc: 'Double damage and fire rate' },
  jetpack: { name: 'Jetpack', desc: 'Hold jump to fly' },
  slowmo: { name: 'Coffee Break', desc: 'Enemies slow down' },
  mech: { name: 'Loader Mech', desc: 'Armour, cannon, no manners' },
};
