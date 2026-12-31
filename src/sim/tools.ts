import {materialShot} from '../sim/specialists.ts';
import { B, emit, type Player, type State } from './state.ts';
import { TS } from './math.ts';
import { T, MATS } from './tiles.ts';
import { damageTile, solidPx } from './world.ts';
import { hitProp, shoot } from './combat.ts';
import { HERO } from '../content/heroes.ts';
import { WEAPONS, SHOTS } from '../content/weapons.ts';
import { ENEMIES } from '../content/enemies.ts';

export const TOOLS = ['WINCH', 'REMOTE', 'CONCRETE', 'MAGNET'];
export const tier = (n = 0) => 1 + Number(n >= 1) + Number(n >= 3) + Number(n >= 6) + Number(n >= 10);
export const reserve = (id: string) =>
  ['hook', 'mags', 'doc', 'pip'].includes(id)
    ? 'rockets'
    : ['ton', 'sparks', 'vega', 'bruno'].includes(id)
      ? 'bubble'
      : ['jill', 'whisper', 'pigeon', 'connie'].includes(id)
        ? 'emp'
        : 'quake';

export function magnet(s: State, p: Player, repel = false): void {
  let scrap = 0;
  for (const o of s.props)
    if (
      o.hp > 0 &&
      Math.abs(o.x - p.x) < 152 &&
      Math.abs(o.y - p.y) < 64 &&
      ['roller', 'tank', 'gas'].includes(o.k)
    ) {
      const f = (o.x > p.x ? -1 : 1) * (repel ? -1 : 1);
      if (!o.on) hitProp(s, o, 100, p.slot, f);
      o.vx = 4 * f;
      scrap++;
    }
  for (const e of s.ents)
    if (e.hp > 0 && !e.held && !ENEMIES[e.k].boss && Math.abs(e.x - p.x) < 112 && Math.abs(e.y - p.y) < 48) {
      e.vx = (e.x > p.x ? -3 : 3) * (repel ? -1 : 1);
      e.stun = Math.max(e.stun, 20);
      scrap++;
    }
  for (let i = 0; i <= Math.min(4, scrap); i++) shoot(s, 'rivet', p.x, p.y - 9, p.face * 8, -i * 0.55, p.slot, 2);
  if (scrap && HERO[p.hero].pas === 'salvage') p.armor = true;
  emit(s, 'clang', p.x, p.y);
}

export function concrete(s: State, p: Player, bridge: boolean): void {
  const row = Math.floor((p.y - 1) / TS);
  for (let i = 0; i < (bridge ? 5 : 3); i++) {
    const x = Math.floor(p.x / TS) + p.face * (bridge ? 1 + i : 3),
      y = row + (bridge ? 1 : -i);
    if (x < 0 || x >= s.W || y < 0 || y >= s.H) break;
    const at = y * s.W + x,
      k = bridge ? T.PLANK : i === 2 ? T.GRATE : T.CONCRETE;
    if (
      s.t[at] ||
      s.players.some(
        (q) => q.on && q.alive && Math.abs(q.x - TS * x - 8) < 15 && Math.abs(q.y - 10 - TS * y - 8) < 18,
      ) ||
      s.props.some((o) => Math.abs(o.x - TS * x - 8) < 18 && Math.abs(o.y - 8 - TS * y - 8) < 20)
    )
      continue;
    s.t[at] = k;
    s.hp[at] = HERO[p.hero].pas === 'mason' ? MATS[k].hp * 2 : MATS[k].hp;
    emit(s, 'brk', x * TS + 8, y * TS + 8, { m: k });
  }
  emit(s, 'clang', p.x, p.y);
}

export function equip(s: State, p: Player, inp: number): void {
  const down = !!(inp & B.D);
  switch (p.tool) {
    case 0: {
      const brace=s.props.find(o=>o.k==='brace'&&o.by===p.slot&&o.hp>0);
      if(down&&brace){brace.t=1;emit(s,'creak',brace.x,brace.y,{n:10});break}
      if(p.anchor>=0&&down){
        const n=p.anchor;p.anchor=-1;
        s.props.push({id:s.nid++,k:'brace',n,t:360,by:p.slot,x:(n%s.W)*16+8,y:Math.floor(n/s.W)*16+8,h:16,w:16,hp:1,vx:0,vy:0,ground:true,plat:0,s:'',on:true});
        emit(s,'clang',p.x,p.y);break
      }
      const weight=s.props.find(o=>o.k==='counterweight'&&!o.on&&(o.x-p.x)*p.face>=0&&Math.abs(o.x-p.x)<160&&Math.abs(o.y-p.y)<60)
      if(weight&&p.anchor<0&&!down&&!(inp&B.U)){weight.on=true;p.falls=(p.falls??0)+1;break}
      if (p.anchor >= 0) {
        const i = p.anchor;
        p.anchor = -1;
        if (s.t[i]) damageTile(s, i % s.W, Math.floor(i / s.W), 40, 'crush', p.slot);
        break;
      }
      for (let j = 1; j <= 10; j++) {
        const x = Math.floor(p.x / TS) + j * p.face,
          y = Math.floor((p.y - 8) / TS) + (down ? 1 : inp & B.U ? -Math.ceil(j / 2) : 0);
        if (x < 0 || x >= s.W || y < 0 || y >= s.H) break;
        const i = y * s.W + x,
          m = MATS[s.t[i]];
        if (!m.solid) continue;
        if (m.hp < 255) p.anchor = i;
        break;
      }
      emit(s, p.anchor < 0 ? 'nope' : 'clang', p.x, p.y);
      break;
    }
    case 1:
      if (p.chargeX < 0) {
        p.chargeX = Math.max(0, p.x + p.face * 12);
        p.chargeY = p.y - 5;
        emit(s, 'clang', p.x, p.y);
      } else {
        s.blasts.push({ x: p.chargeX, y: p.chargeY, r: 54, d: 16, own: p.slot, t: 1 });
        p.chargeX = -1;
      }
      break;
    case 2:
      concrete(s, p, down);
      break;
    case 3:
      magnet(s, p, down);
      break;
  }
}

