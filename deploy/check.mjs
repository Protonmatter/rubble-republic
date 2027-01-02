// Read-only release check. Run with Node 22.18+ from outside the VM.
import assert from 'node:assert/strict';

const origin = new URL(process.argv[2] || 'about:blank');
assert(
  origin.protocol === 'https:' && origin.pathname === '/' &&
  !origin.search && !origin.hash && !origin.username && !origin.password,
  'Usage: node deploy/check.mjs https://play.example.org',
);

async function check(path, method, expected, type) {
  const response = await fetch(new URL(path, origin), {
    method, redirect: 'manual', signal: AbortSignal.timeout(10000),
  });
  assert.equal(response.status, expected, method + ' ' + path);
  if (type) {
    assert.equal(response.headers.get('content-type')?.split(';')[0], type, path);
  }
  return response;
}

const index = await check('/', 'GET', 200, 'text/html');
assert.match(await index.text(), /<title>Rubble Republic<\/title>/);
await check('/game.js', 'HEAD', 200, 'text/javascript');
await check('/style.css', 'HEAD', 200, 'text/css');
await check('/assets/atlas.png', 'HEAD', 200, 'image/png');
await check('/healthz', 'HEAD', 404);
console.log('HTTPS passed. Game assets respond and the health route is private.');

const socket = new URL(origin);
socket.protocol = 'wss:';
await new Promise((resolve, reject) => {
  const ws = new WebSocket(socket);
  const timer = setTimeout(() => finish(new Error('WSS ping timed out')), 10000);
  function finish(error) {
    clearTimeout(timer);
    ws.onclose = null;
    ws.close();
    if (error) reject(error);
    else resolve();
  }
  ws.onerror = () => finish(new Error('WSS failed. Check the certificate and WebSocket upgrade.'));
  ws.onclose = () => finish(new Error('WSS closed before the relay replied.'));
  ws.onopen = () => ws.send(JSON.stringify({ t: 'ping', c: 307 }));
  ws.onmessage = ({ data }) => {
    try {
      assert.deepEqual(JSON.parse(data), { t: 'pong', c: 307 });
      finish();
    } catch (error) {
      finish(error);
    }
  };
});
console.log('WSS passed. The relay replied without creating a room.');
