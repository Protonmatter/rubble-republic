// Run against the built self-contained client. Staged positions isolate layout cost.
import { chromium } from 'playwright-core';
import { cpus } from 'node:os';
import assert from 'node:assert/strict';
import type { LocalSession } from '../src/net/session.ts';
import type { State } from '../src/sim/state.ts';
declare const __rr: {
  s: State;
  sess: LocalSession;
  R: { views: number[]; low: boolean; fx: { quality: number } };
  go(m: number): void;
  ui:{h:{save:{opt:{detail:number}}}};
  costs: number[];
};
const browser = await chromium.launch({
  executablePath: process.env.CHROME ?? '/usr/bin/google-chrome',
  args: ['--no-sandbox', '--mute-audio'],
});
const quantiles = (a: number[]) => {
  const sorted = a.slice().sort((x, y) => x - y);
  assert.ok(a.length >= 60);
  return [0.5, 0.95, 0.99].map((q) => Number(sorted[Math.ceil(a.length * q) - 1].toFixed(2)));
};
console.error(cpus()[0].model, browser.version());
try {
  const p = await browser.newPage({ viewport: { width: 960, height: 540 } });
  await p.route('https://benchmark.invalid/', (route) =>
    route.fulfill({ path: 'dist/rubble-republic.html', contentType: 'text/html' }),
  );
  await p.addInitScript(() =>
    localStorage.setItem(
      'rubble-republic.save',
      JSON.stringify({ v: 1, cleared: Array.from({ length: 40 }, (_, i) => i + 1) }),
    ),
  );
  await p.goto('https://benchmark.invalid/');
  await p.click('[data-a=continue]');
  for (const layout of [1, 2, 4]) {
    if (layout !== 1)
      await p.evaluate((count) => {
        while (__rr.sess.slots.length < count) __rr.sess.join('ton', 0);
      }, layout);
    for (const m of [2, 10, 19, 26, 32, 40])
      for (const low of [false, true]) {
        await p.evaluate(
          ({ m, low }) => {
            __rr.go(m);
            __rr.R.low = low;
            // Set the real preset. The renderer re-evaluates its budget every frame.
            __rr.ui.h.save.opt.detail=low?0:1;
          },
          { m, low },
        );
        await p.waitForFunction(() => {
          if (__rr.s.phase === 'cut') __rr.sess.update([512]);
          return __rr.s.phase === 'play';
        });
        const data = await p.evaluate(async (layout) => {
          const rr = __rr,
            session = rr.sess,
            original = session.update;
          const update: number[] = [],
            intervals: number[] = [];
          const y = rr.s.players[0].y;
          session.update = function () {
            for (const p of rr.s.players)
              if (p.on) {
                p.inv = 600;
                p.x = 100 + (p.slot * 940) / Math.max(1, layout - 1);
                p.y = y;
                p.vy = 0;
              }
            const start = performance.now();
            const events = original.call(
              session,
              session.slots.map(() => 32),
            );
            update.push(performance.now() - start);
            return events;
          };
          const frame = () => new Promise<number>((resolve) => requestAnimationFrame(resolve));
          try {
            for (let i = 0; i < 12; i++) await frame();
            let last = await frame();
            update.length = rr.costs.length = 0;
            for (let i = 0; i < 120; i++) {
              const now = await frame();
              intervals.push(now - last);
              last = now;
              if ((rr.R.views.length || 1) !== layout) throw Error('Unexpected layout');
            }
            return { update, intervals, costs: rr.costs.slice() };
          } finally {
            session.update = original;
          }
        }, layout);
        console.log(
          JSON.stringify({
            layout,
            m,
            low,
            update: quantiles(data.update),
            cpuFrame: quantiles(data.costs),
            interval: quantiles(data.intervals),
          }),
        );
      }
  }
} finally {
  await browser.close();
}
