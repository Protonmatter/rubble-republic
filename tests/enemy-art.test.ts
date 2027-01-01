import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadAssets } from '../src/client/assets.ts';
import { Fx } from '../src/client/fx.ts';
import * as theme from '../src/client/theme.ts';
import { ENEMIES } from '../src/content/enemies.ts';
import { newGame } from '../src/sim/step.ts';

const atlas = readFileSync(new URL('../assets/atlas.json', import.meta.url));
const regions: Record<string, number[]> = JSON.parse(atlas.toString());
const foes = Object.keys(ENEMIES).filter(id => !ENEMIES[id].boss);

test('every enemy is placed by the size of the sprite it is drawn with', () => {
  for (const id of foes) {
    const [, , w, h] = regions[theme.enemyFrame(id, 0)];
    assert.deepEqual([w, h], theme.humanShaped(id) ? [32, 32] : [48, 40], id);
  }
});

test('railway enemies leave the same bodies as the crew whose art they wear', async t => {
  // Only the atlas index matters here. Nothing is drawn.
  class Picture { onload = () => {}; set src(_: string) { queueMicrotask(() => this.onload()); } }
  const stubs: Record<string, unknown> = {
    window: { RR_ASSETS: { 'atlas.json': 'data:application/json;base64,' + atlas.toString('base64') } },
    Image: Picture,
    createImageBitmap: async (art: unknown) => art,
  };
  for (const [name, value] of Object.entries(stubs)) {
    const old = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
    t.after(() => old ? Object.defineProperty(globalThis, name, old) : Reflect.deleteProperty(globalThis, name));
  }
  await loadAssets(() => {});
  const s = newGame(1);
  const bodies = (k: string, ty: string) => {
    const fx = new Fx();
    fx.event({ e: 'gib', k, ty, d: 1, x: 80, y: 80 }, s, 80, 80, 'city');
    return fx.bodies.map(b => b.n);
  };
  for (const [id, sprite] of [['fare', 'shield'], ['pointsman', 'watchman'], ['patcher', 'welder']]) {
    for (const ty of ['bullet', 'blast']) {
      assert.ok(bodies(sprite, ty).length, sprite);
      assert.deepEqual(bodies(id, ty), bodies(sprite, ty), `${id} ${ty}`);
    }
  }
});
