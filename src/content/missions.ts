import {LINE} from './railway.ts';
import {wings} from '../content/sites.ts';
// Mission layouts. Units are tiles, y grows downward. Each function composes one hand-laid map.
import { Builder } from '../sim/builder.ts';
import { T } from '../sim/tiles.ts';
import { HEROES } from './heroes.ts';
import { DOCKLANDS } from './docklands.ts';
import { FINAL_CLIMB } from './campaign.ts';

const B = (w: number, h: number, seed: number, main: number = T.DIRT, sub: number = T.ROCK): Builder => { const b = new Builder(w, h, seed); b.main = main; b.sub = sub; return b; };

/* ---------- Hub ---------- */
function hub(): Builder {
  const b = B(221, 30, 1, T.CONCRETE, T.ROCK);
  b.land([[0, 22], [221, 22]], { depth: 3 });
  for (let x = 0; x < 221; x++) b.set(x, 22, T.BEDROCK);
  b.rect(0, 0, 2, 22, T.BEDROCK).rect(219, 0, 2, 22, T.BEDROCK);
  b.back(2, 9, 40, 13, 6);
  // Barracks: hero stands on two levels.
  HEROES.forEach((h, i) => { const up = Math.floor(i/6), x = 7 + (i % 6) * 5; b.prop('stand', x, 22-5*up, { s: h.id }); });
  b.plank(4, 17, 32).ladder(37, 17, 21).ladder(3, 17, 21);
  b.sign(20, '{up} pick a hero', 9); b.plank(4,12,32).ladder(3,12,16).ladder(37,12,16);
  b.begin(41);
  b.prop('perk', 45, 22).prop('hat', 49, 22);
  // Range.
  b.rect(68, 21, 1, 1, T.CRATE).rect(69, 20, 1, 2, T.CRATE).foe('dummy', 62, 22).foe('dummy', 65, 22);
  b.sign(56, 'Range: hold {melee} to lift and throw', 22);
  // Seven region wings, each a small set piece with its portals.
  const REG = wings;
  REG.forEach(([a, z], r) => {
    const x0 = 72 + r * 17+(r===7?4:0);
    b.back(x0, 10, 16, 12, 10 + Math.min(r,6));
    b.rect(x0 - 1, 9, 1, 3, T.BEDROCK);
    for (let m = a; m <= z; m++) { const i = m - a, top = i >= (r>=6?4:3); b.prop('portal', x0 + 2 + (i % (r>=6?4:3)) * 5, top ? 16 : 22, { n: m }); }
    b.plank(x0, 16, r>=6?19:14).ladder(x0 + (r>=6?19:14), 16, 21);
  });
  b.goal = 'none'; b.mods.weather = 'dust'; b.end(41);
  return b;
}

