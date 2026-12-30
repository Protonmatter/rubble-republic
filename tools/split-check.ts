import assert from 'node:assert/strict';
import type { Page } from 'playwright-core';

/** Draws the same frame over two different backgrounds. Solid ground must look the same in both, or the background shows through. */
export async function checkSeams(p: Page) {
  const bleed = await p.evaluate(async () => {
    const { R, sess } = (window as any).__rr, s = structuredClone(sess.rb.s), c: CanvasRenderingContext2D = R.c, random = Math.random, back = R.back, weather = R.weather;
    const slots = R.views as number[], counts: number[] = [];
    if (slots.length < 3) throw Error('needs a half-scale split');
    // A plain field of ground across several map chunks, with everyone deep inside it.
    s.t.fill(5); s.ents = []; s.props = []; s.fires = []; s.shots = []; s.picks = []; s.groups = []; s.plats = [];
    const frame = (colour: string) => {
      R.back = () => { c.fillStyle = colour; c.fillRect(0, 0, 640, 360); };
      R.draw(s, sess.slots, 1);
      return c.getImageData(2, 2, 316, 174).data;
    };
    Math.random = () => 0.5;
    R.weather = () => {}; // Drifting specks move between draws.
    try {
      for (let step = 0; step < 6; step++) {
        slots.forEach((slot, i) => Object.assign(s.players[slot], { x: 700 + i * 90 + step, y: 260 + (step >> 1), vx: 0, vy: 0, face: 1 }));
        for (let i = 0; i < 8; i++) frame('#000000');
        const at = R.frame, a = frame('#ff00ff');
        R.frame = at; // Same animation frame, so only the background differs.
        const b = frame('#00ff00');
        let n = 0;
        for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i + 1] - b[i + 1]) > 24) n++;
        counts.push(n);
      }
    } finally { Math.random = random; R.back = back; R.weather = weather; }
    return counts;
  });
  assert.deepEqual(bleed, bleed.map(() => 0), 'background pixels showing through solid ground');
}
