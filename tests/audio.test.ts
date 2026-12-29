import test from 'node:test';
import assert from 'node:assert/strict';
import { WEAPONS } from '../src/content/weapons.ts';
import { T } from '../src/sim/tiles.ts';
import { B, type Ev } from '../src/sim/state.ts';
import { step } from '../src/sim/step.ts';
import { arena, set } from './arena.ts';
import { readProfile } from '../src/client/profile.ts';
import { clips } from '../src/client/clips.ts';
import { selectCues, material, type Ear } from '../src/client/soundscape.ts';
import { effects, beds } from '../src/client/foley.ts';

const ears: Ear[] = [{ x: 0, y: 0, pan: 0 }];
const event = (e: string, x = 0, detail = {}): Ev => ({ e, x, y: 0, ...detail });

test('both split views hear their own shots even when their cameras are a map apart', () => {
  const stereo = [{ x: 2000, y: 0, pan: -0.4 }, { x: 0, y: 0, pan: 0.4 }];
  const sounds = selectCues([event('shot', 2000, { slot: 0, k: 'rifle' }), event('shot', 0, { slot: 1, k: 'rifle' })], stereo);
  assert.equal(sounds.length, 2);
  assert.ok(sounds.find(q => q.ev.slot === 0)!.pan < 0);
  assert.ok(sounds.find(q => q.ev.slot === 1)!.pan > 0);
  assert.ok(sounds.every(q => q.gain > 0.6));
});

test('a collapse keeps the nearest break per material and makes room for warnings', () => {
  const rubble = Array.from({ length: 900 }, (_, i) => event('brk', 900 - i, { m: T.WOOD }));
  const cues = selectCues([...rubble, event('brk', -20, { m: T.GLASS }), event('horn', -4000)], ears);
  assert.equal(cues.length, 3);
  assert.equal(cues[0].ev.e, 'horn');
  assert.equal(cues[0].pan, 0);
  assert.equal(cues.find(q => q.ev.m === T.WOOD)!.ev.x, 1);
  assert.equal(new Set([T.WOOD, T.GLASS, T.ICE, T.STEEL, T.CONCRETE, T.SAND, T.FLESH].map(material)).size, 7);
});

test('distant rubble drops out while hero explosives and a boss warning remain audible', () => {
  const sounds = selectCues([event('brk', -900), event('boom', -900, { own: 2 }), event('btell', 900), event('boom', 900, { own: 8 })], ears);
  assert.equal(sounds.length, 2);
  assert.ok(sounds.every(s => s.gain >= 0.35));
  assert.ok(sounds.find(s => s.ev.e === 'boom')!.pan < 0);
});

test('an overload of simultaneous effects preserves urgent events and bounds playback', () => {
  const dense = 'step swing jet dig chip land shot panic tell fall clang hit thud gib grab creak snap'.split(' ').map(e => event(e));
  const cues = selectCues([...dense, event('pdie'), event('horn'), event('goal')], ears);
  assert.ok(cues.length <= 12);
  for (const key of ['pdie', 'horn', 'goal']) assert.ok(cues.some(q => q.ev.e === key));
});

test('every weapon has a sample layer and heavy blasts use a different recording', () => {
  for (const [id, w] of Object.entries(WEAPONS)) {
    assert.ok(effects(event('shot', 0, { k: w.sfx, weapon: id }))?.layers.length, id);
  }
  const hit = (r: number) => effects(event('boom', 0, { r }))!.layers[0][0];
  assert.notEqual(hit(12), hit(52));
});

test('all biomes have ambience and the atlas has space between cuts', () => {
  for (const biome of ['jungle', 'city', 'desert', 'ice', 'hq', 'hub', 'bio']) assert.ok(beds[biome]?.length);
  let end = 0;
  for (const [offset, duration] of Object.values(clips)) {
    assert.ok(offset > end && duration > 0);
    end = offset + duration;
  }
});

test('legacy sound settings migrate without unmuting a quiet game', () => {
  assert.equal(readProfile({ v: 1, opt: { sfx: 0 } }).opt.ambience, 0);
  assert.ok(readProfile(null).opt.ambience > 0);
  assert.equal(readProfile({ v: 1, opt: { ambience: 1.5 } }).opt.ambience, 1);
  assert.equal(readProfile({ v: 1, opt: { sfx: 0, ambience: 0.25 } }).opt.ambience, 0.25);
});

test('only moving, grounded players emit footfalls and landing carries the floor material', () => {
  const s = arena();
  for (let i = 0; i < 40; i++) set(s, i, 25, T.STEEL);
  const run = (n: number, key: number) => {
    const events: Ev[] = [];
    for (let i = 0; i < n; i++) { step(s, [key]); events.push(...s.ev); }
    return events;
  };
  assert.ok(!run(24, 0).some(e => e.e === 'foot'));
  const steps = run(48, B.R).filter(e => e.e === 'foot');
  assert.ok(steps.length >= 2 && steps.length <= 6);
  assert.ok(steps.every(e => e.m === T.STEEL && e.slot === 0));
  assert.ok(!run(15, B.R | B.JUMP).some(e => e.e === 'foot'));
  assert.ok(run(55, 0).some(e => e.e === 'thud' && e.m === T.STEEL));
});

test('four weapons and falling steel cannot mask two distinct boss tells',()=>{
 const events=[event('btell',80,{act:'charge'}),event('btell',-80,{act:'laser'}),event('horn'),event('rescue'),event('cp'),event('ship'),
  ...Array.from({length:4},(_,slot)=>event('shot',0,{slot})),event('crash'),event('boom'),event('land'),event('chip')];
 const cues=selectCues(events,ears);
 assert.deepEqual(cues.filter(c=>c.ev.e==='btell').map(c=>c.ev.act),['charge','laser']);
 assert.equal(cues.filter(c=>c.priority===3).length,6);
 assert.ok(cues.length<=12);
});