/* ---------- Region 1: jungle quarry ---------- */
function m1(): Builder {
  const b = B(168, 36, 101);
  b.land([[0, 22], [22, 22], [30, 20], [46, 20], [54, 24], [74, 24], [84, 18], [100, 18], [112, 25], [140, 25], [152, 21], [168, 21]], { rough: 0.04 });
  b.begin(5).sign(9, '{jump} jumps. Again in the air: backflip. Hold into a wall to climb.').sign(17, '{fire} fires. {melee} digs. Try the tunnel.');
  b.rect(24, 15, 4, 7, T.WOOD).clear(24, 20, 3, 2).foe('guard', 26, 15).sign(33, 'Stand near a captive to rescue them.');
  b.house(36, 20, 9, 1, { wall: T.WOOD, foe: ['guard'] }).foe('dummy',46).cage(50).sign(47, 'Hold {melee} to lift the dummy. Release to throw.');
  b.foes('guard', [60, 71]).cave(66, 28, 9, 3).cap(66, 31).crate(62, 'ammo', 31).tunnel(56, 25, 60, 29, 3);
  b.vein(T.ROCK, 6, 56, 27, 24, 6).clear(71, 24, 1, 1).plank(71, 24, 1).ladder(71, 25, 30).cp(78).sign(80, '{spec} special. Limited. Loud.');
  b.tower(90, 18, 6, 'guard').barrels([95, 97]).foe('guard', 98);
  b.house(114, 25, 12, 2, { wall: T.WOOD, foe: ['guard', 'guard'] }).foe('guard', 122, 25).crate(131, 'shield').cage(136);
  b.foes('guard', [142, 147]).sign(153, 'Stand by the spire to plant the charge').spire(158).end(163);
  // Shoot the rope, loose the pipes, light the tank.
  b.crane(64, 24, 9, 6, 5, '', T.WOOD).pipes(101).foes('temp', [106, 109, 112]).tank(128, 25);
  return b;
}
function m2(): Builder {
  const b = B(186, 40, 102);
  b.land([[0, 30], [20, 30], [28, 27], [60, 27], [66, 30], [90, 30], [98, 25], [130, 25], [138, 30], [160, 30], [168, 26], [186, 26]], { rough: 0.03 });
  b.begin(4).tower(16, 30, 9, 'guard').sign(11, 'Cut BOTH striped feet. Flatten the booth.').prop('booth',18,30,{h:18,w:14}).foe('guard', 23);
  b.billboard(33, 27, 12, 'lobber').tower(43, 27, 8, 'guard').bridge(39, 43, 18, 0).cage(52);
  b.cp(62).crate(57, 'flame').rect(66, 26, 14, 4, T.WOOD).foes('guard', [70, 77]).back(64, 24, 18, 6, 5);
  b.billboard(84, 30, 14, 'lobber', 6).cp(92);
  b.tower(102, 25, 15, 'lobber').tower(111, 25, 15, 'guard').billboard(120, 25, 15, 'lobber').bridge(108, 110, 9, 0).bridge(117, 119, 9, 0).cap(113, 25).barrels([106, 115, 124]);
  b.house(141, 30, 14, 3, { wall: T.WOOD, foe: ['guard', 'lobber', 'guard'] }).cage(158).cp(166);
  b.tower(171, 26, 10, 'guard').foe('lobber', 169).end(183); b.goal = 'targets'; b.need = 3;
  // The last three towers stand close enough to fall like dominoes. The pipes roll into the house.
  b.pipes(130).tank(139, 30);
  return b;
}
function m3(): Builder {
  const b = B(196, 44, 103);
  // The gorge has a floor, so a burnt bridge costs time instead of the mission.
  b.land([[0, 38], [196, 38]], { mat: T.ROCK }); for (const x of [36, 43, 80, 92, 124, 134, 166]) b.rect(x, 37, 2, 1, T.SPIKE); b.foe('hound', 86, 38).foe('hound', 130, 38);
  b.land([[0, 20], [26, 20]], { rough: 0.03 }).land([[52, 22], [74, 22]]).land([[100, 18], [118, 18]]).land([[142, 24], [160, 24]]).land([[176, 20], [196, 20]]);
  b.begin(4).foes('guard', [14, 20]).bridge(26, 52, 20, 3).sign(23, 'Cut the load. Down + {jump} drops through planks to a rescue.');
  for (const [x, y] of [[32, 27], [40, 30], [47, 27]]) b.rect(x, y, 4, 2, T.BEDROCK).rect(x, y - 1, 4, 1, T.DIRT);
  b.prop('cap', 42, 29, { s: 'detour' }).ladder(51, 21, 37);
  b.foe('bomber', 40, 22, -1).foes('bomber', [58, 66]).cage(70).cp(62);
  b.bridge(74, 100, 21, 4).foe('bomber', 88, 25).foe('guard', 82, 24).rect(85, 33, 6, 1, T.BEDROCK).cap(88, 33);
  b.tower(104, 18, 7, 'lobber').foe('bomber', 112).crate(115, '').cp(108);
  b.bridge(118, 142, 20, 2).bridge(118, 142, 13, 2).rect(117, 12, 1, 6, T.BEDROCK).rect(142, 12, 1, 12, T.BEDROCK).foe('guard', 130, 14).foe('bomber', 134, 21).foe('bomber', 126, 21);
  b.house(146, 24, 10, 2, { wall: T.WOOD, foe: ['bomber', 'lobber'] }).cap(151, 20);
  b.bridge(160, 176, 23, 1).foe('bomber', 170, 23).foes('guard', [180, 184]).barrels([182]).end(193); b.goal = 'rescue'; b.need = 3;
  b.mods.wind = 0.2;
  // Three riggers to bring home, and a crate of trouble over the last house.
  for (const c of b.props) if (c.k === 'cap' && c.s !== 'detour') c.s = 'vip';
  // The ladder starts under the planks, so the bridge has no hole, and ends on the captive's ledge.
  b.ladder(40, 24, 28).crane(24,20,8,10,4,'',T.WOOD);
  b.crane(158, 24, 13, -7, 10, 'tnt', T.WOOD).tank(110, 18);
  return b;
}
function m4(): Builder {
  const b = B(176, 52, 104);
  b.land([[0, 16], [30, 16], [40, 20], [80, 20], [92, 14], [120, 14], [130, 20], [176, 20]], { depth: 7, rough: 0.05 });
  const depot = (x: number, y: number) => b.prop('target', x, y).barrels([x - 3, x + 3, x + 5], y);
  b.begin(5).sign(9, 'Destroy 4 fuel depots').tunnel(20, 16, 34, 30, 3).cave(42, 30, 11, 4).foe('guard', 38, 33).foe('shield', 46, 33);
  depot(44, 34); b.rect(32, 34, 24, 1, T.ROCK);
  b.tunnel(52, 33, 70, 42, 3).cave(78, 42, 12, 4).rect(66, 46, 26, 1, T.ROCK); depot(80, 46); b.foe('shield', 74, 46).foe('lobber', 87, 45).cap(69, 45).cp(56);
  b.tunnel(88, 45, 104, 34, 3).cave(110, 32, 11, 5).rect(100, 37, 24, 1, T.ROCK); depot(114, 37); b.foe('shield', 106, 37).foe('guard', 110, 37).cp(101, 37).prop('gas', 104, 37).prop('gas', 118, 37);
  b.rect(108, 24, 1, 4, T.LADDER).ladder(108, 14, 27).tunnel(120, 36, 140, 28, 3).cave(148, 28, 10, 4).rect(138, 32, 22, 1, T.ROCK); depot(152, 32); b.foe('shield', 146, 32).foe('shield', 149, 32).cage(141, 32);
  b.house(56, 20, 10, 1, { wall: T.WOOD, foe: ['guard'] }).foes('guard', [70, 96, 134]).tower(100, 14, 6, 'guard').barrels([60, 72, 98, 99, 136]);
  b.crate(126, 'chain').ladder(160, 20, 31).end(168).foe('shield', 163);
  b.vein(T.TNT, 9, 24, 22, 130, 22, 1);
  b.goal = 'targets'; b.need = 4;
  b.crane(76, 20, 9, -6, 5, '', T.WOOD).tank(50, 34).load(74, 42).load(106, 33).load(146, 28).pipes(126);
  return b;
}
function m5(): Builder {
  const b = B(236, 34, 105);
  b.land([[0, 22], [30, 22], [38, 18], [52, 18], [60, 23], [84, 23], [94, 16], [110, 16], [116, 22], [150, 22], [160, 17], [180, 17], [190, 22], [236, 22]], { rough: 0.02 });
  b.begin(12).sign(16, 'The Paver is behind you. Run.').foes('hound', [34, 48]);
  b.rect(42, 13, 3, 5, T.WOOD).rect(56, 14, 2, 8, T.DIRT).pit(68, 4).bridge(68, 72, 23, 0).foes('hound', [78, 82]).crate(64, 'overtime').cp(76);
  b.rect(87, 13, 2, 7, T.WOOD).barrels([90]).foe('guard', 100).foe('hound', 106).cap(103).pit(111, 4, 0).rect(119, 14, 9, 1, T.WOOD).rect(119, 15, 1, 7, T.WOOD).rect(127, 15, 1, 7, T.WOOD);
  b.foe('hound', 124, 22).foes('hound', [134, 140]).cp(130).pit(144, 3).rect(152, 12, 3, 8, T.DIRT).foe('guard', 166).foe('shield', 172).cap(169).pit(182, 4).cp(188);
  b.tower(196, 22, 7, 'guard').foes('hound', [204, 210, 214]).rect(216, 15, 2, 7, T.WOOD).end(228);
  b.goal = 'escape'; b.chaser = { k: 'paver', d: 'right', at: -2, v: 1.12 }; b.mods.weather = 'dust';
  // The Paver knocks these down on its way.
  b.tower(24, 22, 9, 'temp').tower(62, 23, 11, 'guard').tower(98, 16, 10, 'temp').scaffold(173, 17, 2, ['temp', 'temp']).tank(206, 22);
  return b;
}
function arena(seed: number, w: number, floor: number, boss: string, main: number, sub: number, by = floor): Builder {
  const b = B(w, floor + 12, seed, main, sub), c = w >> 1;
  b.land([[0, floor], [w, floor]], { depth: 3 }); b.base(8);
  b.rect(0, 0, 2, floor, T.BEDROCK).rect(w - 2, 0, 2, floor, T.BEDROCK);
  b.begin(5).end(w - 8).foe(boss, c + 6, by); b.goal = 'boss';
  return b;
}
function m6(): Builder {
  const b = arena(106, 84, 24, 'crusher', T.DIRT, T.ROCK);
  b.rect(16, 18, 7, 1, T.WOOD).rect(17, 19, 1, 5, T.WOOD).rect(21, 19, 1, 5, T.WOOD).rect(60, 18, 7, 1, T.WOOD).rect(61, 19, 1, 5, T.WOOD).rect(65, 19, 1, 5, T.WOOD);
  b.plank(30, 15, 8).plank(44, 15, 8).plank(37, 11, 8).crate(10, 'chain').crate(74, 'ammo').cap(41, 11).cap(63, 18).barrels([25, 57]);
  // Two loads hang over the arena.
  b.crane(27, 24, 15, 13, 10, '', T.WOOD).crane(70, 24, 15, -14, 10, '', T.WOOD).tanks([33, 52]);
  return b;
}

