import type { Dmg } from './weapons.ts';
export interface EnemyDef {
  name: string; hp: number; w: number; h: number; ai: string; spd: number; shot?: string; rate?: number; burst?: number;
  range?: number; react?: number; res?: Partial<Record<Dmg, number>>; score: number; mech?: boolean; boss?: boolean; fly?: boolean;
  revive?: boolean; contact?: boolean; spread?: number;
  /** Chance to panic when something terrible happens nearby. Missing means never. */
  fear?: number; light?: boolean; attacks?: string[][]; move?: string; intro?: string;
}
export const ENEMIES: Record<string, EnemyDef> = {
  temp: { name: 'Agency Temp', hp: 1, w: 10, h: 15, ai: 'walker', spd: 0.8, shot: 'epellet', rate: 150, burst: 1, range: 130, react: 52, fear: 1, light: true, score: 5 },
  porter: { name: 'Gas Porter', hp: 2, w: 11, h: 16, ai: 'walker', spd: 0.7, shot: 'epellet', rate: 170, burst: 1, range: 120, react: 50, fear: 1, light: true, score: 15 },
  guard: { name: 'Car Park Guard', hp: 3, w: 10, h: 16, ai: 'walker', spd: 0.9, shot: 'ebullet', rate: 70, burst: 2, range: 190, react: 34, fear: 0.8, light: true, score: 10 },
  lobber: { name: 'Lobber', hp: 3, w: 10, h: 16, ai: 'thrower', spd: 0.8, shot: 'egrenade', rate: 110, range: 170, react: 36, fear: 0.8, light: true, score: 15 },
  landlord: { name: 'Absentee Landlord', hp: 9, w: 11, h: 17, ai: 'walker', spd: 1.0, shot: 'ebullet', rate: 84, burst: 3, range: 200, react: 40, fear: 0.5, light: true, score: 100 },
  bomber: { name: 'Overachiever', hp: 2, w: 10, h: 16, ai: 'bomber', spd: 2.0, react: 22, range: 220, light: true, score: 15 },
  shield: { name: 'Riot Clerk', hp: 6, w: 12, h: 17, ai: 'shield', spd: 0.7, shot: 'epellet', rate: 90, burst: 1, range: 110, react: 34, score: 25 },
  hound: { name: 'Audit Hound', hp: 2, w: 16, h: 11, ai: 'rush', spd: 2.3, react: 18, range: 240, contact: true, light: true, score: 15 },
  sniper: { name: 'Window Sniper', hp: 2, w: 10, h: 16, ai: 'sniper', spd: 0, shot: 'esniper', rate: 150, range: 380, react: 50, fear: 0.4, light: true, score: 25 },
  jet: { name: 'Jetpack Rep', hp: 3, w: 11, h: 17, ai: 'fly', spd: 1.2, shot: 'ebullet', rate: 85, burst: 2, range: 220, react: 30, fly: true, score: 25 },
  turret: { name: 'Meter Turret', hp: 8, w: 14, h: 14, ai: 'turret', spd: 0, shot: 'ebullet', rate: 80, burst: 3, range: 230, react: 34, mech: true, res: { fire: 0.3, shock: 2 }, score: 25 },
  medic: { name: 'Wellness Officer', hp: 4, w: 10, h: 16, ai: 'medic', spd: 1.0, range: 200, react: 20, fear: 1, light: true, score: 35 },
  burrow: { name: 'Sand Middle-Manager', hp: 5, w: 18, h: 14, ai: 'burrow', spd: 1.5, range: 210, react: 20, contact: true, score: 30 },
  wrecker: { name: 'Wrecker', hp: 5, w: 11, h: 17, ai: 'walker', spd: 0.7, shot: 'erocket', rate: 140, burst: 1, range: 230, react: 42, fear: 0.35, light: true, score: 35 },
  retiree: { name: 'Mandatory Retiree', hp: 3, w: 10, h: 16, ai: 'rush', spd: 1.0, react: 26, range: 200, contact: true, revive: true, res: { fire: 2.5 }, light: true, score: 20 },
  flamer: { name: 'Hot Prospect', hp: 5, w: 11, h: 17, ai: 'flamer', spd: 0.9, shot: 'eflame', rate: 90, burst: 14, range: 78, react: 30, res: { fire: 0 }, fear: 0.4, light: true, score: 30 },
  yeti: { name: 'Yeti Temp', hp: 10, w: 18, h: 24, ai: 'thrower', spd: 0.7, shot: 'esnow', rate: 95, range: 210, react: 34, res: { ice: 0 }, score: 45 },
  skier: { name: 'Offsite Skier', hp: 2, w: 12, h: 16, ai: 'walker', spd: 2.0, shot: 'ebullet', rate: 60, burst: 1, range: 170, react: 22, fear: 0.8, light: true, score: 20 },
  drone: { name: 'Hover Drone', hp: 2, w: 13, h: 9, ai: 'fly', spd: 1.5, shot: 'ebullet', rate: 100, burst: 1, range: 210, react: 26, mech: true, fly: true, res: { shock: 3 }, score: 15 },
  cloaker: { name: 'Quiet Quitter', hp: 3, w: 10, h: 16, ai: 'cloaker', spd: 1.7, react: 16, range: 180, contact: true, light: true, score: 35 },
  crawler: { name: 'Mould Crawler', hp: 3, w: 14, h: 10, ai: 'crawler', spd: 1.0, range: 200, react: 1, contact: true, score: 15 },
  spitter: { name: 'Reflux Spitter', hp: 5, w: 14, h: 15, ai: 'thrower', spd: 0, shot: 'espit', rate: 80, burst: 2, range: 210, react: 26, res: { acid: 0, fire: 2 }, score: 25 },
  nest: { name: 'Synergy Nest', hp: 22, w: 28, h: 28, ai: 'nest', spd: 0, rate: 170, range: 300, react: 1, res: { fire: 1.5 }, score: 80 },
  mite: { name: 'Synergy Mite', hp: 1, w: 9, h: 7, ai: 'rush', spd: 1.7, react: 6, range: 300, contact: true, light: true, score: 5 },
  leech: { name: 'Pension Leech', hp: 4, w: 14, h: 9, ai: 'leech', spd: 1.0, react: 20, range: 190, contact: true, light: true, score: 20 },
  consultant: { name: 'Consultant', hp: 4, w: 10, h: 18, ai: 'tele', spd: 0, shot: 'eorb', rate: 120, burst: 3, range: 260, react: 26, light: true, score: 45 },
  payloader: { name: 'Payloader', hp: 34, w: 26, h: 32, ai: 'heavy', spd: 0.6, shot: 'erocket', rate: 110, burst: 3, range: 250, react: 34, mech: true, contact: true, res: { bullet: 0.7, fire: 0.4, shock: 2 }, score: 120 },
  exo: { name: 'Exo Trooper', hp: 7, w: 13, h: 18, ai: 'jumper', spd: 1.2, shot: 'eorb', rate: 100, burst: 2, range: 220, react: 28, mech: true, score: 45 },
  enforcer: { name: 'Golden Parachute', hp: 9, w: 12, h: 18, ai: 'walker', spd: 1.1, shot: 'ebullet', rate: 64, burst: 5, range: 220, react: 26, res: { bullet: 0.7 }, fear: 0.15, light: true, score: 60 },
  dummy: { name: 'Practice Manager', hp: 8, w: 10, h: 16, ai: 'dummy', spd: 0, light: true, score: 0 },
  // Bosses. attacks[phase] lists what each phase cycles through.
  crusher: { name: 'THE CRUSHER', hp: 190, w: 58, h: 52, ai: 'boss', spd: 0.7, boss: true, mech: true, score: 1000, contact: true, move: 'ground', res: { fire: 0.4, bullet: 0.9 },
    attacks: [['volley', 'charge', 'lob'], ['charge', 'stomp', 'lob', 'adds']], intro: 'Middle management, large machinery' },
  rainmaker: { name: 'RAINMAKER', hp: 200, w: 72, h: 30, ai: 'boss', spd: 1.5, boss: true, mech: true, fly: true, score: 1200, contact: true, move: 'fly', res: { fire: 0.4 },
    attacks: [['bombs', 'volley', 'rockets'], ['bombs', 'rockets', 'adds', 'spiral']], intro: 'Sales, airborne division' },
  auditor: { name: 'THE AUDITOR', hp: 210, w: 40, h: 36, ai: 'boss', spd: 2.6, boss: true, mech: true, fly: true, score: 1400, contact: true, move: 'burrow', res: { fire: 0.5 },
    attacks: [['burrow', 'spiral'], ['burrow', 'burrow', 'lob', 'adds']], intro: 'It goes through your records. And the floor.' },
  frostbite: { name: 'FROSTBITE', hp: 240, w: 60, h: 50, ai: 'boss', spd: 0.8, boss: true, mech: true, score: 1600, contact: true, move: 'ground', res: { ice: 0, fire: 1.4 },
    attacks: [['snow', 'stomp', 'volley'], ['snow', 'charge', 'laser', 'stomp']], intro: 'Asset freezing department' },
  mother: { name: 'MOTHER COMPOST', hp: 280, w: 84, h: 64, ai: 'boss', spd: 0, boss: true, score: 1800, contact: true, move: 'static', res: { acid: 0, fire: 1.4 },
    attacks: [['acid', 'adds', 'spiral'], ['acid', 'adds', 'spiral', 'volley', 'rockets']], intro: 'Research and decay' },
  hrone: { name: 'HR-1', hp: 150, w: 34, h: 38, ai: 'boss', spd: 1.1, boss: true, mech: true, score: 1000, contact: true, move: 'ground',
    attacks: [['volley', 'charge'], ['charge', 'stomp', 'volley']], intro: 'The hiring half' },
  hrtwo: { name: 'HR-2', hp: 130, w: 38, h: 30, ai: 'boss', spd: 1.4, boss: true, mech: true, fly: true, score: 1000, contact: true, move: 'fly',
    attacks: [['spiral', 'bombs'], ['laser', 'spiral', 'rockets']], intro: 'The firing half' },
  slate: { name: 'MAGNUS SLATE, CEO', hp: 300, w: 48, h: 60, ai: 'boss', spd: 1.0, boss: true, mech: true, score: 2500, contact: true, move: 'ground', res: { bullet: 0.9 },
    attacks: [['volley', 'stomp', 'rockets'], ['laser', 'charge', 'adds', 'spiral'], ['charge', 'stomp', 'rockets', 'laser', 'spiral']], intro: 'Visionary. Paver. Problem.' },
  monolith: { name: 'THE MONOLITH', hp: 280, w: 56, h: 96, ai: 'boss', spd: 0.8, boss: true, mech: true, fly: true, score: 5000, contact: true, move: 'hover', res: { fire: 0.5 },
    attacks: [['spiral', 'laser', 'volley'], ['rockets', 'spiral', 'adds', 'laser'], ['spiral', 'laser', 'bombs', 'rockets', 'stomp']], intro: 'The last car park' },
};
