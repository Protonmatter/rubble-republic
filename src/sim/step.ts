import {following,rounds,eveningKey} from '../content/series.ts';
import {nextSite,siteValid,plusReady} from '../content/sites.ts';
import {stepGear} from '../sim/specialists.ts';
import {stepSpan,drill,drills} from '../content/drills.ts';
import { remix,party,type Party,PARTIES,workshop } from '../content/break.ts';
import { stepEvent } from './party.ts';
import { evaluateContract, RAIL_DAMAGE, retireCause } from '../content/contracts.ts';
import { gameplayTick } from './state.ts';
// The one mutator: step(state, inputs, commands). Everything else here loads maps and runs mission flow.
import { TS } from './math.ts';
import { MATS, SOLID, T } from './tiles.ts';
import { B, emit, type Enemy, type Group, type Mods, type Prop, type Rules, type State } from './state.ts';
import { bossPhase } from './bosses.ts';
import { levelFor, operation,evening,portWeek, type Job } from '../content/operations.ts';
import { Builder, type Chaser } from './builder.ts';
import { flatten, settle, stepFires, stepGroups, stepRegrow, tipAt, tipSpeed } from './world.ts';
import { hitPlayer, hitProp, hurtEnemy, killPlayer, ph, pw, stepBlasts, stepShots } from './combat.ts';
import { bufferActions, newPlayer, setHero, spawnPlayer, stepPlayer } from './players.ts';
import { spawnEnemy, stepEnemies } from './enemies.ts';
import { openGate, routeFreight, stepPicks, stepProps, voteDestination } from './props.ts';
import { ENEMIES } from '../content/enemies.ts';
import { HERO } from '../content/heroes.ts';
import { heroesFor, hatsFor, perksFor, unlockedTo } from '../content/campaign.ts';
import { LEVELS } from '../content/missions.ts';
import { SCENES } from '../content/story.ts';

export type Cmd =
  | { c: 'join'; slot: number; hero?: string; hat?: number; bot?: boolean }
  | {c:'outfit';slot:number;ids:string;kits?:string;joined?:number}
  | { c: 'leave'; slot: number }
  | { c: 'go'; m: number }
  | { c:'dispatch'; m:number;diff:number;heroes:string[];op?:string;grid?:string;week?:number }
  | { c:'party';id:Party }
  | { c: 'retry' };

export const DEFAULT_RULES: Rules = { diff: 1, lock: false, lives: 3 };
const NOMODS: Mods = { grav: 1, dark: false, wind: 0, ice: false, weather: '' };
const PROP_SIZE: Record<string, [number, number, number]> = {
  cap: [12, 16, 1], cp: [10, 40, 1], spire: [30, 90, 1], target: [26, 34, 16], barrel: [12, 16, 3], gas: [9, 18, 2], crate: [16, 16, 4], key: [12, 14, 1], gate: [16, 48, 1],
  sign: [16, 16, 1], dart: [16, 14, 1], boulder: [28, 28, 40], laser: [6, 64, 1], train: [230, 40, 1], icicle: [8, 16, 1], vent: [24, 120, 1], cart: [28, 18, 1], ship: [60, 44, 1],
  load: [30, 24, 3], tank: [34, 30, 6], roller: [26, 22, 2],
  portal: [26, 36, 1], stand: [20, 34, 1], perk: [22, 34, 1], hat: [22, 34, 1], mechsuit: [22, 32, 1],
};

const emptyStats = { saved: 0, revives: 0, deaths: 0, wipes: 0, rubble: 0, largest: 0, contract: false, assisted: false };
function statsOf({saved,revives,deaths,wipes,rubble,largest,contract,assisted}: State) {
  return {saved,revives,deaths,wipes,rubble,largest,contract,assisted};
}

