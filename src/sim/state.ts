import type { HasRng } from './math.ts';

/** Input bits. */
export const B = { L: 1, R: 2, U: 4, D: 8, JUMP: 16, FIRE: 32, SPEC: 64, MELEE: 128, TAUNT: 256, SKIP: 512, RESERVE:8192, ORDER:16384, VARIANT:32768 } as const;

export interface Body { x: number; y: number; vx: number; vy: number; ground: boolean; plat: number }
export interface Player extends Body {
  slot: number; homePerk:string; joined: number; on: boolean; bot: boolean; hero: string; start: string; perk: string; hat: number;
  rideId:number; rideX:number; lastCause: string; face: number; alive: boolean; out: boolean; lives: number; deadT: number; inv: number;
  prev: number; coyote: number; buf: number; wall: number; climb: boolean; air: number; dashT: number;
  cool: number; spin: number; spec: number; melT: number; melD: number; shield: boolean; shieldT: number; armor: boolean;
  gun: string; ammo: number; jet: number; mech: number; over: number; cloak: number; rush: number; gx: number; gy: number; grap: number;
  burn: number; work: number; quake: boolean; kills: number; streak: number; rescues: number; deaths: number; score: number; taunt: number; shotT: number;
  /** Enemy id being carried, ticks left to carry it, wind-up before a lift, and ticks left in a shoulder charge. */
  hold: number; holdT: number; grabT: number; ram: number;
  /** Ticks left in a mid-air flip. */
  flip: number;
  /** Action edges pressed during hit freeze, plus the aim of a queued strike or special. */
  pending: number;
  baton:boolean; points:number; tool:number; toolT:number; anchor:number; chargeX:number; chargeY:number;
  // One character per hero in content order. 1-5 are stock, a-c are ranks III-V with a variation.
  kits?:string;uniforms?:string;resultVote?:number;callAim?:number;tap?:number; order?:number; tag?:number;secondRush?:number;falls?:number;assists?:number;markId?:number; pingT:number; pingX:number; pingY:number; call:string;
}
export interface Enemy extends Body {
  visible?:number;wave?: boolean;
  id: number; k: string; hp: number; max: number; face: number; al: number; lost: number; cool: number; burst: number; t: number; st: number;
  froz: number; stun: number; burn: number; cloak: boolean; down: number; a: number; b: number; hurt: number; src: number;
  /** Panic ticks and direction, ticks left in the air after a throw, who threw it, and the carrier's slot plus one. */
  fear: number; run: number; toss: number; by: number; held: number;
  /** One of the people a hunt mission is about. */
  mark: boolean;
  /** Practice dummies return to the range after a throw. */
  rackX?: number; rackY?: number;
}
export interface Shot {linear?:boolean; id: number; k: string; x: number; y: number; vx: number; vy: number; life: number; own: number; mul: number; hits: number; last: number; bn: number; stuck: boolean; ang: number }
export interface Pick { id: number; k: string; x: number; y: number; vy: number; t: number }
/** by is the player who set something off, for contracts. It is apart from own, which decides who a blast can hurt. */
export interface Prop {
  // Tile index of the foot of a crane. A pending cut lasts until the stability pass.
  visible?:number;towX?:number;mastBase?: number; cutBy?: number;
  crewTnt?: boolean; by?: number; id: number; k: string; x: number; y: number; vx: number; vy: number; ground: boolean; plat: number; t: number; hp: number; n: number; w: number; h: number; s: string; on: boolean }
/** cells is a flat, immutable list: x, y, tile, hp, ... */
export interface Group {
  owner?:number;
  id: number; cells: number[]; off: number; vy: number; x0: number; x1: number; y0: number; y1: number;
  /** A toppling group turns towards tip (-1 or 1) by ang (1024 per turn) around the pixel px, py. tip 0 falls straight down. */
  tip: number; ang: number; av: number; px: number; py: number;
}
export interface Fire { x: number; y: number; l: number; by: number }
export interface Blast { retired?: boolean; crewTnt?: boolean; by?: number; x: number; y: number; r: number; d: number; own: number; t: number }
export interface Plat { id: number; x: number; y: number; w: number; ax: number; ay: number; bx: number; by: number; spd: number; dir: number; vx: number; vy: number; wait: number; k: string }
export interface Ev { e: string; x: number; y: number; [k: string]: unknown }
export interface Wave { t: number; k: string; n: number; x: number; y: number }
export interface Mods { grav: number; dark: boolean; wind: number; ice: boolean; weather: string }
export interface Rules { diff: number; lock: boolean; lives: number }

