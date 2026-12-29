import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, applyCmd } from '../src/sim/step.ts';
import { DEFAULT_BINDS, prompts } from '../src/client/input.ts';
import { splitSlots } from '../src/client/camera.ts';
test('local views split on both axes and reunite, ignoring bots and remote players',()=>{
  const s=newGame(3), seats=[0,1,2,3];
  for(const slot of seats) applyCmd(s,{c:'join',slot});
  s.players[2].x+=950;assert.deepEqual(splitSlots(s,seats),seats);
  assert.deepEqual(splitSlots(s,[0,1]),[]);
  s.players[2].bot=true;assert.deepEqual(splitSlots(s,seats),[]);
  s.players[1].y+=525;assert.deepEqual(splitSlots(s,seats),[0,1,3]);
  s.players[1].out=true;assert.deepEqual(splitSlots(s,seats),[]);
});
test('prompts follow the current device and assigned controls',()=>{
  assert.equal(prompts('solo',{...DEFAULT_BINDS,jump:['KeyB']}).jump,'B');
  assert.equal(prompts('right',DEFAULT_BINDS).jump,'Enter');
  assert.equal(prompts('left',DEFAULT_BINDS).fire,'F');
  assert.equal(prompts('pad',DEFAULT_BINDS).spec,'Y / RB');
  assert.equal(prompts('touch',DEFAULT_BINDS).melee,'DIG');
});