export function newGame(seed: number, rules: Rules = DEFAULT_RULES, cleared: number[] = []): State {
  const s: State = {
    ...emptyStats, feats:0,cutTick:-1,jobStart:0, job:null, homeRules:rules, homeSeed:seed, runTicks:0, rescuedIds: [], result: null, rng: seed | 0, tick: 0, seed, mission: 0, phase: 'hub', pt: 0, cutId: '', cutLine: 0, cutT: 0, cutThen: 0,
    W: 0, H: 0, t: new Uint8Array(0), hp: new Uint8Array(0), bg: new Uint8Array(0), players: [0, 1, 2, 3].map(newPlayer), ents: [], shots: [], picks: [], props: [], groups: [], fires: [], blasts: [], plats: [],
    dq: [], regrow: [], goal: '', need: 0, done: 0, goalDone: false, timer: 0, bossOn: false, outT: 0, sx: 0, sy: 0, ex: 0, ey: 0, cp: -1, cpx: 0, cpy: 0,
    chK: '', chD: 'up', chP: 0, chV: 0, mods: NOMODS, waves: [], wi: 0, rules, cleared: cleared.slice(), slow: 0, vote: 0, voteT: 0, frozen: 0, nid: 1, ev: [], time: 0, tally: 0, stop: 0, stopAt: -99,
  };
  loadMission(s, 0);
  return s;
}

export function buildLevel(id: number): Builder { return LEVELS[id](); }
export function startJob(s:State,job:Job):void {
  if (!s.job) for(const p of s.players) p.homePerk=p.perk;
  for(const p of s.players) p.perk=job.mode==='weekly'?'none':p.homePerk;
  s.jobStart=job.mode==='weekly'?s.tick:0; s.job=job; s.seed=job.seed; s.runTicks=0;
  s.rules=job.mode==='weekly'?{...DEFAULT_RULES,lock:true}:s.homeRules;
  loadMission(s,job.mission);
}

/** Puts a fresh boss at the start of one of its phases. */
function startAt(e:Enemy,phase:number):void {
  const n=ENEMIES[e.k].attacks!.length;
  e.burst=Math.min(phase,n-1);
  e.hp=Math.floor(e.max*(n-e.burst)/n);
}