interface Stats {
  saved: number; revives: number; deaths: number; wipes: number; rubble: number; largest: number; contract: boolean; assisted: boolean;
}
export interface Finish extends Stats {
  round?:string;expert?:boolean;
  operation: string;
  diff: number;
  tick: number; mission: number; elapsed: number;
  crew: { high?:number; slot: number; joined: number; hero: string; bot: boolean; rescues: number; deaths: number; kills: number }[];
}
export interface State extends HasRng, Stats {
  route?:number;rescuedIds: number[];
  // Completed results are replaced as a whole so rollback snapshots can share them.
  result: Finish | null;
  feats:number; cutTick:number; jobStart: number; job: import('../content/operations.ts').Job | null; homeRules: Rules; homeSeed:number; runTicks: number;
  tick: number; seed: number; mission: number; phase: 'hub' | 'cut' | 'play' | 'won' | 'lost'; pt: number;
  cutId: string; cutLine: number; cutT: number; cutThen: number;
  W: number; H: number; t: Uint8Array; hp: Uint8Array; bg: Uint8Array;
  players: Player[]; ents: Enemy[]; shots: Shot[]; picks: Pick[]; props: Prop[]; groups: Group[]; fires: Fire[]; blasts: Blast[]; plats: Plat[];
  // Ordinary stability checks carry a cell index. A crew cut also records who caused it.
  // Entries are immutable so pending checks can be shared across rollback snapshots.
  dq: (number | Readonly<{ cell: number; owner: number }>)[]; regrow: number[];
  goal: string; need: number; done: number; goalDone: boolean; timer: number; bossOn: boolean; outT: number;
  sx: number; sy: number; ex: number; ey: number; cp: number; cpx: number; cpy: number;
  chK: string; chD: string; chP: number; chV: number;
  mods: Mods; waves: Wave[]; wi: number; rules: Rules; cleared: number[]; slow: number; vote: number; voteT: number; frozen: number;
  nid: number; ev: Ev[]; time: number; tally: number;
  /** Ticks left in a hit freeze, and the tick the last one began. */
  stop: number; stopAt: number;
}

export const emit = (s: State, e: string, x: number, y: number, extra: Record<string, unknown> = {}): void => { s.ev.push({ e, x, y, ...extra }); };

/** Holds the whole simulation still for a moment. Limited, so chains of blasts never turn into a slide show. */
// Session tick still identifies network frames. Only weekly schedules have a local origin.
export const gameplayTick = (s:State):number => s.tick-s.jobStart;
export const freeze = (s: State, n: number): void => { if (s.tick - s.stopAt >= 24) { s.stop = n; s.stopAt = s.tick; } };

/** Timed hazards, warning signs and AI share the same clock, which pauses during hit freeze. */
export const powered=(s:State,o:Prop)=>s.mission!==37||s.props.some(q=>q.k==='target'&&q.hp>0&&q.x<o.x&&q.x>o.x-300);
export const hazardPhase = (s: State, o: Prop): number => (s.time + o.t) % o.n;

const copyList = <X extends object>(a: X[]): X[] => { const n = a.length, o = new Array<X>(n); for (let i = 0; i < n; i++) o[i] = { ...a[i] }; return o; };
/** Shallow copy per entity. Safe because entities are flat (RR-0001 2.4). */
export function cloneState(s: State): State {
  return {
    ...s, t: s.t.slice(), hp: s.hp.slice(), players: copyList(s.players), ents: copyList(s.ents), shots: copyList(s.shots),
    picks: copyList(s.picks), props: copyList(s.props), groups: copyList(s.groups), fires: copyList(s.fires), blasts: copyList(s.blasts),
    plats: copyList(s.plats), dq: s.dq.slice(), regrow: s.regrow.slice(), ev: [],
  };
}

const f64 = new Float64Array(1), u32 = new Uint32Array(f64.buffer);
/** FNV-1a over every gameplay field. Events are excluded. */
export function hashState(s: State): number {
  let h = 0x811c9dc5;
  const n = (v: number) => { f64[0] = v + 0; h = Math.imul(h ^ u32[0], 16777619); h = Math.imul(h ^ u32[1], 16777619); };
  const any = (v: unknown): void => {
    if (typeof v === 'number') n(v);
    else if (typeof v === 'boolean') n(v ? 1 : 0);
    else if (typeof v === 'string') for (let i = 0; i < v.length; i++) h = Math.imul(h ^ v.charCodeAt(i), 16777619);
    else if (v instanceof Uint8Array) for (let i = 0; i < v.length; i++) h = Math.imul(h ^ v[i], 16777619);
    else if (Array.isArray(v)) { n(v.length); for (const x of v) any(x); }
    else if (v && typeof v === 'object') for (const k of Object.keys(v).sort()) { if (k !== 'ev') any((v as Record<string, unknown>)[k]); }
  };
  any(s);
  return h >>> 0;
}

const b64 = (a: Uint8Array): string => { let r = ''; for (let i = 0; i < a.length; i += 4096) r += String.fromCharCode(...a.subarray(i, i + 4096)); return btoa(r); };
const unb64 = (v: string): Uint8Array => { const r = atob(v), o = new Uint8Array(r.length); for (let i = 0; i < r.length; i++) o[i] = r.charCodeAt(i); return o; };
export const packState = (s: State): string => JSON.stringify({ ...s, ev: [], t: b64(s.t), hp: b64(s.hp), bg: b64(s.bg) });
export function unpackState(j: string): State {
  const o = JSON.parse(j);
  return { ...o, t: unb64(o.t), hp: unb64(o.hp), bg: unb64(o.bg) };
}
