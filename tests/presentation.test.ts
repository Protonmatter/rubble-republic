import test from 'node:test';
import assert from 'node:assert/strict';
import { readProfile } from '../src/client/profile.ts';
import { budget, headline, intensity } from '../src/client/presentation.ts';
import { newGame, loadMission } from '../src/sim/step.ts';

test('old low setting migrates and independent effects can stay disabled', () => {
  const a = readProfile({ v: 1, opt: { low: true } });
  assert.equal(a.opt.detail, 0);
  assert.equal(budget(a.opt, 4).lights, 0);
  const b = readProfile({ v: 1, opt: { detail: 3, flash: false, particles: 0 } });
  assert.equal(b.opt.flash, false);
  assert.equal(budget(b.opt, 1).particles, 0);
  assert.ok(budget(b.opt, 4).lights < budget(b.opt, 1).lights);
  assert.equal(readProfile({ v: 1, opt: { detail: 47 } }).opt.detail, 1);
});
test('music follows danger and confirmed headlines reflect the run', () => {
  const s = newGame(1);
  loadMission(s, 2);
  assert.equal(intensity(s), 0);
  s.bossOn = true;
  assert.equal(intensity(s), 2);
  s.goalDone = true;
  assert.equal(intensity(s), 3);
  assert.notEqual(headline({ saved: 0, largest: 1, deaths: 12 }), headline({ saved: 4, largest: 1, deaths: 0 }));
});

import { sceneMotion, siteTitle } from '../src/client/presentation.ts';
test('cinematics respect disabled flashes, reduced motion and hub copy', () => {
  assert.equal(sceneMotion('flash', 2, false, 1).flash, 0);
  assert.equal(sceneMotion('boom', 2, false, 0).shake, 0);
  assert.ok(sceneMotion('shake', 2, true, 0.5).shake > 0);
  assert.equal(siteTitle(0).includes('undefined'), false);
  assert.ok(siteTitle(40).endsWith('40/40'));
});

import { effects } from '../src/client/foley.ts';
test('dock weapons have individual sounds and spoken dialogue is opt-in', () => {
  const voices = ['grout', 'coil', 'bow', 'spray'].map((weapon) => effects({ e: 'shot', x: 0, y: 0, weapon }));
  assert.ok(voices.every(Boolean));
  assert.equal(new Set(voices).size, 4);
  assert.equal(readProfile({ v: 1 }).opt.speech, false);
});
