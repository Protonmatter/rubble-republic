// Bundles client, server and Electron shell into dist/, plus a single-file web build.
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
const root = fileURLToPath(new URL('..', import.meta.url)), d = root + 'dist/'; rmSync(d, { recursive: true, force: true }); for (const p of ['web/assets', 'server', 'electron']) mkdirSync(d + p, { recursive: true });
// Preserve the bundled WebSocket implementation's notice in both server entry points.
const wsNotice = { js: '/*! ws\n' + readFileSync(root + 'node_modules/ws/LICENSE', 'utf8') + '\n*/' };
const base = { bundle: true, minify: true, target: 'es2022', logLevel: 'warning' as const, legalComments: 'none' as const };
await build({ ...base, entryPoints: [root + 'src/client/main.ts'], outfile: d + 'web/game.js', format: 'iife', sourcemap: false });
await build({ ...base, footer: wsNotice, entryPoints: [root + 'src/server/main.ts'], outfile: d + 'server/server.mjs', format: 'esm', platform: 'node', banner: { js: "import{createRequire}from'node:module';const require=createRequire(import.meta.url);" } });
await build({ ...base, footer: wsNotice, entryPoints: [root + 'electron/main.ts'], outfile: d + 'electron/main.cjs', format: 'cjs', platform: 'node', external: ['electron'], define: { 'import.meta.url': '"file:///"' } });
await build({ ...base, entryPoints: [root + 'electron/preload.ts'], outfile: d + 'electron/preload.cjs', format: 'cjs', platform: 'node', external: ['electron'] });
for (const f of ['index.html', 'style.css']) cpSync(root + 'src/client/' + f, d + 'web/' + f);
const A = readdirSync(root + 'assets').filter((f) => /\.(png|webp|json|ttf|mp3)$/.test(f)); for (const f of A) cpSync(root + 'assets/' + f, d + 'web/assets/' + f);
// One HTML file with everything inlined. Solo and same-screen play work anywhere. Online play needs a reachable server.
const mime: Record<string, string> = { png: 'image/png', webp: 'image/webp', json: 'application/json', ttf: 'font/ttf', mp3: 'audio/mpeg' }, uri = (f: string) => `data:${mime[f.split('.').pop()!]};base64,${readFileSync(root + 'assets/' + f).toString('base64')}`;
const js = readFileSync(d + 'web/game.js', 'utf8').replace(/<\/script/gi, '<\\/script'), css = readFileSync(root + 'src/client/style.css', 'utf8').replace('url(assets/rubble.ttf)', `url(${uri('rubble.ttf')})`), map = JSON.stringify(Object.fromEntries(A.filter((f) => !['rubble.ttf', 'icon.png'].includes(f)).map((f) => [f, uri(f)])));
const html = readFileSync(root + 'src/client/index.html', 'utf8').replace(/<meta http-equiv[^>]+>\n/, '').replace('<link rel="icon" href="assets/icon.png">\n', '').replace('<link rel="stylesheet" href="style.css">', () => `<style>${css}</style>`).replace('<script src="game.js"></script>', () => `<script>window.RR_ASSETS=${map}</script>\n<script>${js}</script>`);
writeFileSync(d + 'rubble-republic.html', html);
console.log(`dist ready. Single file ${(html.length / 1048576).toFixed(2)} MB`);
