import test from 'node:test';
import assert from 'node:assert/strict';
import { Thumbs, stickBits, type TouchLayout } from '../src/client/touch.ts';
import { B } from '../src/sim/state.ts';

// A phone held sideways: a 132 px stick at the lower left and two buttons at the lower right.
const layout: TouchLayout = {
  width: 844, size: 132, home: { x: 84, y: 300 },
  buttons: [{ bit: B.JUMP, x: 707, y: 334, r: 37 }, { bit: B.FIRE, x: 791, y: 290, r: 41 }],
};
const thumbs = () => new Thumbs(() => layout);

test('the stick points the same way from its centre as before', () => {
  for (const [x, y, bits] of [
    [0, 0, 0], [8, 0, 0], [40, 0, B.R], [-40, 0, B.L], [0, -40, B.U], [0, 40, B.D],
    [30, -30, B.R | B.U], [-30, 32, B.L | B.D],
  ]) assert.equal(stickBits(x, y, 132), bits, `${x},${y}`);
});

test('a thumb that lands on the stick steers at once and one that misses brings the stick to it', () => {
  const on = thumbs();
  on.start(1, 84 + 50, 300);
  assert.equal(on.bits, B.R);
  const off = thumbs();
  off.start(1, 300, 120);
  assert.equal(off.bits, 0);
  assert.deepEqual([off.stick?.x, off.stick?.y], [300, 120]);
  off.move(1, 330, 120);
  assert.equal(off.bits, B.R);
});

test('the stick trails a thumb that slides far, so turning back takes a short move', () => {
  const t = thumbs();
  t.start(1, 84, 300);
  t.move(1, 400, 300);
  assert.equal(t.bits, B.R);
  t.move(1, 320, 300);
  assert.equal(t.bits, B.L);
});

test('both thumbs work together and lift independently', () => {
  const t = thumbs();
  t.start(1, 250, 200);
  t.move(1, 290, 200);
  t.start(2, 791, 290);
  assert.equal(t.bits, B.R | B.FIRE);
  t.move(2, 707, 334);
  assert.equal(t.bits, B.R | B.JUMP);
  t.start(3, 200, 200);
  assert.equal(t.bits, B.R | B.JUMP, 'a second touch on the left never steals the stick');
  t.keep([2, 3]);
  assert.equal(t.bits, B.JUMP);
  assert.equal(t.stick, null);
  t.keep([]);
  assert.equal(t.bits, 0);
});

test('a touch just off a button presses the nearest one and a wide miss presses nothing', () => {
  const t = thumbs();
  t.start(1, 707, 334 - 37 - 15);
  assert.equal(t.bits, B.JUMP);
  t.keep([]);
  t.start(2, 791, 100);
  assert.equal(t.bits, 0);
});

test('a thumb drifting off a button keeps it until it is on another', () => {
  // DIG sits just above JUMP, as on screen.
  const t = new Thumbs(() => ({ ...layout, buttons: [...layout.buttons, { bit: B.MELEE, x: 707, y: 256, r: 33 }] }));
  t.start(1, 707, 334);
  t.move(1, 691, 286);
  assert.equal(t.bits, B.JUMP, 'nearer to DIG but not on it');
  t.move(1, 707, 270);
  assert.equal(t.bits, B.MELEE);
  t.move(1, 560, 120);
  assert.equal(t.bits, 0);
});

test('letting go of everything ignores thumbs that are still down', () => {
  const t = thumbs();
  t.start(1, 84, 300);
  t.start(2, 791, 290);
  t.release();
  t.move(1, 130, 300);
  t.move(2, 707, 334);
  assert.equal(t.bits, 0);
});