export function loadMission(s: State, id: number, cp = -1): void {
  if (!id) {
    if(s.job) for(const p of s.players) p.perk=p.homePerk;
    s.jobStart=0; s.seed=s.homeSeed; s.job=null; s.rules=s.homeRules; s.runTicks=0; }
  const b = levelFor(id,s.job);
  Object.assign(s, emptyStats);s.feats=0;s.route=0;s.cutTick=-1;
  s.rescuedIds = []; s.assisted = s.players.some(p => p.on && p.bot);
  s.result = null; s.mission = id; s.phase = id === 0 ? 'hub' : 'play'; s.pt = 0; s.W = b.W; s.H = b.H; s.t = b.t; s.bg = b.bg;
  s.hp = new Uint8Array(b.t.length); for (let i = 0; i < b.t.length; i++) s.hp[i] = MATS[b.t[i]].hp;
  s.stop = 0; s.stopAt = s.tick - 99;
  s.ents = []; s.shots = []; s.picks = []; s.props = []; s.groups = []; s.fires = []; s.blasts = []; s.dq = []; s.regrow = []; s.nid = 1;
  s.rng = (s.seed ^ Math.imul(id + 1, 2654435761)) | 0;
  s.plats = b.plats.map((p, i) => ({ id: i + 1, x: p.x * TS, y: p.y * TS, w: p.w * TS, ax: p.x * TS, ay: p.y * TS, bx: p.bx * TS, by: p.by * TS, spd: p.spd, dir: 1, vx: 0, vy: 0, wait: 0, k: p.k }));
  s.goal = b.goal; s.need = b.need; s.done = 0; s.goalDone = false; s.timer = 0; s.bossOn = false; s.outT = 0; s.slow = 0; s.vote = 0; s.voteT = 0;
  s.mods = b.mods;
  // Mission and operation builders can append waves independently. Dispatch in time order.
  s.waves = b.waves.sort((a, b) => a.t - b.t);
  s.wi = 0;
  s.sx = b.start.x * TS + 8; s.sy = b.start.y * TS; s.ex = b.exit.x * TS + 8; s.ey = b.exit.y * TS; s.cp = cp; s.cpx = s.sx; s.cpy = s.sy;
  let n = 0;
  for (const q of b.props) {
    const [w, h, hp] = PROP_SIZE[q.k] ?? [16, 16, 1];
    const o: Prop = { id: s.nid++, k: q.k, x: q.x * TS + 8, y: q.y * TS, vx: q.vx ?? 0, vy: 0, ground: false, plat: 0, t: q.t ?? 0, hp: q.hp ?? hp, n: q.n ?? 0, w: q.w ?? w, h: q.h ?? h, s: q.s ?? '', on: false };
    if (q.mastBase !== undefined) o.mastBase = q.mastBase;
    if (q.k === 'gate') o.x = q.x * TS;
    if (q.k === 'cp' && s.rules.diff === 2) continue;
    if (q.k === 'cp') { o.n = n++; if (cp >= 0 && o.n <= cp) o.on = true; if (o.n === cp) { s.cpx = o.x; s.cpy = o.y; } }
    if (q.k === 'cp' || q.k === 'spire') for (let i = -1; i <= 1; i++) { const at = q.y * s.W + q.x + i; if (q.y < s.H && SOLID[s.t[at]]) { s.t[at] = T.BEDROCK; s.hp[at] = 255; } } // A plinth that cannot be dug away.
    s.props.push(o);
  }
  if (b.goal === 'escape') addShip(s);
  for (const e of b.ents) { const o = spawnEnemy(s, e.k, e.x * TS + 8, e.y * TS, e.f); o.mark = !!e.mark; if (ENEMIES[e.k].boss) {
      o.t=60;
      if(s.job?.practicePhase)startAt(o,s.job.practicePhase);
    } }
  setChaser(s, b.chaser);
  let i = 0;
  for (const p of s.players) if (p.on) {
    const {slot, joined, bot, start, perk, homePerk, hat, score,uniforms} = p;
    Object.assign(p,newPlayer(slot),{joined,bot,start,perk,homePerk,hat,score,uniforms:uniforms??"",on:true});
    setHero(p, s.job?.hero || p.start); p.lives = id === 0 ? 9 : s.rules.diff === 2 ? 0 : s.rules.lives + (p.perk === 'xlife' ? 2 : 0);
    p.kills = 0; p.deaths = 0; p.rescues = 0; p.score = id === 0 || s.job?.party ? 0 : p.score; p.prev = 0xffff;
    spawnPlayer(s, p, s.cpx + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 11, s.cpy); i++;
  }
  if (cp < 0) s.time = 0;
  emit(s, 'load', s.cpx, s.cpy, { m: id });
}
function setChaser(s: State, c: Chaser | null): void {
  s.chK = c?.k ?? ''; s.chD = c?.d ?? 'up'; s.chP = (c?.at ?? 0) * TS; s.chV = c?.v ?? 0;
  if (c && s.cp >= 0) s.chP = c.d === 'up' ? Math.min(s.chP, s.cpy + 230) : c.d === 'right' ? Math.max(s.chP, s.cpx - 260) : Math.min(s.chP, s.cpx + 260);
}
function addShip(s: State): void {
  if (s.props.some((o) => o.k === 'ship')) return;
  s.props.push({ id: s.nid++, k: 'ship', x: s.ex, y: s.ey, vx: 0, vy: 0, ground: true, plat: 0, t: 0, hp: 1, n: 0, w: 60, h: 44, s: '', on: true });
  emit(s, 'ship', s.ex, s.ey - 30);
}

/** Starts a mission, through its opening scene if it has one. */
export function launch(s: State, id: number): void {
  if (id > 0 && SCENES[`pre${id}`]) startCut(s, `pre${id}`, id); else loadMission(s, id);
}
function startCut(s: State, id: string, then: number): void { s.phase = 'cut'; s.cutId = id; s.cutLine = 0; s.cutT = 0; s.cutThen = then; for (const p of s.players) p.prev = 0xffff; emit(s, 'cut', 0, 0, { id }); }

