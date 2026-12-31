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

import {settle,damageTile} from '../src/sim/world.ts';
import {equip} from '../src/sim/tools.ts';
import {drill} from '../src/content/drills.ts';
test('a brace holds the anchored section until released and credits its cutter',()=>{
 const s=arena(),p=s.players[0];for(let y=19;y<25;y++)set(s,10,y,T.WOOD);
 p.anchor=21*s.W+10;equip(s,p,B.D);
 assert.equal(s.t[21*s.W+10],T.WOOD);
 damageTile(s,10,24,100,'crush',0);settle(s);assert.equal(s.groups.length,0);
 equip(s,p,B.D);step(s,[0]);assert.ok(s.groups.length);assert.equal(s.groups[0].owner,0)
});
test('training is resettable, and a broken span leaves a route home',()=>{
 const s=arena();startJob(s,drill(0));assert.equal(s.job?.key,'practice-tools');
 damageTile(s,20,23,99,'crush',0); step(s,[0]);assert.equal(s.route,1);
 applyCmd(s,{c:'retry'});assert.equal(s.route,0);assert.equal(s.wipes,0)
});

import {HEROES} from '../src/content/heroes.ts';
import {setHero} from '../src/sim/players.ts';
import {bookFrom} from '../src/client/progress.ts';
test('every hero has a rank III variation with a single cost and deterministic snapshots',()=>{
 for(const h of HEROES){
  const s=arena(),p=s.players[0];setHero(p,h.id);p.spec=3;
  step(s,[B.SPEC|B.VARIANT|(3<<10)]);assert.equal(p.spec,2,h.id);assert.ok(s.ev.some(e=>e.e==='variant'),h.id);
  assert.equal(hashState(s),hashState(unpackState(packState(s))))
 }
});
test('Seam Saw respects material boundaries, spends ammo and restores the starter',()=>{
 const s=arena(),p=s.players[0];p.gun='seam';p.ammo=1;
 for(let x=8;x<14;x++)set(s,x,24,x===11?T.STEEL:T.BRICK);
 stepPlayer(s,p,B.FIRE);assert.equal(s.t[969],0);assert.equal(s.t[971],T.STEEL);assert.equal(s.t[972],T.BRICK);assert.equal(p.gun,'')
});
test('mastery choices migrate only when unlocked',()=>{
 const a=bookFrom({mastery:{mags:3,ton:1},variations:['mags','ton']} as any);assert.deepEqual(a.variations,['mags'])
});

import {MISSIONS,unlockedTo} from '../src/content/campaign.ts';
import {readProfile} from '../src/client/profile.ts';
import {remix} from '../src/content/break.ts';
test('the original finale returns home, opening the separate rail chapter',()=>{
 const all=Array.from({length:40},(_,i)=>i+1);
 const s=arena();s.cleared=all;loadMission(s,40);s.phase='won';s.pt=1499;step(s,[0]);
 assert.equal(s.cutThen,0);assert.equal(unlockedTo(all),41);
 assert.equal(MISSIONS.length,48);
 assert.deepEqual(readProfile({v:1,cleared:[...all,41,49]}).cleared,[...all,41]);
 for(let m=41;m<=48;m++)for(const plus of [true,false]){
  if(plus)startJob(s,remix(m,0,true));else {loadMission(s,0);loadMission(s,m)}
  assert.equal(s.mission,m);assert.ok(s.need||s.goal==='escape');
 }
});

import {parseInvite} from '../src/client/recent.ts';
import {starter} from '../src/content/break.ts';
test('parse copied invitations without accepting credentials or embedded paths',()=>{
 assert.deepEqual(parseInvite('Rubble Republic  192.168.0.3:7777  Room abcde'),{server:'192.168.0.3:7777',code:'ABCDE'});
 for(const bad of ['wss://a:b@foo','ws://test/a','ws://bad?key=1'])assert.equal(parseInvite('Rubble Republic  '+bad+'  Room ABCDE'),null);
});
test('dispatch supports practice blueprints and protects the original plus gate',()=>{
 const s=arena();loadMission(s,0);
 applyCmd(s,{c:'dispatch',m:1,diff:1,heroes:['mags'],op:'plus'});assert.equal(s.phase,'hub');
 applyCmd(s,{c:'dispatch',m:1,diff:1,heroes:['mags'],op:'studio',grid:starter()});
 assert.equal(s.job?.mode,'studio');assert.equal(s.job?.grid,starter());
});
test('a single vote cannot take a crew off the result page, withdrawing a voter clears the seat',()=>{
 const s=arena();applyCmd(s,{c:'join',slot:1});s.phase='won';s.pt=110;
 step(s,[B.JUMP,0]);assert.equal(s.phase,'won');
 step(s,[0,B.JUMP]);assert.notEqual(s.phase,'won')
});

