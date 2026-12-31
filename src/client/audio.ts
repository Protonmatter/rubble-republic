// Live synth and original foley share one context, with independent level controls.
import type { Ev } from '../sim/state.ts';
import { T as Tile } from '../sim/tiles.ts';
import { SoundBank } from './bank.ts';
import { effects } from './foley.ts';
import { selectCues, type Ear } from './soundscape.ts';

let ac: AudioContext | null = null, sfxG: GainNode, musG: GainNode, ambienceG: GainNode;
let backing: GainNode, musicLevel: GainNode, bank: SoundBank, noise: AudioBuffer;
const lastAt = new Map<string, number>();
export const vol = { sfx: 0.8, music: 0.55, ambience: 0.6 };
let scene = '', paused = false;

export function unlockAudio(): void {
  if (!ac) {
    try { ac = new AudioContext({ latencyHint: 'interactive' }); } catch { return; }
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -12;
    comp.knee.value = 8;
    comp.ratio.value = 10;
    comp.attack.value = 0.003;
    comp.release.value = 0.18;
    comp.connect(ac.destination);
    sfxG = ac.createGain();
    sfxG.connect(comp);

    // Keep the score out of the harshest part of the weapon transients. A quiet
    // stereo reflection gives the chip voices space without washing out cues.
    backing = ac.createGain();
    backing.connect(comp);
    musG = ac.createGain();
    musicLevel = ac.createGain();
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 4300;
    filter.Q.value = -3;
    musG.connect(filter).connect(musicLevel).connect(backing);
    const echo = ac.createDelay(), wet = ac.createGain(), side = ac.createStereoPanner();
    echo.delayTime.value = 0.113;
    wet.gain.value = 0.115;
    side.pan.value = -0.52;
    filter.connect(echo).connect(side).connect(wet).connect(musicLevel);
    ambienceG = ac.createGain();
    ambienceG.connect(backing);
    for (const node of [sfxG, musicLevel, ambienceG]) node.gain.value = 0;
    noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    bank = new SoundBank(ac, ambienceG);
    setVolumes();
    void bank.load();
    setInterval(schedule, 40);
  }
  if (ac.state === 'suspended') void ac.resume().catch(() => {});
}

export function setVolumes(): void {
  if (!ac) return;
  const t = ac.currentTime;
  sfxG.gain.setTargetAtTime(vol.sfx ** 2, t, 0.012);
  musicLevel.gain.setTargetAtTime(vol.music ** 2 * (paused ? 0.29 : 0.62), t, 0.04);
  ambienceG.gain.setTargetAtTime(vol.ambience ** 2 * (paused ? 0.4 : 1), t, 0.04);
  bank.changeScene(vol.ambience ? scene : '');
}

export function soundScene(biome: string, isPaused: boolean): void {
  if (biome === scene && isPaused === paused) return;
  scene = biome;
  paused = isPaused;
  setVolumes();
}