export function applyCmd(s: State, c: Cmd): void {
  if (c.c === 'join') {
    const p = newPlayer(c.slot); s.players[c.slot] = p;
    p.joined = s.tick; p.on = true; p.bot = !!c.bot; if (p.bot) s.assisted = true;
    p.start = c.hero && HERO[c.hero] && heroesFor(s.cleared).includes(c.hero) ? c.hero : 'mags';
    p.hat = c.hat && hatsFor(s.cleared).includes(c.hat) ? c.hat : 0;
    setHero(p, s.job?.hero || p.start); p.lives = s.phase === 'hub' ? 9 : s.rules.diff === 2 ? 0 : s.rules.lives;
    const m = s.players.find((q) => q.on && q.alive && q !== p && !q.out);
    if (s.phase !== 'cut') spawnPlayer(s, p, m ? m.x : s.cpx, m ? m.y : s.cpy);
    emit(s, 'join', p.x, p.y - 20, { slot: c.slot });
  } else if(c.c==='outfit'){
    const p=s.players[c.slot];
    if(p?.on&&(c.joined===undefined||p.joined===c.joined)){
      p.uniforms=c.ids;
      if(c.kits)p.kits=c.kits
    }
  } else if (c.c === 'leave') {
    const p = s.players[c.slot];
    if (p.on) {
      emit(s, 'left', p.x, p.y - 20, { slot: c.slot });
      retireCause(s, c.slot);
    }
    s.players[c.slot] = newPlayer(c.slot);
  }
  else if(c.c==='party'&&s.phase==='hub')startJob(s,party(c.id));
  else if(c.c==='dispatch' && s.phase==='hub' && siteValid(c.m) && c.m<=unlockedTo(s.cleared)){
    if(c.op==='plus'&&!plusReady(s.cleared))return;
    let job:Job|undefined;
    if(c.op==='studio'){try{job=workshop(c.grid??'')}catch{return}}
    else if(c.op==='plus')job=remix(c.m,0,true);
    else if(c.op==='evening')job=evening();
    else if(c.op==='port')job=portWeek(c.week??0);
    else if(c.op==='weekly')job=operation('weekly',c.week??0);
    else if(PARTIES.includes(c.op as Party))job=party(c.op as Party);
    const heroes=heroesFor(s.cleared);
    for(const p of s.players) if(p.on&&heroes.includes(c.heroes[p.slot]))p.start=c.heroes[p.slot];
    s.rules=s.homeRules={...s.rules,diff:c.diff,lives:[5,3,0][c.diff]};
    if(job)startJob(s,job);else launch(s,c.m);
  }
  else if (c.c === 'go') { if (c.m === 0) loadMission(s, 0); else if (!s.job && siteValid(c.m)&&(c.m<=unlockedTo(s.cleared)||s.cleared.includes(c.m))) launch(s, c.m); }
  else if(c.c==='retry'&&s.job?.mode==='practice')startJob(s,s.job);
  else if (c.c === 'retry' && s.mission > 0 && s.phase !== 'cut' && s.phase !== 'won') restart(s);
}

/** Restores a finished goal: the boss stays beaten and the way out is open. */
function reopenExit(s: State, done: number): void {
  s.done = done;
  s.goalDone = true;
  if (s.goal === 'boss') s.ents = s.ents.filter(e => !ENEMIES[e.k].boss);
  addShip(s);
}

// Restore completed work by stable builder IDs, while rebuilding destructible terrain.
function restart(s: State): void {
  if (s.job?.practicePhase !== undefined) return startJob(s, s.job);
  const cp = s.rules.diff === 2 ? -1 : s.cp;
  const { props, ents, done, goalDone, time, rescuedIds, feats,route } = s;
  const totals = statsOf(s);
  const stats = s.players.map(({deaths, rescues, kills}) => ({deaths, rescues, kills}));
  // A lone NG+ player keeps the phase each boss had reached, and any boss already beaten.
  const keep = s.goal === 'boss' && s.job?.mode === 'plus' && s.rules.diff !== 2 && s.players.filter(p => p.on).length === 1;
  loadMission(s, s.mission, cp);
  if (keep && !goalDone) s.ents = s.ents.filter(e => {
    if (!ENEMIES[e.k].boss) return true;
    const foe = ents.find(old => old.id === e.id && old.hp > 0);
    if (foe) startAt(e, bossPhase(foe, ENEMIES[foe.k]));
    return !!foe;
  });
  Object.assign(s,totals); s.wipes++; s.rescuedIds = rescuedIds; s.time = time;
  s.players.forEach((p,i) => Object.assign(p,stats[i]));
  s.feats = feats & RAIL_DAMAGE;
  if (cp < 0) {
    // Site 16 has no flag, so a fall on the way to the ship used to bring the boss back.
    if (keep && goalDone) reopenExit(s, done);
    return;
  }
  s.feats=feats;
  if(s.mission===46)s.route=route;
  if(s.mission===42&&route)stepSpan(s,route);
  const remaining = new Map(props.map(o => [o.id, o]));
  s.props = s.props.filter(o => {
    const old = remaining.get(o.id);
    if (o.k === 'target' && !old && s.mission >= 41) routeFreight(s, s.route || 2, false);
    if (o.k === 'gate' && !old) openGate(s, o);
    if (o.k === 'spire' && old?.on) o.on = true;
    if (o.k === 'cart' && old) { o.x = old.x; o.y = old.y; }
    return !!old || !['cap','key','gate','target','booth','coupler','ticket','clamp'].includes(o.k);
  });
  if (s.goal === 'nests') s.ents = s.ents.filter(e => e.k !== 'nest' || ents.some(old => old.id === e.id && old.hp > 0));
  if (s.goal === 'hunt') s.ents = s.ents.filter(e => !e.mark || ents.some(old => old.id === e.id && old.hp > 0));
  s.done = done;
  if (!goalDone) return;
  reopenExit(s, done);
  const after = levelFor(s.mission, s.job).after;
  if (after) setChaser(s, after);
}

