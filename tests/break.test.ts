import test from 'node:test';
import assert from 'node:assert/strict';
import {B,cloneState,hashState} from '../src/sim/state.ts';
import {newGame,applyCmd,startJob,step} from '../src/sim/step.ts';
import {levelFor,operation} from '../src/content/operations.ts';
import {workshop,blueprint,starter,W,H,party,remix,MOD,PARTIES} from '../src/content/break.ts';
import {damageTile} from '../src/sim/world.ts';
import {T} from '../src/sim/tiles.ts';
import {bookFrom,achievements} from '../src/client/progress.ts';

test('workshop validates size, unique spawn, exit, actor caps and solid footing before load',()=>{
  const g=starter();assert.equal(g.length,W*H);
  assert.equal(blueprint(JSON.stringify({v:1,tiles:g})),g);
  for(const tiles of [g+'0',g.replace('S','0'),g.replace('X','S'),'F'.repeat(W*H),g.replace('0','?'),g.replace('S','G')])
    assert.throws(()=>blueprint(JSON.stringify({v:1,tiles})));
  assert.throws(()=>blueprint(JSON.stringify({v:2,tiles:g})));
  const b=levelFor(9,workshop(g));assert.equal(b.goal,'targets');assert.equal(b.need,1);
  assert.equal(operation('yard',0,'2'.repeat(98)).grid.length,98);
});
test('stacked modifiers and plus do not leak into campaign or weekly rules',()=>{
  const s=newGame(4);applyCmd(s,{c:'join',slot:0});const rules=s.rules;
  const weekly=operation('weekly',0);
  startJob(s,remix(1,MOD.one|MOD.lava|MOD.dark|MOD.low|MOD.wind,true));
  assert.equal(s.mods.dark,true);assert.equal(s.chK,'lava');assert.ok(s.mods.grav<1);
  const i=s.t.findIndex(k=>k===T.ROCK);assert.ok(i>=0);
  damageTile(s,i%s.W,Math.floor(i/s.W),1,'bullet',0);assert.equal(s.t[i],0);
  applyCmd(s,{c:'go',m:0});assert.deepEqual(s.rules,rules);assert.deepEqual(s.cleared,[]);
  assert.deepEqual(weekly,operation('weekly',0));assert.equal(s.job,null);
});
test('new game plus remixes enemies and can continue to the next site',()=>{
  const s=newGame(9);applyCmd(s,{c:'join',slot:0});startJob(s,remix(1,0,true));
  assert.ok(s.ents.some(e=>e.k==='surveyor'));
  s.phase='won';s.pt=105;s.players[0].prev=0;step(s,[B.JUMP]);
  assert.equal(s.mission,2);assert.equal(s.job?.key,'plus-2-0');assert.deepEqual(s.cleared,[]);
});
test('five party events are deterministic in two-seat play with independent keys',()=>{
  const keys=new Set<string>();
  for(const id of PARTIES){
    const s=newGame(7);for(const slot of [0,1])applyCmd(s,{c:'join',slot});
    startJob(s,party(id));keys.add(s.job!.key);const b=cloneState(s);
    for(const q of [s,b])for(let j=0;j<185;j++)step(q,[B.R|B.FIRE,B.JUMP]);
    assert.equal(hashState(s),hashState(b));
  }
  assert.equal(keys.size,5);
});
test('achievements derive from actual records',()=>{
  const book=bookFrom(null);
  assert.equal(achievements(book).filter(q=>q.earned).length,0);
  book.mastery.mags=10;assert.ok(achievements(book).some(q=>q.earned));
});