const actions = B.FIRE | B.JUMP | B.SPEC | B.MELEE;
export function work(s: State, p: Player, inp: number, press: number, alternate: () => void): number {
  if (p.toolT > 0) p.toolT--;
  if (p.pingT > 0) p.pingT--;
  if (p.anchor >= 0 && !s.t[p.anchor]) p.anchor = -1;
  if (s.job?.mode==='weekly'||p.mech||p.hold){p.tap=p.order=0;return 0}
  const rank=Math.min(5,(inp>>>10)&7);
  if(p.markId&&p.pingT){
    const mark=s.props.find(o=>o.id===p.markId&&o.hp>0)??s.ents.find(e=>e.id===p.markId&&e.hp>0);
    if(!mark)p.pingT=0;
    else {p.pingX=mark.x;p.pingY=mark.y}
  }
  if(press&B.TAUNT)p.tap=1;
  if(inp&actions){p.tap=0;if(inp&B.TAUNT)p.taunt=0}
  if(p.tap&&inp&B.TAUNT)p.tap=p.tap>=16?0:p.tap+1;
  const tap=p.tap&&!(inp&B.TAUNT);
  if(p.tap&&inp&B.TAUNT)p.callAim=inp&(B.U|B.D);
  if(tap)p.tap=0;
  if(inp&B.ORDER){p.order=(p.order||0)+1;p.callAim=inp&15}
  const order=!(inp&B.ORDER)&&p.order;
  if((tap||order)&&p.pingT<=110){
    const aim=p.callAim??0;
    const foe = s.ents.find(
      (e) => e.hp > 0 && (e.x - p.x) * p.face > 0 && Math.abs(e.x - p.x) < 180 && Math.abs(e.y - p.y) < 60,
    );
    const target=s.props.find(o=>['cap','target','roller','load','ship','coupler','span','clamp','lever'].includes(o.k)&&o.hp>0&&Math.abs(o.x-p.x)<130);
    const q=aim&B.D?undefined:order&&order>10?target??foe:foe??target;
    p.markId=q?.id??0;
    p.pingX = q?.x ?? p.x;
    p.pingY = q?.y ?? p.y;
    p.pingT = 130;
    p.call = order&&order>10 ? (aim&B.D?'HELP':aim&B.U?'PULL NOW':aim&B.L?'WAIT':aim&B.R?'CUT HERE':'OK') : aim & B.D ? 'HELP' : aim & B.U ? 'GO' : foe ? 'DANGER' : (q?.k.toUpperCase() ?? 'HERE');
  }
  if(order)p.order=0;
  if(press&B.RESERVE && rank>=3 && !p.toolT){alternate();p.toolT=rank>=4?14:22;return actions}
  if(!(inp&B.TAUNT))return 0;
  if (press & B.MELEE) p.tool = (p.tool + 1) % TOOLS.length;
  if (press & B.SPEC && !p.toolT) {
    equip(s, p, inp);
    p.toolT = rank >= 4 ? 14 : 22;
  }
  if (inp & B.FIRE && !p.cool) {
    const id = p.gun || HERO[p.hero].weapon,
      w = WEAPONS[id],
      v = SHOTS[w.shot].spd;
    const aim = (inp & B.U ? -1 : inp & B.D ? 1 : 0) * v * 0.65;
    const focus = (w.count ?? 1) > 1 || w.rate >= 16;
    if(!materialShot(s,p,id,true))for (const d of focus ? [0] : [-0.16, 0, 0.16])
      shoot(s, w.shot, p.x, p.y - 8, v * p.face, aim + d * v, p.slot, focus ? 2 : 1);
    p.cool = Math.max(18, w.rate * 2) - (rank >= 2 ? 3 : 0);
    p.shotT = 6;
    if (p.gun && --p.ammo <= 0) p.gun = '';
    emit(s, 'shot', p.x, p.y - 8, { k: w.sfx, weapon: id, d: p.face, slot: p.slot });
  }
  if (press & B.JUMP && !p.toolT) {
    const mate = s.players.find(
      (q) => q !== p && q.on && !q.out && Math.abs(q.x - p.x) < 36 && Math.abs(q.y - p.y) < 30,
    );
    const trainee=s.props.find(o=>o.k==='trainee'&&Math.abs(o.x-p.x)<40&&!o.on);
    if(!mate&&trainee&&p.lives>0){trainee.on=true;p.lives--;s.revives++;emit(s,'get',p.x,p.y-36,{s:'BACK IN THE FIGHT'})}
    else if (mate && !mate.alive && !mate.lives && p.lives > 0) {
      p.lives--;
      mate.lives++;
      mate.deadT = 0;
    } else if (mate?.alive) {
      mate.ground = false;
      mate.vy = -8;
      mate.inv = Math.max(mate.inv, 28);
      p.shield = true;
      p.shieldT = Math.max(p.shieldT, 60);
    } else if (p.ground) {
      p.dashT = 10;
      p.vx = p.face * 5;
      p.inv = Math.max(p.inv, 9);
    } else if (solidPx(s, p.x + p.face * 10, p.y - 4) && !solidPx(s, p.x + p.face * 10, p.y - 23)) {
      p.vy = -5;
      p.vx = p.face * 2;
    } else if (inp & B.D) {
      p.quake = true;
      p.vy = 8;
    }
    p.toolT = rank === 5 ? 18 : 32;
  }
  return actions;
}