export function step(s: State, inputs: ArrayLike<number>, cmds?: Cmd[]): void {
  s.ev = []; s.tick++;
  if (cmds) for (const c of cmds) applyCmd(s, c);
  if (s.phase === 'cut') return stepCut(s, inputs);
  if (s.phase === 'lost') {
    if (--s.pt <= 0) restart(s);
    return;
  }
  if (s.phase === 'won') {
    let pressed = 0;
    for (const p of s.players) if (p.on) {
      const bits = inputs[p.slot] | 0;
      const edge=bits&~p.prev;
      if(s.pt>=99&&!p.bot){
        if(edge&B.SPEC)p.resultVote=B.SPEC;
        else if(edge&B.MELEE)p.resultVote=B.MELEE;
        else if(edge&(B.JUMP|B.FIRE))p.resultVote=B.JUMP
      }
      p.prev = bits;
    }
    const humans=s.players.filter(p=>p.on&&!p.bot);
    const votes=humans.map(p=>p.resultVote||0);
    if(votes.every(Boolean)||s.pt>=1499) {
      const count=(v:number)=>votes.filter(n=>n===v).length;
      pressed=votes.filter(Boolean).sort((a,b)=>count(b)-count(a))[0]||0
    }
    if(pressed===B.SPEC){
      if(s.job)startJob(s,s.job.key===eveningKey?evening():s.job);else loadMission(s,s.mission);
      return;
    }
    return stepWon(s, pressed);
  }
  if (s.stop > 0) {
    for (const p of s.players) if (p.on && p.alive && !p.out) bufferActions(p, inputs[p.slot] | 0);
    s.stop--;
    return;
  }
  s.time++;
  if (s.slow > 0) s.slow--;
  stepPlats(s);
  for (const p of s.players) if (p.on) { if (p.work > 0) p.work--; stepPlayer(s, p, inputs[p.slot] | 0); }
  stepGear(s);
  stepEnemies(s);
  stepShots(s);
  stepProps(s);
  stepPicks(s);
  stepBlasts(s);
  stepFires(s);
  for(const o of s.props)if(o.k==='brace'&&(!s.t[o.n]||--o.t<=0)){
    o.hp=0; s.dq.push({cell:o.n,owner:o.cutBy??o.by??-1});
  }
  settle(s);
  if(s.mission===42||s.job?.key==='practice-tools')stepSpan(s);
  stepGroups(s, (g, vy) => crush(s, g, vy));
  if (s.regrow.length) stepRegrow(s);
  if (s.phase === 'play') stepGoal(s);
  else if (s.phase === 'hub') stepHub(s);

}

