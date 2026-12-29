// Headless entry: node dist/server/server.mjs [--port=7777] [--host=0.0.0.0] [--rooms=200]
import { fileURLToPath } from 'node:url';
import { startServer, lanAddresses } from './server.ts';
import { PORT } from '../net/protocol.ts';
const arg = (k: string, env: string): string | undefined => process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=')[1] ?? process.env[env];
const port = Number(arg('port', 'RR_PORT') ?? PORT);
const s = await startServer({ port, host: arg('host', 'RR_HOST'), maxRooms: Number(arg('rooms', 'RR_ROOMS') ?? 200), dir: fileURLToPath(new URL('../web/', import.meta.url)) });
for (const a of lanAddresses()) console.log(`  Play in a browser: http://${a}:${s.port}   Game client address: ${a}:${s.port}`);
for (const sig of ['SIGINT', 'SIGTERM'] as const) process.on(sig, () => { void s.close().then(() => process.exit(0)); setTimeout(() => process.exit(0), 1500).unref(); });
