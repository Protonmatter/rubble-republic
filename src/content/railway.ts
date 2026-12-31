import { Builder } from '../sim/builder.ts';
import { T } from '../sim/tiles.ts';
import { span } from './drills.ts';

const WIDTH = [136, 134, 142, 80, 142, 156, 132, 88];
/** Machinery that never falls, so it needs ground that cannot be dug away. */
const FIXED = new Set(['ticket', 'live', 'leak', 'lever', 'box', 'coupler', 'clamp']);

export function railway(id: number) {
  const w = WIDTH[id - 41],
    arena = id === 44 || id === 48,
    b = new Builder(w, 34, id * 135);
  // Ballast over clay over a brick vault. Boss arenas lose only the ballast, so nobody sinks into a pit.
  b.rect(0, 24, w, 1, T.ROCK)
    .rect(0, 25, w, 6, T.DIRT)
    .rect(0, 26, w, 1, T.BRICK)
    .rect(0, arena ? 25 : 31, w, 9, T.BEDROCK)
    .rect(0, 24, 1, 10, T.BEDROCK)
    .rect(w - 1, 24, 1, 10, T.BEDROCK)
    .begin(4, 24)
    .end(w - 6, 24);
  b.mods.weather = 'dust';
  b.goal = 'targets';
  b.need = 1;
  const signal = (x: number, y = 24) => b.prop('target', x, y, { hp: 8, s: y < 24 ? 'high' : 'low' });
  const car = (x: number, y: number, end: number, z = y) => b.plat(x, y, 7, end, z, 1.1, 'rail');
  const deck = (x: number, y: number, n: number) =>
    b
      .plank(x, y, n)
      .ladder(x, y, 23)
      .rect(x + n - 1, y, 1, 24 - y, T.STEEL);
  const ticket = (x: number) => b.prop('ticket', x, 24, { hp: 24, w: 24, h: 28 });
  /** A service room under the track. The hatch and ladder at row 24 lead in and out. */
  const room = (x: number, n: number, hatch: number, foes: [string, number][] = []) => {
    b.clear(x, 27, n, 4)
      .back(x, 27, n, 4, 3)
      .rect(x - 1, 27, 1, 4, T.BRICK)
      .rect(x + n, 27, 1, 4, T.BRICK)
      .set(hatch, 24, T.PLANK)
      .ladder(hatch, 25, 30);
    for (const [k, at] of foes) b.foe(k, at, 31);
    return b;
  };
  /** Loose freight, two crates high, low enough for a train to pass over. */
  const freight = (...xs: number[]) => {
    for (const x of xs) b.rect(x, 22, 3, 2, T.CRATE);
    return b;
  };
  switch (id) {
    case 41:
      b.sign(8, 'Shoot the signal to divert freight. Upper bridge or trench?', 24);
      signal(20);
      ticket(40);
      car(24, 19, 55, 19);
      deck(52, 17, 11);
      b.cp(48, 24)
        .cap(56, 17)
        .crate(63, 'seam', 24)
        .foe('pointsman', 34, 24)
        .foe('guard', 54, 24)
        .tower(73, 24, 6, 'sniper');
      freight(12, 57, 67).barrels([32, 60], 24);
      b.house(81, 24, 13, 3, { foe: ['fare', 'guard', 'lobber'] })
        .crane(97, 24, 14, 9, 9)
        .foe('guard', 105, 24)
        .cp(101, 24)
        .chimney(111, 24, 13)
        .scaffold(118, 24, 3, ['guard', 'temp', 'sniper'])
        .tank(115, 24);
      room(12, 18, 16, [['temp', 24]]).crate(27, 'ammo', 31);
      room(34, 14, 45, [
        ['shield', 38],
        ['temp', 41],
      ]).barrels([36], 31);
      room(64, 20, 66, [
        ['guard', 74],
        ['temp', 78],
      ])
        .cap(81, 31)
        .barrels([76], 31);
      room(100, 20, 103, [['guard', 114]]).crate(117, 'bazooka', 31);
      break;
    case 42:
      // The span lands on solid ground. The trench starts beyond it.
      b.rect(0, 24, 37, 10, T.BEDROCK);
      span(b);
      b.goal = 'span';
      b.cp(35, 24)
        .crate(39, 'foam', 24)
        .foe('fare', 45, 24)
        .tower(51, 24, 7, 'guard')
        .pipes(66, 24)
        .foe('rigger', 76, 24);
      car(57, 18, 83, 21);
      b.prop('clamp', 57, 24, { hp: 5, n: 1, h: 32, w: 20 });
      freight(61, 70, 79).barrels([64, 82], 24).foe('guard', 73, 24);
      b.cp(91, 24)
        .house(94, 24, 13, 3, { foe: ['shield', 'guard', 'lobber'] })
        // Leave the hook at column 120 and the full width of its load clear.
        .columns([109, 113, 117], 24, 10)
        .foe('guard', 116, 24)
        .crane(123, 24, 13, -3, 8)
        .foe('temp', 120, 24);
      room(41, 15, 43, [
        ['guard', 50],
        ['temp', 53],
      ]).crate(54, 'ammo', 31);
      room(60, 18, 63, [
        ['shield', 70],
        ['temp', 73],
      ])
        .barrels([67], 31)
        .cap(76, 31);
      room(94, 16, 108, [
        ['guard', 100],
        ['lobber', 97],
      ]).barrels([103], 31);
      break;
    case 43:
      b.mods.dark = true;
      b.need = 2;
      signal(26);
      signal(71);
      b.sign(7, 'Break both feeds. Live rails pulse red.', 24)
        .crate(13, 'flare', 24)
        .prop('leak', 20, 24)
        .foe('patcher', 68, 24)
        .prop('live', 35, 24)
        .prop('live', 80, 24)
        .cp(52, 24)
        .foe('welder', 44, 24);
      deck(30, 18, 12);
      deck(74, 18, 13);
      b.cap(80, 18);
      b.foe('guard', 36, 18)
        .bunker(55, 24, 11, ['guard', 'shield'])
        .house(90, 24, 13, 3, { foe: ['watchman', 'guard', 'lobber'] })
        .cp(106, 24)
        .scaffold(110, 24, 3, ['guard', 'temp', 'sniper'])
        .chimney(119, 24, 13)
        .bunker(125, 24, 9, ['fare', 'guard']);
      freight(46, 76).barrels([39, 84, 117], 24);
      room(11, 14, 14, [
        ['temp', 19],
        ['temp', 22],
      ]).crate(24, 'ammo', 31);
      room(38, 13, 43, [['guard', 46]]).barrels([49], 31);
      room(56, 22, 69, [
        ['shield', 63],
        ['temp', 66],
      ])
        .cap(58, 31)
        .barrels([74], 31);
      room(92, 24, 105, [
        ['guard', 98],
        ['guard', 111],
      ])
        .cap(94, 31)
        .crate(114, 'shield', 31);
      break;
    case 44:
      b.goal = 'boss';
      b.sign(6, 'Throw a switch during a sweep. Jump the low beam.', 24)
        .cp(13, 24)
        .crate(10, 'bazooka', 24)
        .foe('turnstile', 39, 24)
        .prop('lever', 24, 24)
        .prop('lever', 58, 24)
        .ladder(18, 17, 23)
        .plank(18, 17, 9)
        .ladder(62, 17, 23)
        .plank(55, 17, 8)
        .cap(56, 17);
      car(23, 21, 59);
      // Two loads hang over the machine. The masts stand clear of the flag and the way out.
      b.crane(3, 24, 17, 27, 12)
        .crane(77, 24, 17, -26, 12)
        .barrels([28, 53], 24)
        .tank(66, 24);
      break;
    case 45:
      b.goal = 'rescue';
      b.need = 3;
      b.sign(7, 'Board the cars. Catch the night shift before departure.', 24).crate(11, 'foam', 24);
      for (const [i, x] of [17, 47, 79].entries()) {
        car(x, 21, x + 13, 18);
        b.prop('cap', x, 21, { s: 'vip' })
          .ladder(x - 3, 17, 23)
          .foe('guard', x + 11, 24);
        freight(x + 14).barrels([x + 8], 24);
      }
      b.cp(42, 24).cp(75, 24).foe('drone', 99, 16);
      b.chimney(38, 24, 12)
        .tower(68, 24, 9, 'watchman')
        .cp(102, 24)
        .house(105, 24, 13, 3, { foe: ['fare', 'guard', 'sniper'] })
        .crane(121, 24, 13, 7, 9)
        .foe('guard', 127, 24)
        .tank(124, 24);
      room(10, 16, 12, [
        ['temp', 18],
        ['temp', 22],
      ]).crate(24, 'ammo', 31);
      room(32, 14, 43, [['shield', 36]]).barrels([39], 31);
      room(54, 20, 71, [
        ['guard', 59],
        ['temp', 63],
      ])
        .cap(56, 31)
        .barrels([67], 31);
      room(86, 24, 103, [
        ['guard', 92],
        ['lobber', 97],
      ])
        .barrels([95], 31)
        .crate(108, 'chain', 31);
      break;
    case 46:
      b.need = 2;
      b.sign(8, 'First signal picks the line. High route gets a saw.', 24);
      deck(18, 19, 14);
      signal(25, 19);
      signal(36);
      car(39, 21, 63, 15);
      car(83, 16, 110, 22);
      b.prop('clamp', 39, 24, { hp: 5, n: 1, h: 32, w: 20 })
        .foe('pointsman', 51, 24)
        .foe('patcher', 68, 24)
        .tower(75, 24, 7, 'guard')
        .cp(57, 24)
        .cap(88, 24)
        .prop('box', 91, 24)
        .foe('fare', 98, 24);
      freight(46, 60, 82, 102).barrels([49, 63, 105], 24).foe('guard', 65, 24);
      b.cp(118, 24)
        .house(121, 24, 13, 3, { foe: ['shield', 'guard', 'lobber'] })
        .scaffold(138, 24, 3, ['guard', 'temp', 'sniper'])
        .chimney(145, 24, 12);
      room(14, 16, 17, [
        ['temp', 22],
        ['temp', 26],
      ]).crate(28, 'ammo', 31);
      room(42, 24, 54, [
        ['guard', 47],
        ['shield', 60],
      ])
        .barrels([50, 63], 31)
        .cap(44, 31);
      room(72, 14, 81, [['temp', 76]]).barrels([78], 31);
      room(96, 22, 100, [
        ['guard', 106],
        ['temp', 110],
      ])
        .cap(115, 31)
        .barrels([108], 31);
      room(124, 18, 135, [['guard', 129]]).crate(126, 'bazooka', 31);
      break;
    case 47:
      b.need = 3;
      b.chaser = { k: 'paver', d: 'right', at: -8, v: 0.42 };
      b.sign(7, 'Restore three track links ahead of the demolition rig.', 24);
      for (const x of [26, 63, 104]) {
        signal(x);
        b.tower(x + 5, 24, 5, 'guard').crate(x - 8, 'chain', 24);
      }
      b.cp(52, 24).cp(95, 24).cap(70, 24).foe('patcher', 80, 24).prop('ticket', 116, 24, { hp: 22 });
      // The rig brings all of this down behind the crew.
      b.scaffold(12, 24, 2, ['temp', 'temp'])
        .house(39, 24, 10, 2, { foe: ['fare', 'guard'] })
        .chimney(58, 24, 12)
        .scaffold(75, 24, 3, ['temp', 'guard', 'temp'])
        .house(83, 24, 10, 2, { foe: ['guard', 'lobber'] })
        .foe('guard', 120, 24);
      freight(35, 98).barrels([56, 82, 101], 24);
      room(18, 14, 23, [['temp', 27]]).barrels([29], 31);
      room(54, 18, 61, [
        ['guard', 66],
        ['temp', 69],
      ]).crate(56, 'overtime', 31);
      room(96, 16, 108, [['temp', 101]]).barrels([99], 31);
      break;
    case 48:
      b.goal = 'boss';
      b.cp(23, 24)
        .sign(6, 'Break the two gold couplers. Take the train home.', 24)
        .crate(10, 'chain', 24)
        .foe('baron', 49, 24)
        .prop('coupler', 27, 24, { hp: 14, w: 18, h: 23 })
        .prop('coupler', 65, 24, { hp: 14, w: 18, h: 23 })
        .prop('ticket', 74, 24, { hp: 38, w: 26, h: 30 });
      b.crate(31, 'shield', 24)
        .crate(37, 'bazooka', 24)
        .plank(19, 18, 7)
        .ladder(19, 18, 23)
        .plank(66, 18, 7)
        .ladder(72, 18, 23);
      b.cap(22, 18).crate(70, 'bazooka', 18);
      b.crane(85, 24, 17, -27, 12).barrels([34, 69], 24);
      break;
  }
  for (const o of b.props) if (FIXED.has(o.k)) b.rect(o.x - 1, 24, 3, 1, T.BEDROCK);
  return arena ? b : b.crowd(0.6);
}
export const LINE = Array.from({ length: 8 }, (_, i) => () => railway(41 + i));
