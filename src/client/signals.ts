import type { Prompts } from './input.ts';
import { text } from './assets.ts';
import type { Enemy, Player, State } from '../sim/state.ts';
import { TOOLS } from '../sim/tools.ts';
import { MACHINES } from '../content/targets.ts';
import { SLOT_COLOR } from './theme.ts';
type C = CanvasRenderingContext2D;
const ink = '#181829',
  gold = '#ffcf57';
export function machine(c: C, id: number, x: number, y: number, t: number) {
  const def = MACHINES[id];
  if (!def) return false;
  c.save();
  c.translate(Math.round(x), Math.round(y));
  c.fillStyle = ink;
  c.fillRect(-14, -33, 28, 33);
  c.fillStyle = def[3];
  c.fillRect(-12, -31, 24, 27);
  c.fillStyle = ink;
  if (id === 34) {
    for (let i = 0; i < 3; i++) {
      c.fillRect(-11, -29 + i * 8, 22, 6);
      c.fillStyle = gold;
      for (let j = 0; j < 3; j++) c.fillRect(-11 + j * 7 + ((t >> 2) % 5), -29 + i * 8, 2, 6);
      c.fillStyle = ink;
    }
  } else if (id === 35) {
    c.fillRect(-10, -29, 20, 21);
    c.strokeStyle = '#95ffff';
    c.lineWidth = 2;
    c.beginPath();
    c.arc(0, -19, 8, 0, 7);
    c.stroke();
    c.translate(0, -19);
    c.rotate(t * 0.018);
    c.fillStyle = '#95ffff';
    c.fillRect(-8, -1, 16, 2);
    c.fillRect(-1, -8, 2, 16);
  } else {
    c.beginPath();
    c.moveTo(6, -31);
    for (const [u, v] of [
      [-9, -15],
      [0, -15],
      [-6, -5],
      [9, -20],
      [2, -20],
    ])
      c.lineTo(u, v);
    c.fill();
  }
  c.restore();
  text(
    c,
    id > 40 ? (id === 43 ? 'FEED' : 'SWITCH') : ['SORTER', 'MAIN', '', 'RELAY'][id - 34],
    x,
    y - 47,
    def[3],
    1,
    0.5,
  );
  return true;
}
export function belt(c: C, p: Player, x: number, y: number, keys: Prompts, width: number) {
  const held = !!(p.prev & 256);
  if (!held && !p.order && !p.toolT && p.anchor < 0 && p.chargeX < 0) return;
  const label = p.order
    ? 'WAIT <   ^ PULL   > CUT   v HELP'
    : TOOLS[p.tool] +
      (p.tool === 0 && p.anchor >= 0
        ? ' PULL'
        : p.tool === 1 && p.chargeX >= 0
          ? ' LIVE'
          : held
            ? ' +SPEC'
            : '');
  const w = label.length * 6 + 12;
  x = Math.max(w / 2 + 4, Math.min(width - w / 2 - 4, x));
  y = Math.max(98, y);
  if (held && !p.order) {
    const hint = keys.melee + ' CYCLE  ' + keys.spec + ' USE  ' + keys.reserve + ' RESERVE';
    const size = hint.length * 6 + 10,
      mid = Math.max(size / 2, Math.min(width - size / 2, x));
    c.fillStyle = ink;
    c.fillRect(mid - size / 2, y - 65, size, 14);
    text(c, hint, mid, y - 62, '#fff4ca', 1, 0.5);
  }
  c.fillStyle = ink;
  c.fillRect(x - w / 2, y - 50, w, 15);
  text(c, label, x, y - 47, p.toolT ? '#eadbc7' : gold, 1, 0.5);
  c.fillStyle = SLOT_COLOR[p.slot];
  c.fillRect(x - w / 2, y - 37, w * (1 - Math.min(1, p.toolT / 22)), 2);
}
export function bossSignal(
  c: C,
  e: Enemy,
  x: number,
  y: number,
  oy: number,
  w: number,
  h: number,
  t: number,
) {
  if (e.hp < e.max * 0.67) {
    c.fillStyle = '#241c24';
    for (let n = 0; n < (e.hp < e.max * 0.33 ? 5 : 2); n++) {
      const X = x + Math.sin(n * 2.7) * w * 0.3,
        Y = y - h * (0.4 + (n % 3) * 0.13);
      c.fillRect(X - 2, Y - 3, 6, 7);
      c.fillStyle = t % 12 < 5 ? '#ff9d4c' : '#bc5237';
      c.fillRect(X, Y - 2, 2, 4);
      c.fillStyle = '#241c24';
    }
  }
  if (e.a === 1) {
    c.fillStyle = gold;
    c.fillRect(x - w / 2, y - h - 5, w * (1 - e.t / 46), 2);
  }
  if (e.k === 'auditor' && e.a === 2 && e.t >= 126 && e.t <= 210) {
    const lock = e.t <= 150,
      Y = e.b - oy;
    c.fillStyle = lock ? '#ff644d' : gold;
    for (let n = -4; n <= 4; n++)
      c.fillRect(x + n * 7, Y + (lock ? (Math.abs(n) % 2) * 3 : Math.sin(t * 0.35 + n) * 3), 6, 3);
    text(c, lock ? '! MOVE !' : 'TRACKING', x, Y - 19, lock ? '#ff7965' : gold, 1, 0.5);
  }
}
// Distant, non-interactive industrial silhouettes. Keep the playing plane unobscured.
export function skyline(
  c: C,
  s: State,
  biome: string,
  ox: number,
  oy: number,
  w: number,
  h: number,
  t: number,
) {
  if (!s.mission) return;
  const port = s.mission >= 33 && s.mission <= 40,
    rail = s.mission >= 41;
  c.save();
  c.globalAlpha = 0.48;
  const pane = (x: number, y: number, a: number, b: number, color = '#253045') => {
    c.fillStyle = color;
    c.fillRect(Math.round(x), Math.round(y), a, b);
  };
  const y = Math.round(h * 0.48 - oy * 0.035),
    X = -Math.round(ox * 0.19) % 410;
  for (let x = X - 410; x < w; x += 410) {
    if (rail || biome === 'ice') {
      pane(x, y, 410, 5);
      pane(x + 50, y, 8, 175);
      pane(x + 290, y, 8, 175);
      pane(x + 44, y - 50, 88, 50, '#733c37');
      pane(x + 39, y - 54, 98, 6);
      for (let j = 0; j < 6; j++) pane(x + 48 + j * 14, y - 44, 10, 15, '#ffdb7a');
      if (rail) {
        c.fillStyle = '#fff5cb';
        c.beginPath();
        c.arc(x + 87, y - 63, 11, 0, 7);
        c.fill();
        c.strokeStyle = ink;
        c.beginPath();
        c.moveTo(x + 87, y - 72);
        c.lineTo(x + 87, y - 63);
        c.lineTo(x + 87 + 8 * Math.cos(t / 130), y - 63 + 8 * Math.sin(t / 130));
        c.stroke();
      }
      const a = x + (Math.floor(t * 0.55) % 410);
      pane(a, y - 19, 78, 18, '#166461');
      for (let i = 0; i < 6; i++) pane(a + 4 + i * 12, y - 17, 8, 8, '#ffdb81');
    } else if (biome === 'bio') {
      for (let j = 0; j < 8; j++) {
        let rise = 22 + Math.sin(j * 4 + t * 0.03) * 13;
        pane(x + j * 39, y - rise, 7, 90, '#26494b');
        pane(x + j * 39 - 6, y - rise, 19, 14, '#7ca546');
      }
    } else if (port || biome === 'city' || biome === 'hq') {
      for (let j = 0; j < 4; j++) {
        const z = x + 40 * j,
          Y = y + ((j + s.mission) % 3) * 12;
        pane(z, Y, 38, 128);
        pane(z + 8, Y - 13, 2, 14);
        pane(z + 8, Y - 15, 2, 2, '#ff775c');
        for (let i = 0; i < 12; i++)
          if ((j * 4 + i) % 5)
            pane(z + 3 + (i % 4) * 8, Y + 4 + (i >> 2) * 10, 5, 6, port ? '#f9bf6c' : '#91c9c6');
      }
      if (port) {
        pane(x + 180, y + 20, 107, 60, '#863d34');
        pane(x + 174, y + 15, 119, 6);
        text(
          c,
          s.mission === 35 ? 'PUMP 03' : s.mission === 37 ? 'GRID 07' : 'CUSTOMS',
          x + 199,
          y + 27,
          '#ffe6ac',
        );
      }
    } else {
      pane(x, y, 238, 10);
      for (let j = 0; j < 9; j++) pane(x + 25 * j + ((t >> 2) % 25), y + 2, 12, 4, '#b3895c');
      for (let j = 0; j < 3; j++) {
        pane(x + 90 * j, y, 8, 160);
        pane(x + 70 + j * 20, y - 32, 14, 32, '#774739');
        pane(x + 69 + j * 20, y - 28, 16, 4, '#dd9f59');
      }
    }
  }
  c.restore();
}