/* ---------- Region 2: city ---------- */
function m7(): Builder {
  const b = B(180, 44, 107, T.CONCRETE, T.DIRT);
  b.land([[0, 32], [180, 32]], { depth: 1 });
  b.begin(4).house(14, 32, 14, 3, { foe: ['guard', 'guard', 'sniper'] }).sign(9, 'Snipers glint before they fire');
  b.house(36, 32, 12, 4, { foe: ['shield', 'guard', 'lobber', 'sniper'] }).cap(42, 24).crate(31, '');
  b.pit(54, 3, 32).bridge(54, 57, 32, 0).house(60, 32, 16, 2, { foe: ['guard', 'guard'] }).foe('sniper', 72, 23).cage(82).cp(80);
  b.house(90, 32, 13, 5, { foe: ['guard', 'shield', 'guard', 'guard', 'sniper'] }).cap(96, 16).house(108, 32, 11, 3, { foe: ['lobber', 'guard', 'sniper'] }).bridge(103, 108, 20, 0);
  b.crate(105, 'jetpack', 32).cp(124).foes('guard', [122, 128]).house(132, 32, 18, 4, { foe: ['shield', 'guard', 'guard', 'sniper'] }).cap(140, 20).barrels([153, 155]);
  b.foe('shield', 158).house(160, 32, 8, 3, { foe: ['guard', 'guard', 'sniper'] }).end(177); b.goal = 'hunt'; b.need = 3;
  // Three landlords hide upstairs. Dropping the building on them counts.
  b.boss('landlord', 41, 20).boss('landlord', 98, 20).boss('landlord', 145, 20).crane(87, 32, 26, 9, 22, 'tnt').chimney(125, 32, 15).tanks([78, 156]);
  return b;
}
function m8(): Builder {
  const b = B(190, 60, 108, T.CONCRETE, T.BRICK);
  // Towers with voids between them. The street is a long way down.
  const roof = (x: number, w: number, y: number) => { b.rect(x, y, w, 60 - y, T.BRICK).rect(x, y, w, 1, T.CONCRETE); for (let j = y + 3; j < 58; j += 4) for (let i = x + 1; i < x + w - 1; i += 3) b.set(i, j, T.GLASS); };
  roof(0, 18, 30); roof(21, 14, 26); roof(39, 12, 32); roof(55, 16, 24); roof(75, 10, 30); roof(89, 18, 22); roof(110, 9, 34); roof(123, 16, 28); roof(143, 12, 20); roof(159, 31, 26); b.base();
  b.begin(4).foe('guard', 13, 30).foe('guard', 28, 26).foe('jet', 36, 20).cage(46, 32).crate(24, 'jetpack', 26);
  b.rect(60, 20, 5, 4, T.BRICK).foe('sniper', 62, 20).foe('jet', 72, 18).foe('guard', 67, 24).cp(58, 24).foe('lobber', 80, 30).cap(76, 30);
  b.foe('shield', 96, 22).foe('jet', 102, 14).foe('jet', 107, 18).tower(98, 22, 6, 'sniper', 5, T.WOOD).cp(91, 22).foe('guard', 114, 34).cap(112, 34).crate(116, '', 34);
  b.foe('jet', 126, 18).foe('shield', 130, 28).foe('guard', 135, 28).cp(125, 28).foe('sniper', 149, 20).foe('jet', 157, 12).cap(146, 20);
  b.foe('guard', 166, 26).foe('shield', 170, 26).foe('jet', 176, 16).spire(182, 26).end(187, 26);
  b.mods.wind = -0.3; b.mods.weather = 'rain';
  b.tanks([32, 104]).crane(137, 28, 13, 12, 10).tower(163, 26, 9, 'lobber');
  return b;
}
function m9(): Builder {
  const b = B(212, 46, 109, T.CONCRETE, T.DIRT);
  b.rect(0, 0, 212, 46, T.DIRT).base().rect(0, 0, 14, 10, T.AIR);
  b.rect(0, 10, 212, 1, T.CONCRETE).back(0, 11, 212, 33, 3).begin(4, 10);
  b.tunnel(10, 12, 24, 24, 4, 3);
  // Upper line and lower line.
  b.clear(22, 19, 92, 6).back(22, 19, 92, 6, 3).rect(22, 25, 92, 1, T.CONCRETE).clear(84, 34, 104, 6).back(84, 34, 104, 6, 3).rect(84, 40, 104, 1, T.CONCRETE);
  b.prop('train', 30, 25, { vx: 9, n: 1000, t: 300 }).prop('train', 90, 40, { vx: -9, n: 940, t: 120 }).sign(25, 'Mind the gap. And the train.', 25);
  for (const x of [34, 48, 62, 76, 92]) b.clear(x, 16, 4, 3).back(x, 16, 4, 3, 3).plank(x, 19, 4).ladder(x + 1, 19, 24);
  for (const x of [96, 112, 126, 140, 154, 168]) b.clear(x, 30, 4, 4).back(x, 30, 4, 4, 3).plank(x, 34, 4).ladder(x + 1, 34, 39);
  b.foe('turret', 45, 25).foe('turret', 71, 25).foe('guard', 55, 25).foe('guard', 64, 19).cap(49, 19).cp(62, 19).foe('shield', 82, 25).cap(93, 19);
  b.tunnel(104, 25, 112, 34, 4, 3).cp(113, 34).foe('turret', 122, 40).foe('turret', 137, 40).foe('sniper', 156, 40).foe('guard', 146, 40).foe('guard', 141, 34).cap(155, 34).crate(127, '', 34).cp(140, 34);
  b.foe('turret', 172, 40).tunnel(184, 39, 194, 28, 4, 3).cave(200, 24, 9, 5, 3).rect(190, 29, 20, 1, T.CONCRETE).foe('shield', 197, 29).spire(200, 29).end(204, 29);
  b.mods.dark = true;
  b.load(55, 22).load(146, 37).tanks([59, 150], 25).props.at(-1)!.y = 40;
  return b;
}
function m10(): Builder {
  const b = B(120, 42, 110, T.CONCRETE, T.DIRT);
  b.land([[0, 32], [120, 32]], { depth: 2 }).base(4);
  b.house(46, 32, 28, 3, { doors: true }).rect(59, 20, 1, 0, T.WOOD).begin(60, 32).cap(52, 28).cap(66, 24).crate(56, 'chain', 32).crate(64, 'ammo', 32).crate(60, 'shield', 24);
  b.rect(38, 30, 2, 2, T.CONCRETE).rect(80, 30, 2, 2, T.CONCRETE).barrels([32, 88, 24, 96]).sign(58, 'Hold out for 75 seconds', 32);
  b.house(4, 32, 10, 2, { foe: [] }).house(106, 32, 10, 2, { foe: [] });
  b.goal = 'survive'; b.need = 75;
  b.wave(4, 'guard', 3, 18).wave(8, 'guard', 3, 101).wave(16, 'shield', 2, 20).wave(18, 'medic', 1, 17).wave(24, 'bomber', 3, 100).wave(30, 'jet', 2, 24, 14).wave(36, 'guard', 4, 99).wave(38, 'medic', 2, 102).wave(45, 'lobber', 3, 20).wave(50, 'hound', 3, 100).wave(56, 'jet', 3, 94, 14).wave(62, 'bomber', 4, 18).wave(66, 'shield', 3, 100);
  b.end(92); b.mods.weather = 'rain';
  // Both cranes hang over the roads the waves use.
  b.crane(34, 32, 12, -10, 9, 'tnt').crane(86, 32, 12, 10, 9, 'tnt').tanks([16, 103]);
  b.wave(6, 'temp', 5, 20).wave(12, 'temp', 5, 99).wave(27, 'temp', 6, 20).wave(41, 'temp', 6, 100).wave(53, 'temp', 6, 20);
  return b;
}
function m11(): Builder {
  const b = arena(111, 92, 30, 'rainmaker', T.CONCRETE, T.BRICK, 16);
  b.rect(18, 25, 8, 1, T.CONCRETE).rect(18, 26, 1, 4, T.BRICK).rect(25, 26, 1, 4, T.BRICK).rect(64, 25, 8, 1, T.CONCRETE).rect(64, 26, 1, 4, T.BRICK).rect(71, 26, 1, 4, T.BRICK);
  b.rect(40, 27, 3, 3, T.CONCRETE).rect(52, 27, 3, 3, T.CONCRETE).plank(30, 22, 8).plank(56, 22, 6).plank(42, 18, 10).crate(12, 'bazooka').crate(80, 'bazooka').crate(46, 'jetpack', 18).cap(22, 25).cap(67, 25);
  b.mods.weather = 'rain'; b.mods.wind = 0.3;
  // Start the next attempt under the flight path, with cover and a launcher in reach.
  b.sign(10,'Take the launcher. Dodge the volley.').cp(29,30).crate(31,'bazooka',30);
  // Keep the recovery lane clear of fuel blasts when the whole crew respawns.
  b.crate(38, 'chain', 30).tank(61);
  return b;
}