function tone(t: number, f0: number, f1: number, d: number, v: number, type: OscillatorType, dst: AudioNode, pan = 0): void { if (!ac) return; const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(Math.max(20, f0), t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + d); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + d); let n: AudioNode = o.connect(g); if (pan) { const p = ac.createStereoPanner(); p.pan.value = pan; n = n.connect(p); } n.connect(dst); o.start(t); o.stop(t + d + 0.02); }
function hiss(t: number, d: number, v: number, f0: number, f1: number, q: number, type: BiquadFilterType, dst: AudioNode, pan = 0): void { if (!ac) return; const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); let n: AudioNode = s.connect(b).connect(g); if (pan) { const p = ac.createStereoPanner(); p.pan.value = pan; n = n.connect(p); } n.connect(dst); s.start(t, Math.random()); s.stop(t + d + 0.02); }
type Fn = (t: number, v: number, p: number) => void;
const T = (a: number, b: number, d: number, g: number, w: OscillatorType = 'square'): Fn => (t, v, p) => tone(t, a * (0.96 + Math.random() * 0.08), b, d, g * v, w, sfxG, p);
const N = (d: number, g: number, a: number, b: number, q = 0.8, k: BiquadFilterType = 'lowpass'): Fn => (t, v, p) => hiss(t, d, g * v, a, b, q, k, sfxG, p);
const mixf = (...f: Fn[]): Fn => (t, v, p) => { for (const x of f) x(t, v, p); }, later = (dt: number, f: Fn): Fn => (t, v, p) => f(t + dt, v, p);
const GUN: Record<string, Fn> = {
  rifle: mixf(N(0.09, 0.5, 3800, 500), T(260, 70, 0.07, 0.3)), nail: mixf(N(0.05, 0.36, 5200, 1100), T(420, 130, 0.04, 0.2)), zap: mixf(T(1500, 260, 0.08, 0.16, 'sawtooth'), N(0.06, 0.2, 7000, 2500, 3, 'bandpass')), shotgun: mixf(N(0.26, 0.95, 2800, 160), T(170, 42, 0.16, 0.5)), thump: mixf(T(210, 48, 0.17, 0.62, 'sine'), N(0.08, 0.3, 1600, 300)), harpoon: mixf(N(0.12, 0.4, 5000, 900, 2, 'bandpass'), T(620, 180, 0.1, 0.2, 'triangle')), saw: mixf(T(900, 1500, 0.11, 0.12, 'sawtooth'), N(0.08, 0.2, 6500, 3500, 2, 'bandpass')),
  pistol: mixf(N(0.07, 0.4, 4600, 900), T(700, 220, 0.07, 0.24)), hammer: mixf(T(150, 38, 0.2, 0.75, 'sine'), N(0.12, 0.5, 1900, 180)), rail: mixf(T(2200, 90, 0.34, 0.24, 'sawtooth'), N(0.2, 0.42, 8000, 500)), beam: T(1300, 900, 0.045, 0.1, 'sawtooth'), smg: mixf(N(0.05, 0.32, 5200, 900), T(340, 110, 0.05, 0.2)), flame: N(0.12, 0.2, 1500, 500), rocket: mixf(N(0.36, 0.5, 900, 2600), T(120, 60, 0.2, 0.4, 'sine')), frost: N(0.07, 0.13, 8000, 4500, 3, 'bandpass'), well: T(90, 320, 0.4, 0.42, 'sine'), acid: mixf(N(0.07, 0.14, 2600, 1200, 4, 'bandpass'), T(500, 260, 0.06, 0.08, 'sine')),
};
const arp = (n: number[], dt: number, d: number, g: number, w: OscillatorType = 'square'): Fn => mixf(...n.map((f, i) => later(i * dt, T(f, f, d, g, w))));
const S: Record<string, Fn> = {
  splash:mixf(N(.54,.35,7100,380),T(170,67,.28,.22)),
  boom: mixf(N(0.06, 0.9, 9000, 2200), N(0.6, 1, 1900, 60), T(150, 24, 0.5, 1, 'sine'), later(0.09, N(1.1, 0.4, 420, 45)), later(0.16, N(0.5, 0.12, 3200, 900, 1, 'bandpass'))),
  smack: mixf(N(0.05, 0.7, 3200, 500), T(240, 55, 0.12, 0.6, 'sine')), whack: mixf(N(0.04, 0.8, 5200, 900), T(320, 46, 0.18, 0.8, 'sine'), T(1500, 700, 0.03, 0.14)), snap: mixf(N(0.03, 0.6, 7000, 2600), T(900, 220, 0.09, 0.22, 'triangle')), crash: mixf(T(64, 22, 0.9, 1, 'sine'), N(1.1, 0.95, 950, 55), N(0.12, 0.6, 5200, 900), later(0.18, N(0.4, 0.3, 2200, 400)), later(0.42, N(0.5, 0.2, 1500, 260))),
  panic: mixf(T(520, 980, 0.13, 0.1, 'sawtooth'), later(0.12, T(980, 560, 0.2, 0.1, 'sawtooth'))), trip: T(420, 150, 0.12, 0.12, 'triangle'), grab: mixf(N(0.05, 0.3, 1800, 600), T(180, 330, 0.09, 0.2)), throw: mixf(N(0.2, 0.36, 500, 3400, 1.2, 'bandpass'), T(190, 420, 0.12, 0.14)), sleep: arp([660, 494, 392], 0.12, 0.2, 0.1, 'sine'), gale: N(0.42, 0.5, 400, 2600, 0.9, 'bandpass'), brk: N(0.1, 0.24, 1700, 320), chip: N(0.035, 0.13, 3600, 1500), gib: mixf(N(0.16, 0.6, 1300, 220), T(330, 70, 0.14, 0.24, 'sawtooth'), later(0.05, N(0.1, 0.26, 700, 300, 3, 'bandpass'))), shatter: mixf(N(0.26, 0.4, 8000, 3600, 2, 'highpass'), arp([2400, 1900, 2900], 0.03, 0.07, 0.1, 'sine')), hit: T(420, 210, 0.04, 0.16), ping: T(2100, 1700, 0.07, 0.12, 'triangle'), clang: mixf(T(900, 700, 0.14, 0.2, 'triangle'), T(1340, 1100, 0.1, 0.12, 'triangle')), parry: arp([1200, 1800], 0.03, 0.09, 0.16, 'triangle'),
  pdie: mixf(T(520, 60, 0.5, 0.34, 'sawtooth'), N(0.3, 0.5, 1400, 120)), jump: T(230, 435, 0.12, 0.18, 'triangle'), wjump: T(260, 480, 0.09, 0.12), djump: mixf(T(340, 718, 0.15, 0.17, 'triangle'), later(0.058, T(714, 1040, 0.14, 0.13, 'sine'))), dash: N(0.16, 0.3, 700, 3600, 1, 'bandpass'), swing: N(0.09, 0.22, 1100, 3800, 1.5, 'bandpass'), land: mixf(T(76, 30, 0.34, 0.8, 'sine'), N(0.3, 0.55, 760, 80)), quake: mixf(T(70, 24, 0.5, 0.95, 'sine'), N(0.4, 0.7, 600, 60)), creak: mixf(T(130, 82, 0.3, 0.2, 'sawtooth'), later(0.16, T(96, 150, 0.34, 0.16, 'sawtooth')), later(0.1, N(0.05, 0.4, 4200, 1200)), later(0.3, N(0.05, 0.4, 3600, 1000))), thud: T(110, 55, 0.07, 0.24, 'sine'), boing: T(170, 640, 0.2, 0.26, 'triangle'),
  rescue: arp([523, 659, 784, 1047], 0.06, 0.13, 0.18), get: arp([660, 880, 1320], 0.05, 0.1, 0.17), swap: arp([440, 660], 0.05, 0.1, 0.13), cp: arp([392, 523, 659], 0.09, 0.2, 0.17, 'triangle'), key: arp([784, 988, 1175, 1568], 0.05, 0.12, 0.15), planted: arp([220, 220, 330], 0.1, 0.12, 0.26), tick: T(1000, 1000, 0.03, 0.12), goal: arp([392, 523, 659, 784, 1047], 0.09, 0.26, 0.2), won: arp([523, 523, 523, 698, 880, 1047], 0.11, 0.24, 0.2), lost: arp([330, 294, 262, 196], 0.16, 0.3, 0.2), nope: T(150, 110, 0.12, 0.2), alert: T(880, 1320, 0.07, 0.13), tell: T(1500, 1500, 0.03, 0.07), btell: mixf(T(195, 355, 0.21, 0.26, 'sawtooth'), later(0.112, T(360, 640, 0.24, 0.23, 'triangle'))), beep: arp([1400, 1400, 1400], 0.09, 0.05, 0.16), laze: T(1900, 2300, 0.3, 0.05, 'sine'), hiss: N(0.5, 0.26, 4000, 6500, 1, 'highpass'), eshot: mixf(N(0.06, 0.22, 2800, 600), T(200, 90, 0.05, 0.13)),
  emp: mixf(T(60, 1500, 0.24, 0.26, 'sawtooth'), later(0.2, N(0.32, 0.4, 7000, 800))), dome: T(260, 540, 0.36, 0.2, 'sine'), warp: T(900, 110, 0.5, 0.2, 'sine'), cloak: T(700, 300, 0.3, 0.14, 'sine'), rush: arp([440, 554, 659, 880], 0.05, 0.12, 0.16), whistle: T(1900, 520, 0.8, 0.12, 'sine'), grap: N(0.12, 0.3, 3000, 6000, 3, 'bandpass'), tele: T(400, 1600, 0.16, 0.15, 'sine'), spawn: arp([330, 494], 0.06, 0.12, 0.12), join: arp([523, 784], 0.08, 0.16, 0.18), left: arp([523, 349], 0.08, 0.16, 0.16), shieldpop: mixf(T(1000, 200, 0.2, 0.22, 'triangle'), N(0.14, 0.3, 5000, 1500)), guardbreak: mixf(N(0.2, 0.4, 5200, 900), T(620, 200, 0.16, 0.2)), stomp: T(200, 60, 0.12, 0.4, 'sine'), burst: N(0.3, 0.5, 900, 240), dig: N(0.09, 0.12, 700, 240), bossin: arp([98, 98, 104, 98], 0.18, 0.26, 0.42, 'sawtooth'), phase: arp([196, 147, 110], 0.1, 0.26, 0.34, 'sawtooth'), bossdie: mixf(N(1.6, 1, 1500, 40), T(160, 20, 1.4, 0.85, 'sawtooth')), horn: mixf(T(291, 285, 0.92, 0.22, 'sawtooth'), T(349, 343, 0.85, 0.17, 'sawtooth'), later(0.33, T(218, 211, 0.86, 0.32, 'triangle')), later(0.33, T(346, 337, 0.7, 0.17, 'sawtooth'))), rayon: T(120, 90, 0.5, 0.4, 'sawtooth'), empty: T(300, 200, 0.06, 0.16), crate: N(0.16, 0.36, 1500, 420), cutline: T(620, 700, 0.03, 0.07), ui: T(520, 680, 0.05, 0.13), uiback: T(420, 300, 0.06, 0.12), vote: arp([392, 587], 0.07, 0.14, 0.18), crack: N(0.08, 0.2, 5200, 2500), wave: T(330, 247, 0.3, 0.16, 'sawtooth'), ship: T(80, 130, 0.8, 0.24, 'sawtooth'), gate: mixf(T(90, 60, 0.4, 0.3, 'sawtooth'), N(0.3, 0.2, 900, 300)), mech: arp([110, 165, 220], 0.09, 0.2, 0.26, 'sawtooth'), taunt: arp([392, 494, 392], 0.08, 0.1, 0.12), board: arp([659, 988], 0.06, 0.12, 0.14), heal: T(880, 1175, 0.1, 0.07, 'sine'), rise: T(110, 220, 0.4, 0.18, 'sawtooth'), stick: T(700, 500, 0.03, 0.1),
  // A pneumatic punch and a trailing sheet-metal rattle for the dossier reveal.
  reveal: mixf(N(.18,.4,6700,300),T(180,38,.52,.62,'sine'),
    later(.09,N(.52,.5,1200,68)),later(.23,T(810,360,.26,.09,'triangle'))),
  foot: N(0.09, 0.18, 1200, 260),
  climb: N(0.09, 0.13, 3200, 720),
  step: mixf(T(90, 43, 0.16, 0.29, 'sine'), N(0.15, 0.28, 700, 160)),
  special: mixf(N(0.21, 0.35, 610, 2600, 1, 'bandpass'), T(310, 650, 0.11, 0.12, 'triangle')),
  gust: N(0.28, 0.13, 930, 1600, 1, 'bandpass'),
  jet: N(0.18, 0.25, 1800, 640),
  singe: N(0.17, 0.11, 2400, 1400, 0.8, 'highpass'),
  spark: N(0.045, 0.13, 5200, 1200, 1, 'bandpass'),
  ric: mixf(T(2100, 740, 0.13, 0.09, 'sine'), N(0.05, 0.15, 7200, 3300)),
  arc: mixf(T(360, 1500, 0.065, 0.1, 'sawtooth'), N(0.085, 0.26, 5400, 900)),
  grow: T(180, 420, 0.17, 0.14, 'sine'),
  spawnmite: T(760, 270, 0.16, 0.13, 'triangle'),
  fall: N(0.19, 0.3, 790, 220),
  drop: T(480, 120, 0.28, 0.13, 'triangle'),
};

