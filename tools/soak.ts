// Four independently driven clients against the production WebSocket relay.
// Default 30 minutes at 60 Hz. --hz=180 accelerates pacing, keeping simulation ticks unchanged.
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { setTimeout as sleep } from 'node:timers/promises';
import { WebSocket } from 'ws';
import { startServer } from '../src/server/server.ts';
import { NetSession, localParticipants } from '../src/net/session.ts';
import { newGame, applyCmd, loadMission } from '../src/sim/step.ts';
import { B } from '../src/sim/state.ts';
import { newBot, botInput } from '../src/bot/bot.ts';
import { readProfile } from '../src/client/profile.ts';
import { award } from '../src/client/progress.ts';
import { arg } from './trial.ts';

const hz = arg('hz', 60),
  target = arg('ticks', 108000);
assert.ok(hz > 0 && hz <= 200 && target >= 3600);
const server = await startServer({ host: '127.0.0.1', port: 0, quiet: true });
const started = performance.now();
let snapshots = 0,
  resyncs = 0,
  chats = 0,
  comparisons = 0,
  clears = 0,
  departed = false,
  rejoined = false;
const hashes = new Map<number, number>(),
  joins: number[] = [],
  failures: string[] = [];
async function peer(id: number, code = '') {
  const ws = new WebSocket('ws://127.0.0.1:' + server.port);
  await once(ws, 'open');
  const profile = readProfile({ v: 1, cleared: id === 0 ? [1, 7] : id === 2 ? [4] : [] });
  const state = newGame(74, { diff: 1, lock: false, lives: 9 }, profile.cleared);
  if (!code) {
    applyCmd(state, { c: 'join', slot: 0, hero: 'ton' });
    loadMission(state, 1);
  }
  const joinedAt = performance.now();
  const net = new NetSession(
    {
      send(data) {
        if (typeof data === 'string') {
          const m = JSON.parse(data);
          if (m.t === 'hash') {
            if (hashes.has(m.tick)) {
              assert.equal(hashes.get(m.tick), m.h, 'confirmed tick ' + m.tick);
              comparisons++;
            }
            hashes.set(m.tick, m.h);
          }
        }
        ws.send(data);
      },
      close() {
        ws.close();
      },
    },
    state,
    { onChat: () => chats++, onErr: (m) => failures.push(m) },
  );
  ws.on('message', (raw, binary) => {
    if (!binary) {
      const m = JSON.parse(raw.toString());
      if (m.t === 'snap') {
        snapshots++;
        if (m.resync) resyncs++;
        else joins.push(Math.round(performance.now() - joinedAt));
      }
    }
    net.receive(binary ? new Uint8Array(raw as Buffer) : raw.toString());
  });
  if (code) net.join('Seat' + id, code, '', 'mags', 0);
  else net.create('Lead', 'soak', false, '');
  return { net, ws, profile, id, ai: newBot(id + 12), last: -1, wins: 0 };
}
const peers = [await peer(0)];
let next = performance.now(),
  logAt = 6000,
  stage = 0,
  lastWin = -1;
const jobs = [1, 2]; // Repeat unlocked missions on the mixed-history save.
try {
  for (;;) {
    const lead = peers[0].net;
    const t = lead.rb.s.tick;
    if (t >= target) break;
    assert.ok(performance.now() - started < Math.max(180000, (target / Math.min(hz, 60)) * 2000), 'stalled');
    if (!departed && peers.length < 4 && t >= peers.length * 90) peers.push(await peer(peers.length, lead.code));
    if (!chats && t >= 600 && t < 610) lead.chat('Ready');
    if (!departed && t > target / 2) {
      departed = true;
      peers.shift()!.net.close();
    } else if (departed && !rejoined && t > target / 2 + 180) {
      assert.equal(lead.host, 1);
      peers.push(await peer(4, lead.code));
      rejoined = true;
    }
    for (const p of peers) {
      const n = p.net,
        s = n.rb.s;
      assert.ok(p.ws.readyState === WebSocket.OPEN);
      if (!n.live || !n.slots.length || !s.players[n.slot]?.on) {
        n.update([0]);
        continue;
      }
      const input =
        s.phase === 'cut'
          ? B.SKIP
          : s.phase !== 'play'
            ? 0
            : t > 300 && t < 540 && p.id === 3
              ? B.L
              : botInput(s, n.slot, p.ai);
      n.update([input]);
      if (n.rb.s.phase === 'won') {
        const confirmed = n.rb.confirmedState();
        if (confirmed.phase === 'won' && confirmed.result && p.last !== confirmed.result.tick) {
          const seats = localParticipants(n, confirmed);
          const eligible = confirmed.result.crew.some((p) => !p.bot && p.slot === n.slot && p.joined === n.joinedTick);
          const credited = award(p.profile, confirmed.result, seats);
          assert.equal(credited, eligible, 'eligibility for peer ' + p.id);
          if (credited) {
            clears++;
            p.wins++;
            assert.ok(p.profile.cleared.includes(confirmed.mission));
            assert.ok(!p.id || !p.profile.cleared.includes(7), 'host history leaked');
          }
          p.last = confirmed.result.tick;
        }
      }
    }
    if (t - lastWin > 180 && lead.rb.s.phase === 'won' && lead.rb.s.pt > 90) {
      lastWin = t;
      lead.command({ c: 'go', m: jobs[++stage % jobs.length] });
    }
    if (t >= logAt) {
      console.log({ t, comparisons, clears, heapMiB: Math.round(process.memoryUsage().heapUsed / 1048576) });
      logAt += 6000;
    }
    next = Math.max(next + 1000 / hz, performance.now() - 30);
    await sleep(Math.max(1, next - performance.now()));
  }
  console.log({
    target,
    hz,
    seconds: (performance.now() - started) / 1000,
    snapshots,
    resyncs,
    joins,
    chats,
    comparisons,
    clears,
    rejoined,
    wins: peers.map((p) => p.wins),
    failures,
  });
  assert.ok(rejoined && snapshots >= 4 && chats >= 3 && clears > 0 && comparisons > 50);
  if (target >= 108000)
    assert.ok(
      peers.every((p) => p.wins > 0),
      'every returning participant earned a clear',
    );
  assert.equal(resyncs, 0);
  assert.deepEqual(failures, []);
} finally {
  for (const p of peers) p.net.close();
  await server.close();
}
