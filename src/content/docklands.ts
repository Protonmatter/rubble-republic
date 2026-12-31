import { Builder } from '../sim/builder.ts';
import { T } from '../sim/tiles.ts';

// A continuous quay under the moving equipment provides a second route for heavy crews.
function quay(w: number, id: number) {
  const b = new Builder(w, 42, id * 93);
  b.land(
    [
      [0, 26],
      [w, 26],
    ],
    { mat: T.CONCRETE, depth: 2 },
  ).base(6);
  b.rect(0, 29, w, 1, T.BEDROCK)
    .begin(4, 26)
    .end(w - 5, 26);
  b.mods.weather = 'rain';
  b.goal = 'escape';
  return b;
}
function pumps(b: Builder, xs: number[]) {
  b.goal = 'targets';
  b.need = xs.length;
  for (const x of xs) b.prop('target', x, 26);
}
function port() {
  const b = quay(128, 33);
  b.sign(8, 'Ride the red containers or take the quay', 26).crate(11, 'chain', 26);
  for (const x of [18, 56, 94]) {
    b.crane(x, 26, 13, 8, 6, 'stone')
      .plat(x + 5, 22, 5, x + 22, 19, 0.72, 'cargo')
      .foe('rigger', x + 13, 26)
      .cap(x + 20, 26)
      .barrels([x + 16], 26);
  }
  b.cp(49, 26).tower(82, 26, 9, 'watchman').foe('skimmer', 111, 19);
  return b;
}
function cargo() {
  const b = quay(134, 34);
  b.sign(9, 'Yellow magnets reverse the pipe racks', 26).crate(14, 'well', 26);
  for (const x of [22, 64, 100])
    b.pipes(x, 26)
      .prop('magnet', x + 12, 26)
      .foe('scrapper', x + 7, 26)
      .rect(x + 4, 26, 12, 1, T.CONVR)
      .tank(x + 18, 26);
  b.cp(54, 26).cap(58, 26).foe('welder', 82, 26);
  pumps(b, [48, 89, 123]);
  return b;
}
function pressure() {
  const b = quay(143, 35);
  b.sign(9, 'Break each main to lower the tide', 26).crate(11, 'bazooka', 26);
  for (const x of [23, 67, 106])
    b.scaffold(x, 26, 2, ['watchman'])
      .cap(x + 14, 26)
      .foe('diver', x + 10, 26);
  b.cp(56, 26).cp(98, 26).tanks([42, 77], 26);
  pumps(b, [32, 83, 127]);
  b.chaser = { k: 'water', d: 'up', at: 40, v: 0.19 };
  return b;
}
function harbor() {
  const b = quay(78, 36);
  b.crane(18, 26, 15, 10, 7, 'stone')
    .crane(62, 26, 15, -10, 7, 'tnt')
    .crate(9, 'bazooka', 26)
    .crate(66, 'chain', 26)
    .cp(23, 26)
    .crate(28, 'shield', 26)
    .boss('harbor', 43, 26);
  b.goal = 'boss';
  return b;
}
function night() {
  const b = quay(138, 37);
  b.mods.dark = true;
  b.sign(8, 'Break relays to cut power to the gates', 26).crate(13, 'laser', 26);
  for (const x of [19, 58, 99])
    b.tower(x, 26, 8, 'watchman')
      .foe('surveyor', x + 8, 26)
      .prop('laser', x + 26, 26, { n: 145, h: 60 })
      .barrels([x + 12], 26);
  b.cp(52, 26).cap(50, 26).cp(96, 26).cap(94, 26);
  pumps(b, [32, 72, 113]);
  return b;
}
function deep() {
  const b = quay(117, 38);
  b.rect(0, 0, 117, 19, T.ROCK)
    .back(0, 19, 117, 7, 6)
    .rect(0, 16, 117, 1, T.BEDROCK)
    .prop('mechsuit', 9, 26)
    .sign(6, 'Up to board. Hold melee to drill', 26);
  for (const x of [18, 47, 78])
    b.rect(x, 19, 3, 7, T.DIRT)
      .rect(x, 23, 3, 1, T.TNT)
      .foe('miner', x + 12, 26)
      .cap(x + 18, 26)
      .load(x + 8, 19);
  b.cp(42, 26).cp(70, 26).spire(102, 26);
  b.goal = 'plant';
  return b;
}
function escape() {
  const b = quay(159, 39);
  b.sign(8, 'The stern is sinking. Run!', 26).crate(10, 'jetpack', 26);
  for (const x of [20, 65, 110])
    b.rect(x, 26, 13, 1, T.CONVR)
      .pipes(x + 5, 26)
      .foe('skimmer', x + 14, 19)
      .foe('diver', x + 24, 26)
      .cap(x + 28, 26)
      .cp(x + 34, 26);
  b.chaser = { k: 'wake', d: 'right', at: -4, v: 1.16 };
  return b;
}
function fortress() {
  const b = quay(91, 40);
  b.crate(9, 'chain', 26)
    .cp(19, 26)
    .crate(31, 'shield', 26)
    .tanks([25, 70], 26)
    .plat(24, 20, 5, 38, 22, 0.68, 'cargo')
    .plat(63, 20, 5, 50, 22, 0.68, 'cargo')
    .crate(76, 'bazooka', 26)
    .boss('dread', 47, 24);
  b.goal = 'boss';
  b.after = { k: 'water', d: 'up', at: 37, v: 0.22 };
  return b;
}
export const DOCKLANDS = [port, cargo, pressure, harbor, night, deep, escape, fortress];
