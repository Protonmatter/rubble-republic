import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, applyCmd } from '../src/sim/step.ts';
import { DEFAULT_BINDS, prompts } from '../src/client/input.ts';
import { splitSlots } from '../src/client/camera.ts';
test('local views split on both axes and reunite, ignoring bots and remote players', () => {
  const s = newGame(3),
    seats = [0, 1, 2, 3];
  for (const slot of seats) applyCmd(s, { c: 'join', slot });
  s.players[2].x += 950;
  assert.deepEqual(splitSlots(s, seats), seats);
  assert.deepEqual(splitSlots(s, [0, 1]), []);
  s.players[2].bot = true;
  assert.deepEqual(splitSlots(s, seats), []);
  s.players[1].y += 525;
  assert.deepEqual(splitSlots(s, seats), [0, 1, 3]);
  s.players[1].out = true;
  assert.deepEqual(splitSlots(s, seats), []);
});
test('prompts follow the current device and assigned controls', () => {
  assert.equal(prompts('solo', { ...DEFAULT_BINDS, jump: ['KeyB'] }).jump, 'B');
  assert.equal(prompts('right', DEFAULT_BINDS).jump, 'Enter');
  assert.equal(prompts('left', DEFAULT_BINDS).fire, 'F');
  assert.equal(prompts('pad', DEFAULT_BINDS).spec, 'Y / RB');
  assert.equal(prompts('touch', DEFAULT_BINDS).melee, 'DIG');
});

import { readProfile } from '../src/client/profile.ts';
test('legacy and damaged fields keep valid earned missions and controls', () => {
  const s = readProfile({
    v: 1,
    cleared: [2, 4, 4, 0, -1, 88],
    rules: { diff: 2, lives: 1 },
    name: 7,
    hero: null,
    binds: { fire: ['KeyB'], left: null },
    opt: { shake: 'loud' },
    book: { runs: { 12: null } },
    server: {},
  });
  assert.deepEqual(s.cleared, [2, 4]);
  assert.equal(s.rules.lives, 0);
  assert.equal(s.name, '');
  assert.deepEqual(s.binds.fire, ['KeyB']);
  assert.deepEqual(s.binds.left, DEFAULT_BINDS.left);
  assert.equal(s.server, '');
  assert.equal(s.opt.shake, 1);
  assert.equal(s.grid.length, 98);
});

import { Fx } from '../src/client/fx.ts';
import { viewOrigins, nearestView } from '../src/client/camera.ts';
test('split debris and impulses use the closest local view only',()=>{
 const s=newGame(3);
 for(const slot of [0,1])applyCmd(s,{c:'join',slot});
 s.players[0].x=104;s.players[1].x=1750;
 const origins=viewOrigins(s,[0,1],927,192),fx=new Fx();
 for(const [slot,x] of [104,1750].entries()){
  const e={x,y:352,e:'brk',m:6},view=nearestView(e,origins);
  assert.equal(view.slot,slot);
  fx.localEvent(e,s,view,'city');
  assert.ok(fx.bits.some(b=>Math.abs(x-b.x)<18));
 }
 fx.clear();
 fx.localEvent({e:'brk',x:927,y:352,m:6},s,origins[0],'city');
 assert.equal(fx.bits.length,0);
 fx.localEvent({e:'boom',x:112,y:352,r:48,own:0},s,origins[0],'city');
 assert.ok(fx.motion(0).shake>0);
 assert.equal(fx.motion(1).shake,0);
 assert.equal(fx.shake,0);
});

import { snapOrigin } from '../src/client/camera.ts';
test('half-scale panels start on a whole pixel and full-scale views are left alone', () => {
  for (let v = -5; v <= 5; v++) {
    assert.equal(Math.abs(snapOrigin(v, 0.5) % 2), 0);
    assert.ok(v - snapOrigin(v, 0.5) >= 0 && v - snapOrigin(v, 0.5) <= 1);
    assert.equal(snapOrigin(v, 1), v);
  }
});
