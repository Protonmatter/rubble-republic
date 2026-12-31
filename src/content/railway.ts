import { Builder } from '../sim/builder.ts';
import { T } from '../sim/tiles.ts';
import { span } from './drills.ts';

export function railway(id: number) {
  const w = [92, 97, 108, 80, 116, 123, 132, 88][id - 41],
    b = new Builder(w, 34, id * 135);
  // The brick service trench remains traversable after either elevated route falls.
  b.rect(0, 24, w, 10, T.BEDROCK)
    .rect(0, 25, w, 2, T.BRICK)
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
      break;
    case 42:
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
      break;
    case 43:
      b.mods.dark = true;
      b.need = 2;
      signal(26);
      signal(71);
      b.sign(7, 'Break both feeds. Live rails pulse red.', 24)
        .crate(13, 'flare', 24)
        .prop('leak', 20, 24)
        .foe('patcher', 94, 24)
        .prop('live', 35, 24)
        .prop('live', 80, 24)
        .cp(52, 24)
        .foe('welder', 44, 24)
        .foe('guard', 62, 24)
        .foe('watchman', 89, 24);
      deck(30, 18, 12);
      deck(74, 18, 13);
      b.cap(80, 18);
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
      break;
    case 45:
      b.goal = 'rescue';
      b.need = 3;
      b.sign(7, 'Board the cars. Catch the night shift before departure.', 24).crate(11, 'foam', 24);
      for (const [i, x] of [17, 47, 79].entries()) {
        car(x, 21, x + 19, 18);
        b.prop('cap', x, 21, { s: 'vip' })
          .ladder(x - 3, 17, 23)
          .foe('guard', x + 11, 24);
      }
      b.cp(42, 24).cp(75, 24).foe('drone', 99, 16);
      break;
    case 46:
      b.need = 2;
      b.sign(8, 'First signal picks the line. High route gets a saw.', 24);
      deck(18, 19, 14);
      signal(25, 19);
      signal(36);
      car(39, 21, 74, 15);
      car(83, 16, 110, 22);
      b.prop('clamp', 39, 24, { hp: 5, n: 1, h: 32, w: 20 })
        .foe('pointsman', 51, 24)
        .foe('patcher', 68, 24)
        .tower(75, 24, 7, 'guard')
        .cp(57, 24)
        .cap(88, 24)
        .prop('box', 91, 24)
        .foe('fare', 98, 24);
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
      break;
  }
  return b;
}
export const LINE = Array.from({ length: 8 }, (_, i) => () => railway(41 + i));