function crush(s: State, g: State['groups'][number], vy: number): void {
  if (g.tip) return sweep(s, g);
  const x0 = g.x0 * TS, x1 = (g.x1 + 1) * TS, y0 = g.y0 * TS + g.off, y1 = (g.y1 + 1) * TS + g.off;
  const over = (x: number, y: number, w: number, h: number): boolean => {
    if (x + w / 2 <= x0 || x - w / 2 >= x1 || y <= y0 || y - h >= y1) return false;
    const c = g.cells;
    for (let n = 0; n < c.length; n += 4) { const cx = c[n] * TS, cy = c[n + 1] * TS + g.off; if (x + w / 2 - 2 > cx && x - w / 2 + 2 < cx + TS && y - h < cy + TS && y - h * 0.4 > cy && MATS[c[n + 2]].solid) return true; }
    return false;
  };
  if (vy < 1.6 || g.cells.length < 12) return; // One or two loose tiles bounce off.
  // A ceiling that has only just let go does not kill the hero touching it. There is a moment to get out.
  if (g.off >= 13) for (const p of s.players) if (p.on && p.alive && over(p.x, p.y, pw(p), ph(p))) hitPlayer(s, p, 'crush', 0);
  for (const e of s.ents) { const d = ENEMIES[e.k]; if (e.hp > 0 && over(e.x, e.y, d.w, d.h)) hurtEnemy(s, e, d.boss ? 1.2 : 9, 'crush', g.owner??-1, 0); }
  for (const o of s.props) if (o.k === 'booth' && !o.on && over(o.x,o.y,o.w,o.h)) {
    if(s.mission===2&&g.owner!==undefined&&g.owner>=0)s.feats|=2048;
    s.contract = s.goal !== 'demolition' || s.saved===2;
    if(s.goal==='demolition') s.done++;
    o.hp = 0; o.on = true; emit(s,'planted',o.x,o.y);
  }
  for (const o of s.props) if ((o.k === 'barrel' || o.k === 'gas' || o.k === 'crate') && over(o.x, o.y, o.w, o.h)) o.hp = 0;
}
/** Everything under the arc of a toppling structure. Harmless for the first moments, so people can move. */
function sweep(s: State, g: Group): void {
  if (g.ang < 26) return;
  const under = (x: number, y: number, w: number, h: number): boolean => {
    for (let n = 0; n < g.cells.length; n += 4) { const [cx, cy] = tipAt(g, n); if (Math.abs(cx - x) < w / 2 + 6 && cy + 6 > y - h && cy - 6 < y && tipSpeed(g, cx, cy) > 1.1) return true; }
    return false;
  };
  for (const p of s.players) if (p.on && p.alive && p.inv <= 0 && under(p.x, p.y, pw(p) - 3, ph(p))) hitPlayer(s, p, 'crush', g.tip);
  let by = -1, near = 400;
  for (const p of s.players) if (p.on && p.alive && Math.abs(p.x - g.px) < near) { near = Math.abs(p.x - g.px); by = p.slot; }
  by=g.owner??by;
  for (const e of s.ents) { const d = ENEMIES[e.k]; if (e.hp > 0 && e.toss <= 0 && !e.held && e.hurt <= 0 && under(e.x, e.y, d.w, d.h)) hurtEnemy(s, e, d.boss ? 9 : 12, 'crush', by, g.tip); }
  for (const o of s.props) if (SMASHABLE.has(o.k) && o.hp > 0 && under(o.x, o.y, o.w, Math.min(o.h, 30))) hitProp(s, o, 40, by, g.tip);
}
const SMASHABLE = new Set(['barrel', 'gas', 'crate', 'tank', 'roller', 'target', 'load']);

function stepPlats(s: State): void {
  for (const p of s.plats) {
    p.vx = p.vy = 0;
    if(p.k==='rail'&&s.props.some(o=>o.k==='clamp'&&o.n===p.id&&o.hp>0))continue;
    if(p.k==='rail'&&p.wait===5)emit(s,'whistle',p.x,p.y);
    if (p.k === 'rise') {
      // Rises while someone is aboard. An empty lift returns to its start.
      const aboard = s.players.some((q) => q.on && q.alive && Math.abs(q.x - p.x) < p.w / 2 && q.y <= p.y + 6 && p.y - q.y < 90);
      if (!aboard && s.players.some((q) => q.on && !q.alive && q.lives > 0)) continue; // Waits for a respawn.
      p.dir = aboard ? 1 : -1;
    }
    if (p.k !== 'rise' && p.wait > 0) { p.wait--; continue; }
    const tx = p.dir > 0 ? p.bx : p.ax, ty = p.dir > 0 ? p.by : p.ay, dx = tx - p.x, dy = ty - p.y, q = Math.sqrt(dx * dx + dy * dy);
    const spd = p.k === 'rise' && p.dir < 0 ? p.spd * 5 : p.spd; // An empty lift hurries back.
    if (q <= spd) { p.vx = dx; p.vy = dy; p.x = tx; p.y = ty; if (p.k !== 'rise') { p.dir = -p.dir; p.wait = 80; } continue; }
    p.vx = (dx / q) * spd; p.vy = (dy / q) * spd; p.x += p.vx; p.y += p.vy;
  }
}