function sound(ev: Ev, t: number, gain: number, pan: number, priority: number): void {
  const f = ev.e === 'shot' ? GUN[String(ev.k)] : S[ev.e];
  const layer = effects(ev);
  const level = gain * (layer ? bank.play(layer, sfxG, t, gain, pan, priority) : 1);
  if (f && level > 0.001) f(t, level, pan);
}

export function play(k: string, v = 1, pan = 0): void {
  if (!ac || ac.state !== 'running' || !vol.sfx) return;
  const t = ac.currentTime;
  if (t - (lastAt.get(k) ?? -1) < 0.028) return;
  lastAt.set(k, t);
  sound({ e: k, x: 0, y: 0 }, t, v, pan, 3);
}

let quietUntil = 0;
export function playEvents(events: Ev[], ears: Ear[]): void {
  if (!ac || ac.state !== 'running' || !vol.sfx || !events.length) return;
  const t = ac.currentTime;
  for (const { ev, gain, pan, priority, gap, id } of selectCues(events, ears)) {
    if (t - (lastAt.get(id) ?? -1) < gap) continue;
    lastAt.set(id, t);
    if (priority === 3 || (t >= quietUntil && ev.e === 'boom' && Number(ev.r) >= 44 && gain > 0.6)) {
      // Briefly lower the score and environment under warnings, rewards and major blasts.
      backing.gain.cancelScheduledValues(t);
      backing.gain.setTargetAtTime(priority === 3 ? 0.43 : 0.69, t, 0.013);
      backing.gain.setTargetAtTime(1, t + 0.16, 0.17);
      if (priority === 3) quietUntil = t + 0.24;
    }
    const trim = t < quietUntil ? [0.35, 0.5, 0.72, 1][priority] : 1;
    sound(ev, t, gain * trim, pan, priority);
    if(ev.e==='whistle'){
      for(const dt of [0,.22,.4,.54,.65]){
        N(.065,.23,1550,410)(t+dt,gain*trim,pan);
        N(.045,.21,900,260)(t+dt+.042,gain*trim,pan);
      }
    }
    if(ev.e==='creak' && Number(ev.n)>12) {
      const v=gain*trim*.35;
      T(310,74,.38,.5,'triangle')(t,v,pan);
      N(.18,.45,4300,550)(t+.11,v,pan);
      N(.52,.52,1200,100)(t+.29,v,pan);
    }
  }
}