/* ---------- Region 3: desert ---------- */
function m12(): Builder {
  const b = B(178, 52, 112, T.SAND, T.ROCK);
  b.land([[0, 24], [24, 24], [40, 18], [60, 18], [76, 24], [100, 22], [118, 26], [140, 26], [178, 24]], { mat: T.DIRT, depth: 14 });
  for (let x = 14; x < 170; x++) { const y = b.top(x); for (let j = 0; j < 4; j++) b.set(x, y + j, T.SAND); }
  b.begin(5).foes('burrow', [28, 52, 84]).foe('guard', 36).foe('guard', 64).cage(46, undefined, T.BRICK).sign(10, 'Sand falls. Nothing holds it up but you.');
  b.cave(56, 32, 9, 4).cap(56, 35).foe('burrow', 60, 35).cp(70).rect(84, 14, 12, 2, T.BRICK).rect(85, 16, 1, 8, T.BRICK).rect(94, 16, 1, 7, T.BRICK).back(85, 16, 10, 7, 2).foe('sniper', 90, 14).crate(90, '', 23);
  // Buried chamber holding the spire.
  b.cp(112).rect(126, 34, 34, 12, T.BRICK).clear(128, 36, 30, 8).back(128, 36, 30, 8, 2).rect(130, 26, 6, 8, T.SAND).rect(148, 26, 5, 8, T.SAND).rect(131, 34, 4, 2, T.WOOD).rect(149, 34, 3, 2, T.WOOD);
  b.tunnel(158, 43, 175, 26, 3, 1).rect(158, 40, 1, 4, T.WOOD);
  b.foe('burrow', 124).foe('guard', 138, 44).foe('shield', 143, 44).foe('burrow', 134).cap(130, 44).crate(155, 'well', 44).spire(150, 44).end(168); b.foe('guard', 162);
  b.mods.weather = 'sand';
  b.columns([53, 58], 18, 8).load(138, 40, 'stone').tank(146, 44);
  return b;
}
function m13(): Builder {
  const b = B(230, 38, 113, T.DIRT, T.ROCK);
  b.land([[0, 24], [40, 24], [52, 20], [80, 20], [96, 26], [130, 26], [142, 22], [180, 22], [192, 26], [230, 26]], { rough: 0.03 });
  b.begin(4).prop('cart', 10, 24, { n: 218 * 16 }).sign(7, 'Stay near the cart. It stops for trouble.');
  b.foes('guard', [28, 34]).foe('wrecker', 46).tower(58, 20, 7, 'guard').foe('bomber', 64).rect(68, 17, 2, 3, T.CRATE).foe('wrecker', 76).cage(72).cp(66);
  b.clear(100, 26, 6, 9).bridge(100, 106, 26, 0).foes('guard', [110, 114]).foe('burrow', 118).bunker(121, 26, 9, ['wrecker', 'guard'], T.BRICK).cap(126, 26).cp(112).rect(134, 21, 2, 3, T.CRATE);
  b.foe('wrecker', 148).tower(156, 22, 9, 'sniper').foe('hound', 162).foe('hound', 166).crate(152, 'mech').cage(170).foe('wrecker', 176).cp(160);
  b.clear(184, 24, 5, 12).bridge(184, 189, 23, 0).foes('guard', [196, 200]).foe('shield', 204).foe('wrecker', 210).barrels([199, 206]).end(224);
  // Catch the cart at road level if the last bridge burns out.
  b.rect(184, 26, 6, 1, T.BEDROCK);
  b.goal = 'escort'; b.mods.weather = 'sand';
  b.crane(116, 26, 9, -5, 5, '', T.WOOD).chimney(201, 26, 12).pipes(178);
  return b;
}
function m14(): Builder {
  const b = B(150, 62, 114, T.BRICK, T.ROCK);
  b.land([[0, 50], [150, 50]], { mat: T.SAND, depth: 2 }).base(4);
  for (let i = 0; i < 42; i++) b.rect(33 + i, 49 - i, 84 - i * 2, 1, T.BRICK);
  // Zigzag galleries, bottom to crown.
  const hall = (x0: number, x1: number, y: number) => b.clear(x0, y - 4, x1 - x0, 4).back(x0, y - 4, x1 - x0, 4, 2);
  b.clear(33, 46, 6, 4); hall(36, 108, 50); hall(48, 104, 42); hall(54, 96, 34); hall(62, 88, 26); hall(70, 80, 18);
  const shaft = (x: number, y: number) => b.clear(x, y - 12, 4, 9).back(x, y - 12, 4, 9, 2).ladder(x + 2, y - 8, y - 1);
  shaft(100, 50); shaft(56, 42); shaft(80, 34); shaft(72, 26);
  // Bedrock beside each shaft keeps a climbable wall even if the pyramid comes down.
  b.rect(104, 42, 1, 5, T.BEDROCK).rect(60, 34, 1, 5, T.BEDROCK).rect(84, 26, 1, 5, T.BEDROCK).rect(76, 18, 1, 5, T.BEDROCK);
  b.begin(5).foes('burrow', [18, 26]).sign(30, 'Pyramid Scheme: early investors rise again', 50);
  b.prop('dart', 107, 49, { n: -1 }).foe('retiree', 58, 50).foe('retiree', 70, 50).foe('retiree', 84, 50).rect(64, 49, 2, 1, T.SPIKE).rect(77, 49, 2, 1, T.SPIKE).cap(92, 50).cp(97, 50);
  b.prop('boulder', 66, 42).foe('retiree', 80, 42).foe('retiree', 90, 42).cap(73, 42).crate(94, '', 42).prop('dart', 95, 33, { n: -1 }).cp(64, 34).foe('shield', 74, 34).foe('retiree', 88, 34).rect(68, 33, 2, 1, T.SPIKE);
  b.prop('boulder', 64, 26).foe('retiree', 69, 26).cp(78, 26).cap(86, 26).foe('retiree', 71, 18).spire(78, 18).end(134).foes('guard', [124, 128]);
  b.mods.weather = 'sand';
  b.columns([14, 22], 50, 9).columns([120, 130], 50, 10).load(74, 48, 'stone').load(85, 40, 'stone').load(81, 32, 'stone');
  return b;
}
function m15(): Builder {
  const b = B(184, 48, 115, T.DIRT, T.ROCK);
  b.land([[0, 26], [40, 26], [50, 24], [90, 24], [100, 28], [140, 28], [150, 24], [184, 24]], { depth: 6 });
  b.vein(T.OIL, 26, 20, 30, 140, 12, 2);
  const rig = (x: number, g: number) => { for (let i = 0; i < 9; i++) { b.set(x - 4 + (i >> 1), g - 1 - i, T.WOOD).set(x + 4 - (i >> 1), g - 1 - i, T.WOOD); if (i % 3 === 2) b.rect(x - 4 + (i >> 1), g - 1 - i, 9 - (i >> 1) * 2, 1, T.WOOD); } b.prop('target', x, g).rect(x - 1, g, 3, 7, T.OIL); };
  b.begin(5).foe('guard', 18).foe('flamer', 30).sign(12, 'Oil burns, then argues'); rig(38, 26); b.barrels([44]).foe('guard', 48);
  b.cage(56).cp(60).foe('flamer', 66).pit(72, 4, 24).bridge(72, 76, 24, 0).foe('lobber', 80).foe('flamer', 86); rig(92, 24); b.cave(84, 34, 8, 3).cap(84, 36).crate(80, '', 36);
  b.cp(104).foe('burrow', 110).foe('flamer', 118).tower(124, 28, 8, 'sniper').foe('flamer', 130).cage(134).foe('wrecker', 138); rig(152, 24); b.foe('flamer', 158).foe('shield', 162).end(174).crate(142, 'frost');
  b.goal = 'targets'; b.need = 3; b.mods.weather = 'smoke';
  b.tanks([33, 52, 147]).chimney(112, 28, 14);
  return b;
}
function m16(): Builder {
  const b = arena(116, 88, 26, 'auditor', T.SAND, T.DIRT);
  b.rect(20, 25, 4, 1, T.BEDROCK).rect(20, 20, 4, 5, T.BRICK).rect(42, 25, 4, 1, T.BEDROCK).rect(42, 18, 4, 7, T.BRICK).rect(64, 25, 4, 1, T.BEDROCK).rect(64, 20, 4, 5, T.BRICK).plank(26, 19, 14).plank(48, 19, 14);
  b.crate(10, 'bazooka').crate(44, 'overtime', 18).cap(33, 19).cap(55, 19).crate(78, 'ammo'); b.mods.weather = 'sand';
  b.crane(31, 26, 14, 9, 9, 'stone').crane(60, 26, 14, -8, 9, 'stone');
  return b;
}