function stepGoal(s: State): void {
  const on = s.players.filter((p) => p.on), live = on.filter((p) => p.alive && !p.out);
  const lead = live[0];
  // Boss wake-up.
  if (!s.bossOn && lead) { const b = s.ents.find((e) => ENEMIES[e.k].boss); if (b && live.some((p) => Math.abs(p.x - b.x) < 250 && Math.abs(p.y - b.y) < 330)) { s.bossOn = true; emit(s, 'bossin', b.x, b.y - 30, { k: b.k }); } }
  // Waves and timers.
  s.timer++;
  if(s.job)stepEvent(s);
  while (s.wi < s.waves.length && s.waves[s.wi].t * 60 <= s.timer) {
    const w = s.waves[s.wi++];
    if (s.ents.length < 26) for (let i = 0; i < w.n; i++) { const e = spawnEnemy(s, w.k, (w.x + (i % 2 ? 1 : -1) * Math.ceil(i / 2)) * TS + 8, w.y * TS, 1); e.wave = true; e.al = 999; e.lost = -100000; }
    emit(s, 'wave', w.x * TS, w.y * TS, { k: w.k });
  }
  stepChaser(s);
  if (!s.goalDone) {
    if(s.goal==='span'&&s.route)s.done=1;
    if (s.goal === 'boss') { if (!s.ents.some((e) => ENEMIES[e.k].boss && e.hp > 0)) s.done = s.need; }
    else if (s.goal === 'nests') s.done = s.need - s.ents.filter((e) => e.k === 'nest').length;
    else if (s.goal === 'hunt') s.done = s.need - s.ents.filter((e) => e.mark && e.hp > 0).length;
    else if (s.goal === 'survive') s.done = Math.min(s.need, Math.floor(s.timer / 60));
    if (s.goal !== 'escape' && s.done >= s.need) {
      s.goalDone = true; addShip(s); emit(s, 'goal', s.ex, s.ey);
      const a = levelFor(s.mission,s.job).after;
      if (a) setChaser(s, a);
      if (s.goal === 'survive') for (const e of s.ents) e.lost = 0;
    }
  }
  evaluateContract(s);
  if (s.outT > 0 && (live.length === 0 || s.outT > 420)) {
    if (on.some((p) => p.out)) { s.phase = 'won'; s.pt = 0;
      s.result = {...statsOf(s),
        ...(!s.job&&s.contract&&!s.wipes&&!s.deaths&&((s.feats&2048)||s.mission===13)?{expert:true}:{}),
        ...(s.job?.party?{round:s.job.party}:{}),
        operation:s.job?.key??'', diff: s.rules.diff, tick: s.tick, mission: s.mission, elapsed: s.time+s.runTicks,
        crew: on.map(({slot, joined, hero, bot, rescues, deaths, kills,points,score}) => ({
          slot, joined, hero, bot, rescues, deaths, kills,
          ...(s.job?.party?{high:s.job.party==='siege'?Math.floor(s.timer/60):s.job.party==='duo'?score:points}:{})
        }))};
      s.tally = on.reduce((a, p) => a + p.score, 0); for (const p of on) if (!p.alive || !p.out) p.out = true; emit(s, 'won', s.ex, s.ey); return; }
  }
  if (on.length && on.every((p) => !p.alive && p.deadT <= 0 && p.lives <= 0)) { s.phase = 'lost'; s.pt = 130; emit(s, 'lost', 0, 0); }
}

function stepChaser(s: State): void {
  if (!s.chK || s.timer < 150) return;
  const live = s.players.filter((p) => p.on && p.alive && !p.out);
  const up = s.chD === 'up', d = s.chD === 'right' ? 1 : -1;
  // The gap to the slowest hero sets the pace, so it always presses but never teleports.
  if (live.length) {
    const lag = up ? Math.max(...live.map((p) => p.y)) : d > 0 ? Math.min(...live.map((p) => p.x)) : Math.max(...live.map((p) => p.x));
    const gap = up ? s.chP - lag : d > 0 ? lag - s.chP : s.chP - lag;
    s.chP += (up ? -1 : d) * s.chV * (gap > 380 ? 2.4 : gap > 230 ? 1.25 : gap < 90 ? 0.8 : 1) * (s.rules.diff === 0 ? 0.8 : 1);
  } else s.chP = up ? Math.max(s.chP, s.cpy + 210) : d > 0 ? Math.min(s.chP, s.cpx - 210) : Math.max(s.chP, s.cpx + 210); // Backs off while everyone is respawning.
  if (up) s.chP = Math.max(s.chP, s.chK==='water'?s.ey-10:s.ey+30); else s.chP = d > 0 ? Math.min(s.chP, s.ex - 70) : Math.max(s.chP, s.ex + 70);
  const hit = (x: number, y: number) => (up ? y > s.chP + 6 : d > 0 ? x < s.chP - 4 : x > s.chP + 4);
  for (const p of live) if (hit(p.x, p.y)) {
    if(s.chK==='water'&&(Math.abs(p.x-s.ex)<64||p.inv>0))continue;
    if(s.chK==='water' && p.hero==='redline'){p.vy=-5;p.y=s.chP;p.ground=false;continue;}
    p.inv = 0; killPlayer(s, p, s.chK === 'acid' ? 'acid' : s.chK === 'lava' ? 'fire' : 'crush'); }
  for (const e of s.ents) if (!ENEMIES[e.k].boss && hit(e.x, e.y)) e.hp = 0;
  if (!up && gameplayTick(s) % 6 === 0) flatten(s, Math.floor(s.chP / TS), d);
  s.ents = s.ents.filter((e) => e.hp > 0);
}