// The service bus sits on the permanent upper landing. Its tires, lanyard
// and diagonal bands distinguish the load from a destructible wall.
export function supportRig(c: C, x: number, y: number, open: boolean, inspect: boolean) {
  const rect = (dx: number, dy: number, w: number, h: number, color = ink) => {
    c.fillStyle = color;
    c.fillRect(Math.round(x + dx), Math.round(y + dy), w, h);
  };
  rect(80, -136, 97, 35);
  rect(82, -135, 91, 32, '#d4492d');
  rect(82, -131, 89, 15);
  for (let j = 0; j < 6; j++) rect(84 + j * 14, -129, 11, 11, j === 5 ? '#ffe1a3' : '#71afae');
  rect(82, -114, 91, 3, gold);
  rect(167, -108, 10, 4, '#ffda8b');
  for (const dx of [92, 149]) {
    rect(dx, -106, 12, 10);
    rect(dx + 3, -104, 6, 6, '#95888b');
  }
  if (open) return;
  rect(-71, -162, 78, 6);
  rect(-70, -161, 74, 2, '#7f7273');
  rect(-67, -162, 2, 129);
  rect(-61, -162, 2, 129);
  rect(-68, -40, 8, 10);
  rect(-76, -33, 24, 29);
  rect(-74, -31, 20, 24, gold);
  for (let j = 0; j < 4; j++) {
    rect(-74, -27 + j * 6, 20, 2, '#a44a2a');
    for (let i = 0; i < 4; i++) rect(-73 + j * 5 + i, -16 - i, 2, 4);
  }
  text(c, 'WINCH', x - 64, y - 53, gold, 1, 0.5);
  for (let j = 0; j < 3; j++) rect(-7, -4 - j * 5, 14, 2, gold);
  text(c, 'CUT >', x, y - 30, gold, 1, 0.5);
  if (inspect) {
    for (let j = 0; j < 5; j++) rect(-4 + j * 2, -82 + j * 2, 3, 3, '#fff7bb');
    text(c, 'LEAN >>', x + 32, y - 93, '#aaf4ec', 1, 0.5);
  }
}