/* ---------- Region 4: ice ---------- */
function m17(): Builder {
  const b = B(160, 66, 117, T.ICE, T.ROCK);
  // A long climb: switchback shelves of ice.
  b.land([[0, 58], [30, 58], [44, 52], [70, 52], [80, 46], [104, 46], [112, 38], [132, 38], [160, 38]], { mat: T.ICE, depth: 4 });
  b.begin(5).foe('guard', 18).foe('yeti', 34).sign(9, 'Ice: start early, stop never').rect(48, 51, 2, 1, T.SPIKE).foe('skier', 58).cage(66).cp(74);
  b.house(86, 46, 12, 2, { wall: T.CONCRETE, foe: ['guard', 'yeti'] }).crate(101, 'frost').rect(108, 32, 3, 8, T.ICE).foe('yeti', 118).cp(114).cap(124);
  // Upper works, reached by the wall and running back left.
  b.rect(136, 18, 3, 20, T.ICE).ladder(135, 26, 37).rect(60, 26, 75, 3, T.ICE).rect(60, 29, 75, 1, T.ROCK).clear(134, 25, 1, 1).set(60, 29, T.BEDROCK).set(97, 29, T.BEDROCK).set(134, 29, T.BEDROCK);
  b.foe('skier', 122, 26, 1).foe('yeti', 108, 26, 1).cp(128, 26).clear(98, 26, 4, 4).foe('guard', 90, 26, 1).cap(86, 26).rect(78, 25, 2, 1, T.SPIKE).foe('yeti', 72, 26, 1).crate(94, '', 26);
  for (const x of [92, 106, 116, 124]) b.prop('icicle', x, 31);
  b.spire(66, 26).end(62, 26); b.mods.weather = 'snow';
  b.tower(21, 58, 10, 'guard').tower(51, 52, 10, 'temp').crane(126, 38, 7, -8, 4, '', T.WOOD).tank(82, 26);
  return b;
}
function m18(): Builder {
  const b = B(250, 104, 118, T.ICE, T.ROCK);
  b.land([[0, 20], [18, 20], [60, 38], [80, 38], [120, 58], [138, 56], [180, 78], [200, 78], [250, 82]], { depth: 6 });
  b.begin(10).sign(14, 'Head office is dropping a mountain on you');
  b.foe('skier', 30).foe('skier', 44).rect(62, 33, 2, 5, T.WOOD).foe('guard', 72).cap(68).cp(70).pit(76, 4, 0);
  b.foes('skier', [90, 104, 112]).rect(122, 52, 2, 6, T.ICE).foe('yeti', 128).cp(126).crate(132, 'overtime').pit(140, 4).foes('skier', [152, 166]).cap(148);
  b.rect(182, 72, 2, 6, T.WOOD).foe('yeti', 192).cp(186).pit(202, 4).foes('skier', [212, 220, 226]).rect(230, 76, 2, 6, T.ICE).end(242);
  b.goal = 'escape'; b.chaser = { k: 'avalanche', d: 'right', at: -4, v: 1.3 }; b.mods.weather = 'snow';
  b.tower(193, 78, 9, 'temp').tank(134, 56);
  return b;
}
function m19(): Builder {
  const b = B(196, 56, 119, T.ICE, T.ROCK);
  const peak = (x: number, w: number, y: number) => { for (let i = 0; i < w; i++) { const d = Math.min(i, w - 1 - i); b.rect(x + i, y, 1, Math.min(56 - y, 8 + d * 5), T.ROCK).set(x + i, y, T.ICE); } };
  peak(0, 24, 24); peak(50, 16, 26); peak(92, 18, 20); peak(136, 16, 28); peak(172, 24, 22); b.base(1);
  for (const x of [10, 57, 100, 143, 182]) b.set(x, b.top(x) + 7, T.BEDROCK);
  b.begin(4).foe('guard', 15).sign(19, 'Cable cars: board, ride, shoot').plat(26, 24, 4, 32, 25, 0.8, 'cable').rect(34, 25, 5, 1, T.CONCRETE).rect(35, 26, 3, 2, T.BEDROCK).plat(40, 25, 4, 47, 26, 0.8, 'cable').foe('drone', 42, 16);
  b.foe('guard', 56, 26).cap(59, 26).cp(53, 26).plat(68, 26, 4, 78, 22, 0.8, 'cable').plat(84, 22, 4, 90, 20, 0.8, 'cable').rect(80, 24, 3, 1, T.CONCRETE).rect(80, 25, 3, 2, T.BEDROCK).foe('drone', 80, 12);
  b.house(96, 20, 9, 1, { wall: T.CONCRETE, foe: ['shield'] }).foe('sniper', 100, 15).cap(98, 20).cp(94, 20).crate(107, '', 20);
  b.plat(112, 20, 4, 133, 28, 1, 'cable').plat(124, 14, 3, 118, 28, 0.8, 'cable').foe('drone', 115, 13).foe('drone', 134, 16).foe('yeti', 146, 28).cp(139, 28).cap(150, 28);
  b.plat(154, 28, 4, 169, 22, 0.9, 'cable').foe('drone', 164, 14).foe('guard', 178, 22).foe('shield', 183, 22).spire(188, 22).end(192, 22);
  // A lower shelf beneath the second car leads back to the first transfer.
  b.rect(41, 30, 5, 1, T.CONCRETE).rect(43, 31, 1, 4, T.BEDROCK);
  // Finish the landing below the third cable with a jump back to the transfer.
  b.rect(78, 27, 2, 1, T.CONCRETE);
  b.ladder(91, 20, 25).ladder(152, 28, 33);
  b.mods.wind = 0.35; b.mods.weather = 'snow';
  // Pylons to rest on under the long spans.
  for (const [x, y, w] of [[71, 27, 7], [85, 23, 6], [119, 28, 7], [127, 30, 6], [155, 28, 8], [164, 25, 7]]) b.rect(x, y, w, 1, T.CONCRETE).rect(x + (w >> 1), y + 1, 1, 5, T.BEDROCK);
  for (const [x,y] of [[121,28],[129,30],[158,28],[166,25]]) b.rect(x,y,2,1,T.BEDROCK);
  b.tower(8, 24, 8, 'temp').tower(143, 28, 9, 'guard').tank(180, 22);
  return b;
}
function m20(): Builder {
  const b = B(152, 56, 120, T.CONCRETE, T.ROCK);
  b.land([[0, 16], [152, 16]], { mat: T.ICE, depth: 3 }).base();
  // Three refrigerated floors joined by shafts.
  const room = (x: number, y: number, w: number, h = 5) => b.clear(x, y - h, w, h).back(x, y - h, w, h, 3);
  b.rect(16, 20, 120, 34, T.CONCRETE).base();
  room(18, 28, 116); room(18, 38, 116); room(18, 48, 116);
  b.clear(24, 15, 3, 9).ladder(25, 15, 27).back(24, 17, 3, 7, 3).clear(126, 28, 3, 6).ladder(127, 28, 37).clear(24, 38, 3, 6).ladder(25, 38, 47).clear(129, 15, 3, 9).ladder(130, 15, 27);
  for (const y of [28, 38, 48]) for (const x of [44, 68, 92, 112]) b.rect(x, y - 5, 1, 5, T.ICE);
  const vip = (x: number, y: number) => b.prop('cap', x, y, { s: 'vip' }).rect(x - 1, y - 2, 1, 2, T.ICE).rect(x + 1, y - 2, 1, 2, T.ICE).rect(x - 1, y - 3, 3, 1, T.ICE);
  vip(56, 28); vip(104, 28); vip(80, 38); vip(38, 48); vip(120, 48);
  b.begin(5).foe('guard', 14, 16).foe('cloaker', 38, 28).foe('guard', 62, 28).foe('cloaker', 86, 28).foe('yeti', 98, 28).foe('cloaker', 120, 28).cp(32, 28).cp(118, 38).cp(30, 48).cap(74, 28);
  b.foe('cloaker', 104, 38).foe('turret', 88, 38).foe('cloaker', 72, 38).foe('shield', 56, 38).foe('guard', 36, 38).foe('cloaker', 54, 48).foe('cloaker', 76, 48).foe('yeti', 98, 48).foe('turret', 108, 48).cap(84, 48).crate(48, '', 38).crate(64, 'slowmo', 48);
  for (const [x, y] of [[50, 24], [76, 24], [100, 34], [60, 34], [90, 44], [66, 44]]) b.prop('icicle', x, y);
  b.goal = 'rescue'; b.need = 5; b.end(142, 16).foe('skier', 138, 16); b.mods.dark = false; b.mods.weather = 'snow';
  b.load(62, 26).load(98, 26).load(56, 36).load(98, 46).tank(70, 48).tank(80, 38);
  return b;
}
function m21(): Builder {
  const b = arena(121, 88, 26, 'frostbite', T.ICE, T.ROCK);
  b.rect(18, 21, 5, 5, T.ICE).rect(64, 21, 6, 5, T.ICE).plank(28, 18, 10).plank(50, 18, 10).plank(39, 13, 10).crate(10, 'flame').crate(78, 'flame').cap(33, 18).cap(55, 18).crate(44, 'shield', 13);
  for (const x of [30, 36, 48, 58, 66]) b.prop('icicle', x, 1);
  b.mods.weather = 'snow';
  // Regroup between the ice bank and the first crane.
  b.crane(27, 26, 15, 15, 9).crane(73, 26, 15, -17, 9).cp(24, 26);
  return b;
}

