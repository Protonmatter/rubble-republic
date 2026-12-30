import test from 'node:test';
import assert from 'node:assert/strict';
import { botInput, optionalRescue, newBot } from '../src/bot/bot.ts';
import { applyCmd, loadMission, newGame, startJob, step } from '../src/sim/step.ts';
import { operation } from '../src/content/operations.ts';
test('unreachable optional rescue times out but is eligible on a new attempt',()=>{
 const s=newGame(26),mem=newBot(12);
 applyCmd(s,{c:'join',slot:0});loadMission(s,15);
 const p=s.players[0],cap=s.props.find(o=>o.k==='cap')!;
 p.x=cap.x+46;p.y=cap.y;p.lives=2;
 assert.equal(optionalRescue(s,p,mem),cap);
 s.tick+=150;p.x-=15;assert.equal(optionalRescue(s,p,mem),cap);
 s.tick+=181;assert.equal(optionalRescue(s,p,mem),undefined);
 s.tick+=599;assert.equal(optionalRescue(s,p,mem),undefined);
 s.wipes++;assert.equal(optionalRescue(s,p,mem),cap);
 s.goal='rescue';assert.equal(optionalRescue(s,p,mem),undefined);
});

test('Crane Strike AI rescues both required workers on Ironhard before heading for the tower', () => {
  const s = newGame(10, { diff: 2, lives: 0, lock: false }), mem = newBot(1);
  applyCmd(s, { c: 'join', slot: 0, bot: true });
  startJob(s, operation('dock', 0));
  for (let t = 0; t < 390; t++) step(s, [botInput(s, 0, mem)]);
  assert.equal(s.saved, 2);
  assert.equal(s.props.some(o => o.k === 'cap'), false);
  for (let t = 0; t < 900 && s.phase === 'play'; t++) step(s, [botInput(s, 0, mem)]);
  assert.equal(s.phase, 'won');
  assert.equal(s.contract, true, 'both workers must be safe before the tower falls');
});

test('a new life gets its own rescue timer even at the same checkpoint', () => {
  const s = newGame(26), mem = newBot(12);
  applyCmd(s, { c: 'join', slot: 0 });
  loadMission(s, 24);
  const p = s.players[0], cap = s.props.find(o => o.k === 'cap')!;
  Object.assign(p, { x: cap.x + 46, y: cap.y, lives: 2 });
  assert.equal(optionalRescue(s, p, mem), cap);
  s.tick += 180;
  assert.equal(optionalRescue(s, p, mem), undefined);
  p.deaths++;
  p.lives--;
  assert.equal(optionalRescue(s, p, mem), cap);
});
