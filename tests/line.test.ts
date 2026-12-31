import {test} from 'node:test';
import assert from 'node:assert/strict';
import {arena,set} from './arena.ts';
import {B,packState,unpackState,hashState} from '../src/sim/state.ts';
import {T} from '../src/sim/tiles.ts';
import {step,loadMission,applyCmd,startJob} from '../src/sim/step.ts';
import {stepPlayer} from '../src/sim/players.ts';
import {packInput,readInput} from '../src/net/protocol.ts';

test('bridge chords never request help and short taps still do',()=>{
 const s=arena(),p=s.players[0]; p.tool=2;
 for(const k of [264,328,0])step(s,[k]);
 assert.equal(p.pingT,0);assert.ok(p.toolT);
 step(s,[264]); step(s,[0]); assert.equal(p.call,'HELP');assert.ok(p.pingT)
});
test('high anchor never spends a reserve across ranks and reserve is independent',()=>{
 for(let rank=1;rank<=5;rank++){
 const s=arena(),p=s.players[0];p.spec=3;set(s,9,22,T.BRICK);
 stepPlayer(s,p,(rank<<10)|B.U|B.TAUNT|B.SPEC);assert.equal(p.anchor,889);assert.equal(p.spec,3);
 p.toolT=0;stepPlayer(s,p,(rank<<10)|B.RESERVE);assert.equal(p.spec,rank>=3?2:3)
 }
 assert.equal(readInput(packInput(0,1,0,[65535]))?.bits[0],65535)
});
test('port machines emit their own result instead of a planting event',()=>{
 for(const [id,name] of [[34,'SORTER'],[35,'MAIN'],[37,'RELAY']] as const){
 const s=arena();loadMission(s,id);s.props.find(o=>o.k==='target')!.hp=0;step(s,[0]);assert.ok(s.ev.some(e=>e.e==='get'&&String(e.s).includes(name))); assert.ok(!s.ev.some(e=>e.e==='planted'))
 }
});