/* ---------- Region 5: the compost ---------- */
function m22(): Builder {
  const b = B(176, 52, 122, T.FLESH, T.DIRT);
  b.land([[0, 38], [24, 38], [40, 34], [66, 34], [78, 40], [110, 40], [122, 34], [150, 34], [176, 30]], { mat: T.DIRT });
  const cap = (x: number, h: number, g = b.top(x)) => b.rect(x, g - h, 1, h, T.WOOD).rect(x - 2, g - h - 1, 5, 1, T.BOUNCE).back(x, g - h, 1, h, 0);
  b.begin(4); cap(14, 1); b.rect(20, 24, 4, 14, T.DIRT).foe('crawler', 18, 38).sign(9, 'Bounce caps launch you');
  cap(30, 4); b.plank(34, 22, 8).cap(38, 22).foe('crawler', 44).foe('crawler', 50); cap(54, 3); b.rect(60, 18, 5, 16, T.DIRT).foe('crawler', 63, 18).cp(48);
  b.clear(68, 30, 1, 1).foe('spitter', 72); cap(80, 5); cap(90, 7); cap(100, 5); b.rect(84, 39, 2, 1, T.SPIKE).rect(94, 39, 2, 1, T.SPIKE).foe('jet', 92, 24).cp(106).plank(86, 22, 10).cap(92, 22).crate(88, 'acid', 22);
  b.foe('crawler', 104).foe('crawler', 112).foe('crawler', 116); cap(118, 2); b.rect(124, 20, 4, 14, T.DIRT).foe('crawler', 126, 20).foe('guard', 134).foe('spitter', 140).cage(146).cap(130);
  b.foe('crawler', 152).foe('crawler', 157).foe('shield', 162).end(172); b.goal = 'targets'; b.need = 3; b.mods.weather = 'spore';
  // Giant caps topple like towers. Three spore tanks to burst.
  cap(46, 12); cap(70, 13); cap(110, 12);
  for (const x of [57, 104, 154]) b.prop('target', x, undefined, { s: 'spore' });
  return b;
}
function m23(): Builder {
  const b = B(64, 124, 123, T.DIRT, T.ROCK);
  b.rect(0, 0, 64, 124, T.DIRT).base().vein(T.ROCK, 30, 2, 10, 60, 106);
  // A winding shaft, floor to sky.
  b.clear(0, 0, 64, 10).back(4, 10, 56, 112, 1);
  const shelf = (x0: number, x1: number, y: number, h = 6) => b.clear(x0, y - h, x1 - x0, h);
  shelf(6, 58, 118, 8); shelf(40, 58, 110, 8); shelf(8, 58, 100, 7); shelf(6, 22, 94, 8); shelf(6, 56, 84, 7); shelf(42, 58, 78, 8); shelf(8, 58, 68, 7); shelf(6, 20, 62, 8); shelf(6, 56, 52, 7); shelf(40, 58, 46, 8); shelf(8, 58, 36, 7); shelf(6, 22, 30, 9); shelf(6, 58, 20, 11);
  b.clear(48, 100, 6, 12).clear(10, 84, 6, 12).clear(48, 68, 6, 12).clear(10, 52, 6, 12).clear(48, 36, 6, 12).clear(10, 20, 6, 12);
  b.begin(10, 118).sign(14, 'It is rising. Climb.', 118).foe('spitter', 30, 118).foe('crawler', 42, 118).foe('spitter', 26, 100).foe('leech', 36, 100).cap(20, 100).cp(40, 100);
  b.foe('spitter', 34, 84).foe('crawler', 24, 84).foe('crawler', 44, 84).cp(24, 84).foe('spitter', 26, 68).foe('jet', 34, 64).cap(18, 68).cp(42, 68).foe('spitter', 30, 52).foe('leech', 40, 52).cap(50, 52).crate(22, 'jetpack', 52).cp(24, 52);
  b.foe('spitter', 24, 36).foe('spitter', 38, 36).cap(28, 36).cp(44, 36).foe('guard', 32, 20).foe('shield', 40, 20).ladder(55, 8, 19).end(30, 20);
  b.goal = 'escape'; b.chaser = { k: 'acid', d: 'up', at: 138, v: 0.27 }; b.mods.weather = 'spore';
  b.load(26, 97, 'sac').load(26, 65, 'sac').load(38, 33, 'sac');
  return b;
}
function m24(): Builder {
  const b = B(172, 54, 124, T.DIRT, T.ROCK);
  b.land([[0, 24], [36, 24], [48, 28], [90, 28], [100, 22], [130, 22], [142, 27], [172, 27]], { depth: 9 });
  b.begin(5).foe('guard', 16).foe('crawler', 26).sign(10, 'Burn 4 nests').crate(20, 'flame');
  b.cave(42, 36, 11, 5).tunnel(30, 25, 36, 34, 3).rect(33, 41, 18, 1, T.ROCK).foe('nest', 46, 41).foe('spitter', 38, 41).cap(36, 40);
  b.house(56, 28, 13, 2, { wall: T.FLESH, floor: T.FLESH, foe: ['spitter', 'crawler'], win: false }).foe('nest', 76, 28).cp(72).cage(84).foe('crawler', 80);
  b.tunnel(90, 29, 100, 40, 3).cave(108, 41, 12, 5).rect(97, 46, 24, 1, T.ROCK).foe('nest', 114, 46).foe('leech', 104, 46).foe('spitter', 108, 46).cap(101, 46).cp(95, 36).crate(103, '', 46);
  b.foe('leech', 104).foe('spitter', 112).foe('crawler', 120).ladder(110, 22, 36).cp(126).foe('leech', 134).foe('nest', 150, 27).foe('spitter', 145).foe('leech', 156).cage(140).end(164);
  b.goal = 'nests'; b.need = 4; b.mods.weather = 'spore';
  b.tank(78, 28).tank(147, 27).load(46, 36, 'sac').load(114, 41, 'sac');
  return b;
}
function m25(): Builder {
  const b = B(184, 46, 125, T.FLESH, T.FLESH);
  b.rect(0, 0, 184, 46, T.FLESH).base().rect(0, 0, 184, 2, T.BEDROCK).back(0, 0, 184, 46, 8);
  b.cave(9, 22, 8, 5, 8).tunnel(14, 25, 26, 20, 4, 8).cave(34, 20, 9, 5, 8).begin(6, 26).sign(9, 'The walls heal. Keep moving.', 27);
  b.rect(1, 27, 14, 1, T.DIRT).foe('leech', 32, 24).foe('leech', 38, 24).cap(40, 23);
  b.cave(58, 26, 10, 6, 8).rect(48, 32, 20, 1, T.ACID).rect(48, 33, 20, 1, T.ROCK).plank(50, 28, 4).plank(56, 27, 4).plank(62, 28, 3).foe('spitter', 66, 27).cp(46, 27).clear(45, 24, 3, 3).rect(44, 27, 3, 1, T.DIRT);
  b.cave(84, 20, 11, 6, 8).foe('leech', 80, 25).foe('crawler', 88, 25).foe('spitter', 92, 24).cap(76, 23).cp(84, 26).crate(86, '', 26);
  b.cave(108, 30, 9, 7, 8).foe('nest', 108, 37).foe('leech', 114, 36).tunnel(116, 34, 128, 24, 4, 8).cave(136, 22, 10, 5, 8).cp(130, 26).foe('leech', 134, 27).foe('leech', 140, 27).foe('spitter', 144, 24).cap(138, 27);
  b.cave(162, 26, 14, 7, 8).foe('crawler', 156, 32).foe('leech', 160, 33).foe('nest', 169, 32).rect(150, 33, 26, 1, T.DIRT).end(155, 33); b.goal = 'nests'; b.need = 2; b.mods.weather = 'spore';
  // Something soft hangs over each heart.
  b.load(108, 28, 'sac').load(168, 27, 'sac');
  return b;
}
function m26(): Builder {
  const b = arena(126, 86, 28, 'mother', T.DIRT, T.FLESH);
  b.ents[0].x = 43; b.plank(14, 22, 10).plank(62, 22, 10).plank(22, 17, 8).plank(56, 17, 8).rect(26, 27, 2, 1, T.ACID).rect(58, 27, 2, 1, T.ACID);
  b.crate(9, 'flame').crate(76, 'flame').cap(18, 22).cap(67, 22).crate(26, 'jetpack', 17).crate(60, 'ammo', 17).foe('spitter', 30).foe('spitter', 56); b.mods.weather = 'spore';
  b.sign(7,'Fire beats mould. Stay on dry ground.').cp(22,28).crate(24,'flame',28);
  b.crane(33, 28, 17, 9, 14, '', T.WOOD).crane(54, 28, 17, -9, 14, '', T.WOOD);
  return b;
}