export function previewSound(): void {
  if (!ac || ac.state !== 'running' || !vol.sfx) return;
  const t = ac.currentTime;
  if (t - (lastAt.get('preview') ?? -2) < 1.6) return;
  lastAt.set('preview', t);
  sound({ e: 'shot', x: 0, y: 0, k: 'rifle' }, t + 0.1, 0.85, -0.55, 2);
  sound({ e: 'brk', x: 0, y: 0, m: Tile.GLASS }, t + 0.28, 0.88, 0.55, 1);
  sound({ e: 'boom', x: 0, y: 0, r: 38 }, t + 0.75, 0.76, 0, 2);
  sound({ e: 'cp', x: 0, y: 0 }, t + 1.18, 1, 0, 3);
}

/* ---------- Music ---------- */
interface Song { bpm: number; root: number; prog: number[]; scale: number[]; drums: [string, string, string]; bass: string; lead: OscillatorType; seed: number; dens: number; pad?: boolean; swing?: number }
const MIN = [0, 2, 3, 5, 7, 8, 10], DOR = [0, 2, 3, 5, 7, 9, 10], PHR = [0, 1, 4, 5, 7, 8, 10], MAJ = [0, 2, 4, 5, 7, 9, 11], LOC = [0, 1, 3, 5, 6, 8, 10];
const SONGS: Record<string, Song> = {
  title: { bpm: 132, root: 40, prog: [0, 0, 5, 6], scale: MIN, drums: ['x...x...x...x...', '....x.......x...', 'x.x.x.x.x.x.x.x.'], bass: 'x.xx..x.x.xx..x.', lead: 'square', seed: 3, dens: 0.5, pad: true }, hub: { bpm: 96, root: 45, prog: [0, 3, 4, 3], scale: DOR, drums: ['x.....x.x.......', '....x.......x..x', '..x...x...x...x.'], bass: 'x..x..x...x.x...', lead: 'triangle', seed: 11, dens: 0.38, swing: 0.2 },
  dock: { bpm:132,root:38,prog:[0,3,5,1,0,4,3,6],scale:DOR,drums:['x..x...xx.x...x.','....x......xx...','x.xx.x.xx.xx.x.x'],bass:'xx....x...xx..x.',lead:'triangle',seed:418,dens:.47,pad:true },
  jungle: { bpm: 144, root: 40, prog: [0, 0, 3, 4], scale: DOR, drums: ['x..x..x.x..x..x.', '....x.......x...', 'x.xxx.x.x.xxx.x.'], bass: 'x.x.xx..x.x.xx.x', lead: 'square', seed: 21, dens: 0.55 }, city: { bpm: 126, root: 43, prog: [0, 5, 3, 4], scale: MIN, drums: ['x...x...x...x...', '....x.......x...', '..x...x...x...x.'], bass: '..x...x...x...xx', lead: 'sawtooth', seed: 33, dens: 0.42, pad: true }, desert: { bpm: 118, root: 38, prog: [0, 1, 0, 6], scale: PHR, drums: ['x.....x...x.....', '....x..x....x...', 'x..x..x.x..x..x.'], bass: 'x..x..x.x.....x.', lead: 'square', seed: 44, dens: 0.6 },
  ice: { bpm: 108, root: 42, prog: [0, 5, 2, 6], scale: MIN, drums: ['x.......x.x.....', '....x.......x...', 'x...x...x...x...'], bass: 'x.......x...x...', lead: 'triangle', seed: 52, dens: 0.5, pad: true }, bio: { bpm: 112, root: 39, prog: [0, 1, 4, 1], scale: LOC, drums: ['x...x..x..x.x...', '....x.......x.x.', 'x.x...x.x.x...x.'], bass: 'xx..x..x.xx..x..', lead: 'sawtooth', seed: 66, dens: 0.4 }, hq: { bpm: 138, root: 41, prog: [0, 0, 5, 4], scale: PHR, drums: ['x...x...x...x...', '....x..x....x..x', 'x.x.x.x.x.x.x.x.'], bass: 'x.x.x.x.x.x.x.x.', lead: 'square', seed: 73, dens: 0.45, pad: true },
  boss: { bpm: 164, root: 38, prog: [0, 0, 1, 6], scale: PHR, drums: ['x.x...x.x.x...x.', '....x.......x...', 'xxxxxxxxxxxxxxxx'], bass: 'xxx.xxx.xxx.xx.x', lead: 'sawtooth', seed: 88, dens: 0.6 }, final: { bpm: 172, root: 36, prog: [0, 5, 1, 4], scale: PHR, drums: ['x.xx..x.x.xx..x.', '....x..x....x.xx', 'x.x.x.x.x.x.x.x.'], bass: 'x.xxx.xxx.xxx.xx', lead: 'square', seed: 97, dens: 0.66, pad: true }, story: { bpm: 84, root: 45, prog: [0, 3, 5, 4], scale: DOR, drums: ['x.......x.......', '....x.......x...', '..x...x...x...x.'], bass: 'x.....x.x.......', lead: 'triangle', seed: 104, dens: 0.3, pad: true }, ending: { bpm: 104, root: 48, prog: [0, 4, 5, 3], scale: MAJ, drums: ['x...x...x...x...', '....x.......x...', 'x.x.x.x.x.x.x.x.'], bass: 'x..x..x.x..x..x.', lead: 'square', seed: 113, dens: 0.55, pad: true },
};
let cur = '', nextT = 0, stepN = 0, lead: number[] = [];
let drive=1;
export function music(k: string, action=1): void { drive=action; if (k === cur) return; cur = k; stepN = 0; nextT = ac ? ac.currentTime + 0.08 : 0; const s = SONGS[k]; if (!s) return; let r = s.seed; const q = () => { r = (Math.imul(r, 1103515245) + 12345) & 0x7fffffff; return r / 0x7fffffff; }; const A: number[] = [], B: number[] = []; let n = 4; for (const L of [A, B]) for (let i = 0; i < 16; i++) { if (q() < (i % 4 === 0 ? s.dens + 0.35 : s.dens * 0.8)) { n += Math.floor(q() * 5) - 2; n = Math.max(0, Math.min(11, n)); L.push(n); } else L.push(-1); } lead = [...A, ...B, ...A, ...B.slice(0, 8), ...A.slice(8)]; }
const hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
function schedule(): void {
  const s = SONGS[cur]; if (!ac || !s || ac.state !== 'running') return; const d = 60 / s.bpm / 4; if (nextT < ac.currentTime - 0.3) nextT = ac.currentTime + 0.05;
  while (nextT < ac.currentTime + 0.14) {
    const i = stepN % 16, bar = Math.floor(stepN / 16), t = nextT + (i % 2 ? d * (s.swing ?? 0) : 0), deg = s.prog[bar % s.prog.length], note = (n: number, o: number) => hz(s.root + o * 12 + s.scale[(((deg + n) % 7) + 7) % 7] + 12 * Math.floor((deg + n) / 7)), sec = Math.floor(bar / 8) % 3;
    if (drive>=2 && i%4===2) tone(t,95,31,.12,.35,'sine',musG);
    if (drive===3 && i%2===0) tone(t,note([0,2,4,6][(i>>1)%4],3),note(4,3),d*.8,.064,'triangle',musG,.25);
    if (drive>0 && s.drums[0][i] === 'x') tone(t, 150, 40, 0.13, 0.9, 'sine', musG); if (s.drums[1][i] === 'x') { hiss(t, 0.13, 0.5, 2600, 900, 0.7, 'bandpass', musG); tone(t, 210, 130, 0.07, 0.3, 'triangle', musG); } if (drive>0 && s.drums[2][i] === 'x') hiss(t, 0.03, 0.14, 9000, 8000, 0.7, 'highpass', musG);
    if (s.bass[i] === 'x') tone(t, note(0, i % 8 === 6 ? 1 : 0), note(0, i % 8 === 6 ? 1 : 0), d * 1.5, 0.42, 'sawtooth', musG);
    const l = lead[stepN % lead.length]; if ((drive>0 || i%4===0) && l >= 0 && !(sec === 1 && bar % 2 === 0)) { tone(t, note(l, 2), note(l, 2), d * 1.8, 0.15, s.lead, musG, 0.15); if (sec === 2) tone(t + d * 1.5, note(l, 3), note(l, 3), d * 1.4, 0.05, s.lead, musG, -0.35); }
    if (s.pad && i === 0) for (const k of [0, 2, 4]) tone(t, note(k, 1), note(k, 1), d * 15, 0.06, 'triangle', musG, (k - 2) * 0.2); if (sec && i % 2 === 0) tone(t, note([0, 2, 4, 7][(i >> 1) % 4], 2), note([0, 2, 4, 7][(i >> 1) % 4], 2), d * 0.9, 0.045, 'square', musG, -0.25);
    nextT += d; stepN++;
  }
}