function stepHub(s: State): void {
  // A stall starts the same countdown as a door. A negative vote is a drill.
  for(const p of s.players)if(p.on&&p.alive&&!p.work&&(p.prev&B.D)&&(p.prev&B.SKIP)){
    const i=Math.round((p.x-908)/98);
    if(i>=0&&i<drills.length&&s.vote!==-1-i){
      p.work = 18;
      voteDestination(s, -1 - i, p.x, p.y);
    }
  }
  if (!s.vote) return;
  s.voteT++;
  const on = s.players.filter((p) => p.on);
  if (s.voteT > (on.length > 1 ? 180 : 36)) { const m = s.vote; s.vote = 0; if (m < 0) startJob(s, drill(-1 - m)); else launch(s, m); }
}

function stepWon(s: State, pressed: number): void {
  s.pt++;
  if (!s.job && s.pt === 1 && !s.cleared.includes(s.mission)) { s.cleared = [...s.cleared, s.mission].sort((a, b) => a - b); emit(s, 'unlock', 0, 0, { m: s.mission }); }
  if (s.pt < 100) return;
  const go = pressed & (B.JUMP | B.FIRE), hub = pressed & (B.MELEE | B.SPEC);
  if (!go && !hub && s.pt < 1500) return;
  if (s.job) {
    if(s.job.mode==='plus'&&!hub&&nextSite(s.mission))return startJob(s,remix(nextSite(s.mission),s.job.flags??0,true));
    if(hub)return loadMission(s,0);
    if(s.job.key===eveningKey && s.job.party!=='duo'){
      // The Derby winner's half of the arena picks the Relay obstacles.
      const winner=s.players.filter(p=>p.on).sort((a,b)=>b.points-a.points)[0];
      const lane=s.job.lane||(winner?.x<34*TS?1:2);
      const total=statsOf(s),elapsed=s.time+s.runTicks;
      s.job=evening(rounds.indexOf(s.job.party as typeof rounds[number])+1,lane);
      loadMission(s,s.job.mission);
      s.runTicks=elapsed;Object.assign(s,total);return;
    }
    const next=following(s.job.key,s.mission);
    if(!next)return loadMission(s,0);
    const total=statsOf(s);
    s.runTicks+=s.time;
    loadMission(s,next);
    Object.assign(s,total);
    return;
  }
  const next = hub ? 0 : nextSite(s.mission);
  if (SCENES[`post${s.mission}`]) startCut(s, `post${s.mission}`, next); else launch(s, next);
}

function stepCut(s: State, inputs: ArrayLike<number>): void {
  s.cutT++;
  let press = 0, skip = false;
  for (const p of s.players) if (p.on) { const i = inputs[p.slot] | 0; press |= i & ~p.prev; if (i & ~p.prev & B.SKIP) skip = true; p.prev = i; }
  const n = SCENES[s.cutId]?.lines.length ?? 0;
  if ((press & (B.JUMP | B.FIRE) && s.cutT > 12) || s.cutT > 540) { s.cutLine++; s.cutT = 0; emit(s, 'cutline', 0, 0, {}); }
  if (!skip && s.cutLine < n) return;
  const then = s.cutThen;
  if (then && s.cutId !== `pre${then}`) launch(s, then); else loadMission(s, then);
}
void perksFor;