/* ---------- Region 6: Monolith tower ---------- */
function m27(): Builder {
  const b = B(160, 62, 127, T.CONCRETE, T.CONCRETE);
  b.rect(0, 0, 160, 62, T.CONCRETE).base().rect(0, 0, 160, 2, T.BEDROCK).rect(0, 0, 2, 62, T.BEDROCK).rect(158, 0, 2, 62, T.BEDROCK);
  const room = (x: number, y: number, w: number, h: number) => b.clear(x, y - h, w, h).back(x, y - h, w, h, 9);
  for (const y of [22, 42]) b.rect(2, y, 156, 2, T.BEDROCK);
  room(4, 42, 50, 9); room(58, 42, 44, 9); room(106, 42, 50, 9); room(4, 22, 74, 9); room(84, 22, 72, 9); room(4, 58, 94, 9); room(104, 58, 52, 9);
  // Shafts between floors.
  const shaft = (x: number, a: number, z: number) => b.clear(x, a, 3, z - a).back(x, a, 3, z - a, 9).ladder(x + 1, a, z - 1);
  shaft(8, 22, 42); shaft(8, 42, 58); shaft(140, 22, 42);
  const gate = (x: number, y: number, n: number) => { b.rect(x, y - 9, 4, 9, T.BEDROCK).rect(x, y - 4, 4, 4, T.DOOR).prop('gate', x, y, { n, w: 64, h: 64 }); };
  gate(54, 42, 1); gate(102, 42, 2); gate(78, 22, 3); b.clear(78, 18, 6, 0);
  b.rect(98, 49, 6, 9, T.BEDROCK);
  b.begin(20, 42).sign(24, 'Three keycards. Gates open in order.', 42).foe('guard', 34, 42).foe('guard', 44, 42).cap(48, 42);
  b.foe('consultant', 30, 58).foe('shield', 46, 58).foe('guard', 60, 58).prop('laser', 38, 58, { h: 144, n: 160 }).prop('laser', 70, 58, { h: 144, n: 160, t: 80 }).foe('consultant', 80, 58).prop('key', 92, 58, { n: 1 }).cap(86, 58).cp(16, 58);
  b.foe('turret', 70, 42).foe('consultant', 82, 42).foe('shield', 90, 42).prop('laser', 76, 42, { h: 144, n: 140 }).prop('key', 97, 42, { n: 2 }).cp(62, 42).crate(66, 'laser', 42);
  b.foe('consultant', 120, 42).foe('guard', 128, 42).foe('cloaker', 134, 42).prop('laser', 116, 42, { h: 144, n: 150 }).cp(110, 42).foe('enforcer', 124, 22, 1).foe('consultant', 104, 22, 1).prop('laser', 132, 22, { h: 144, n: 140 }).prop('key', 88, 22, { n: 3 }).cap(94, 22).crate(150, '', 42);
  b.cp(136, 22).foe('consultant', 60, 22, 1).foe('shield', 46, 22, 1).prop('laser', 52, 22, { h: 144, n: 120 }).foe('turret', 24, 22, 1);
  b.goal = 'keys'; b.need = 3; b.end(16, 22);
  b.load(44, 37).load(60, 53).load(104, 17).tank(131, 42).tank(52, 58);
  return b;
}
function m28(): Builder {
  const b = B(56, 150, 128, T.CONCRETE, T.STEEL);
  b.rect(0, 0, 56, 150, T.CONCRETE).base().clear(12, 0, 32, 144).back(12, 8, 32, 136, 9).rect(0, 0, 3, 150, T.BEDROCK).rect(53, 0, 3, 150, T.BEDROCK);
  b.rect(11, 8, 1, 140, T.GRATE).rect(44, 8, 1, 140, T.GRATE).clear(0, 0, 56, 8).rect(0, 8, 12, 1, T.CONCRETE).rect(44, 8, 12, 1, T.CONCRETE);
  // Side offices the crew attacks from.
  for (const [y, k] of [[128, 'guard'], [112, 'shield'], [96, 'enforcer'], [80, 'consultant'], [64, 'exo'], [48, 'enforcer'], [32, 'guard']] as [number, string][]) {
    b.clear(4, y - 5, 8, 5).back(4, y - 5, 8, 5, 9).clear(44, y - 5, 8, 5).back(44, y - 5, 8, 5, 9).foe(k, 8, y, 1).foe(k, 47, y);
  }
  // Leave a break between the two drone patrols and the jets above the offices.
  b.foe('drone', 20, 118).foe('drone', 36, 104).foe('jet', 34, 70).foe('drone', 20, 56).foe('jet', 28, 38).cap(6, 96).cap(49, 64).crate(48, 'buzz', 112).crate(6, 'shield', 48).cap(6, 128);
  b.rect(14, 144, 28, 4, T.CONCRETE).begin(28, 144).plat(28, 144, 30, 28, 9, 0.8, 'rise').sign(20, 'Going up. Stay aboard.', 144);
  b.foe('payloader', 48, 8).foe('payloader', 7, 8, 1).cp(28, 144).end(50, 8); b.goal = 'escape';
  b.ents = b.ents.filter((e) => !(e.k === 'payloader' && e.x === 48));
  b.tank(5, 80).tank(50, 96);
  return b;
}
function m29(): Builder {
  const b = B(200, 60, 129, T.CONCRETE, T.STEEL);
  const isle = (x: number, y: number, w: number, d = 4) => { for (let i = 0; i < w; i++) { const q = Math.min(i, w - 1 - i), h = Math.min(d, 2 + q); b.rect(x + i, y, 1, h, T.ROCK).set(x + i, y, T.CONCRETE); } b.set(x + (w >> 1), y + 1, T.BEDROCK); };
  isle(0, 34, 20, 8); isle(26, 30, 13); isle(46, 32, 15); isle(62, 28, 5); isle(69, 24, 10); isle(84, 32, 20, 6); isle(103, 27, 5); isle(110, 22, 10); isle(112, 38, 12); isle(130, 28, 14); isle(152, 34, 12); isle(166, 30, 4); isle(172, 26, 28, 8);
  b.begin(4).sign(8, 'Gravity: discontinued').foe('exo', 32).foe('exo', 54).foe('drone', 44, 18).cap(36).cp(50).foe('jet', 64, 16).crate(73, '').foe('exo', 71);
  b.house(88, 32, 12, 2, { wall: T.STEEL, foe: ['shield', 'exo'] }).cap(93, 28).cp(86).foe('drone', 106, 20).foe('drone', 108, 26).cap(114, 20).foe('exo', 116, 38).crate(120, 'overtime', 38);
  b.foe('exo', 134).foe('enforcer', 140).cp(132).foe('drone', 148, 20).foe('exo', 156).cap(160).foe('jet', 166, 18).foe('enforcer', 180).foe('exo', 185).end(196); b.goal = 'targets'; b.need = 3;
  b.mods.grav = 0.45; b.mods.weather = 'stars';
  // Three gravity anchors.
  for (const x of [57, 112, 138]) b.prop('target', x, undefined, { s: 'anchor' });
  b.crane(175, 26, 10, 6, 5);
  return b;
}
function m30(): Builder {
  const b = arena(130, 96, 28, 'hrone', T.CONCRETE, T.STEEL);
  b.foe('hrtwo', 48, 15).plank(18, 23, 10).plank(68, 23, 10).plank(32, 18, 10).plank(54, 18, 10).rect(44, 24, 8, 1, T.GLASS).rect(44, 25, 1, 3, T.CONCRETE).rect(51, 25, 1, 3, T.CONCRETE);
  b.crate(9, 'laser').crate(86, 'bazooka').crate(37, 'shield', 18).cap(22, 23).cap(72, 23).cap(58, 18);
  // A wipe should not force the crew back through the crane and fuel tank.
  b.crane(29, 28, 16, 12, 9).crane(67, 28, 16, -11, 9).tank(12, 28).cp(35, 28);
  return b;
}
function m31(): Builder {
  const b = B(150, 46, 131, T.CONCRETE, T.STEEL);
  b.land([[0, 32], [150, 32]], { depth: 3 }).base(8).rect(0, 0, 2, 32, T.BEDROCK).rect(148, 0, 2, 32, T.BEDROCK);
  b.begin(5).sign(8, 'Executive floor. Wipe your feet.').foe('enforcer', 18).house(24, 32, 14, 2, { wall: T.GLASS, floor: T.CONCRETE, foe: ['enforcer', 'consultant'] }).foe('enforcer', 44).prop('laser', 40, 32, { h: 200, n: 140 }).cap(33, 28);
  b.foe('payloader', 54).cage(62, undefined, T.GLASS).crate(58, 'mech').cp(70).crate(74, 'ammo');
  b.plank(92, 26, 10).plank(116, 26, 10).plank(104, 21, 10).cap(96, 26).cap(121, 26).crate(109, 'overtime', 21).foe('slate', 110, 32).end(142); b.goal = 'boss';
  b.crane(48, 32, 11, 6, 6).crane(88, 32, 17, 14, 12).crane(130, 32, 17, -14, 12);
  return b;
}
function m32(): Builder {
  const b = B(88, 118, 132, T.CONCRETE, T.STEEL);
  const f = 104;
  b.rect(0, f, 88, 14, T.CONCRETE).base(9).rect(0, 0, 2, 118, T.BEDROCK).rect(86, 0, 2, 118, T.BEDROCK).back(2, 14, 84, 90, 9);
  b.begin(6, f).plank(14, 98, 10).plank(64, 98, 10).plank(28, 93, 10).plank(50, 93, 10).crate(10, 'bazooka', f).crate(78, 'laser', f).crate(33, 'shield', 93).crate(55, 'overtime', 93).cap(18, 98).cap(69, 98).cap(44, f);
  // Save a defeated Monolith even if the crew wipes before the first escape ledge.
  b.cp(28, f).foe('monolith', 48, 96);
  b.rect(57, 87, 1, 15, T.BEDROCK); // A hanging column stays climbable after the fight wrecks the ladder.
  // The way out: a zigzag of ledges to the roof.
  let y = 86;
  for (let i = 0; y > 20; i++, y -= 7) { const L = i % 2 === 0; b.rect(L ? 2 : 30, y, 56, 1, i < 3 ? T.BEDROCK : i % 3 === 2 ? T.GRATE : T.CONCRETE).rect(L ? 57 : 31, y, 1, 5, T.BEDROCK); b.set(L ? 2 : 85, y, T.BEDROCK).ladder(L ? 56 : 32, y, i ? y + 6 : f - 1); if (i % 2) b.crate(L ? 20 : 66, '', y); if (i === 4 || i === 7) b.cp(44, y); b.foe(i % 3 === 0 ? 'enforcer' : i % 3 === 1 ? 'exo' : 'drone', L ? 24 : 62, y - (i % 3 === 2 ? 3 : 0)); }
  b.rect(20, 18, 48, 1, T.CONCRETE).set(20, 18, T.BEDROCK).set(67, 18, T.BEDROCK).end(44, 18); b.goal = 'boss'; b.after = { k: 'lava', d: 'up', at: 118, v: 0.36 };
  // Last turn. The ladder carries on to the roof. If it breaks, the wall on its closed side still climbs.
  b.rect(FINAL_CLIMB - 1, 18, 1, 5, T.BEDROCK).ladder(FINAL_CLIMB, 17, 22);
  b.load(39, 91).load(52, 91);
  return b;
}

/** Temps per member of staff. Boss arenas stay clear, chases stay quick. */
const CROWD = [0, 0.8, 1.3, 1.2, 1.2, 0.6, 0, 1.4, 1, 1.3, 0, 0, 1.5, 1.3, 1, 1.2, 0, 1.3, 0.6, 0.8, 1.1, 0, 1, 0.5, 1, 0.6, 0, 1.2, 0.4, 1, 0, 0, 0];
export const LEVELS: (() => Builder)[] = [hub, m1, m2, m3, m4, m5, m6, m7, m8, m9, m10, m11, m12, m13, m14, m15, m16, m17, m18, m19, m20, m21, m22, m23, m24, m25, m26, m27, m28, m29, m30, m31, m32,...DOCKLANDS,...LINE].map((f, i) => () => CROWD[i] ? f().crowd(CROWD[i], i > 3) : f());
