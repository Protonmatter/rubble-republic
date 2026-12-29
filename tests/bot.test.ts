import test from 'node:test';
import assert from 'node:assert/strict';
import { optionalRescue, newBot } from '../src/bot/bot.ts';
import { applyCmd, loadMission,newGame } from '../src/sim/step.ts';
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