export function fittings(c: C, k: string, x: number, y: number, live: boolean) {
  const part = (dx: number, dy: number, w: number, h: number, color = ink) => {
    c.fillStyle = color;
    c.fillRect(Math.round(x + dx), Math.round(y + dy), w, h);
  };
  if (k === 'ticket' || k === 'box') {
    part(-16, -32, 32, 10);
    part(-14, -30, 28, 5, '#e7583c');
    part(-9, -21, 18, 11);
    part(-8, -20, 7, 9, '#ffcd81');
    part(1, -20, 7, 9, '#ffcd81');
    part(-14, -10, 28, 3);
    part(-9, -5, 18, 2, '#7abfa9');
  } else if (k === 'lever') {
    part(-8, -14, 16, 8);
    part(-2, -32, 5, 22, gold);
    part(-6, -37, 14, 8);
    part(-5, -36, 12, 5, '#ed5738');
  } else if (k === 'clamp' || k === 'coupler') {
    part(-12, -22, 24, 4);
    part(-5, -25, 10, 19);
    part(-2, -22, 4, 12, '#d53f32');
    for (const dx of [-10, 7]) part(dx, -12, 3, 4);
  } else if (k === 'live') {
    for (let i = -11; i <= 10; i += 6) part(i, -5, 3, 5, live ? '#fff3b5' : ink);
  } else if (k === 'leak') {
    part(-13, -21, 26, 6);
    part(-4, -25, 9, 24);
    part(-2, -24, 5, 22, '#86d8dc');
  }
}
