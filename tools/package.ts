// Desktop packages for macOS, Windows and Linux, arm64 and x64. Usage: node tools/package.ts [mac|win|linux[-arm64|-x64]]...
import { packager } from '@electron/packager';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PNG } from 'pngjs';
const root = fileURLToPath(new URL('..', import.meta.url)), pkg = JSON.parse(readFileSync(root + 'package.json', 'utf8')), out = root + 'release/', tmp = out + '.work/', stage = tmp + 'app';
const all = ['mac-arm64', 'mac-x64', 'win-arm64', 'win-x64', 'linux-arm64', 'linux-x64'], want = process.argv.slice(2), list = want.length ? all.filter((t) => want.some((w) => t === w || t.startsWith(w + '-'))) : all;
if (!existsSync(root + 'dist/electron/main.cjs')) throw new Error('Run "npm run build" first.');
rmSync(tmp, { recursive: true, force: true }); mkdirSync(stage, { recursive: true });
cpSync(root + 'dist/web', stage + '/dist/web', { recursive: true }); cpSync(root + 'dist/electron', stage + '/dist/electron', { recursive: true });
writeFileSync(stage + '/package.json', JSON.stringify({ name: pkg.name, productName: pkg.productName, version: pkg.version, description: pkg.description, author: pkg.author, main: pkg.main }));
// Icons: whole-number scaling keeps the pixels square. ICO and ICNS are both simple containers around PNG data.
const src = PNG.sync.read(readFileSync(root + 'assets/icon.png'));
const scaled = (n: number): Buffer => { const p = new PNG({ width: n, height: n }); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const s = (Math.floor(((y + 0.5) * src.height) / n) * src.width + Math.floor(((x + 0.5) * src.width) / n)) * 4; src.data.copy(p.data, (y * n + x) * 4, s, s + 4); } return PNG.sync.write(p); };
const ico = [16, 32, 48, 64, 128, 256].map((n) => [n, scaled(n)] as const), head = Buffer.alloc(6 + ico.length * 16); head.writeUInt16LE(1, 2); head.writeUInt16LE(ico.length, 4);
let at = head.length; ico.forEach(([n, d], i) => { const o = 6 + i * 16; head[o] = head[o + 1] = n & 255; head.writeUInt16LE(1, o + 4); head.writeUInt16LE(32, o + 6); head.writeUInt32LE(d.length, o + 8); head.writeUInt32LE(at, o + 12); at += d.length; });
writeFileSync(tmp + 'icon.ico', Buffer.concat([head, ...ico.map(([, d]) => d)]));
const icns = ([['ic07', 128], ['ic08', 256], ['ic09', 512], ['ic10', 1024]] as const).map(([k, n]) => { const d = scaled(n), h = Buffer.alloc(8); h.write(k, 0, 'latin1'); h.writeUInt32BE(d.length + 8, 4); return Buffer.concat([h, d]); }), ih = Buffer.alloc(8); ih.write('icns', 0, 'latin1'); ih.writeUInt32BE(8 + icns.reduce((a, b) => a + b.length, 0), 4); writeFileSync(tmp + 'icon.icns', Buffer.concat([ih, ...icns]));
const run = (c: string, a: string[], cwd = tmp) => execFileSync(c, a, { cwd, stdio: ['ignore', 'ignore', 'inherit'] });
const has = (c: string) => { try { execFileSync(c, ['--version'], { stdio: 'ignore' }); return true; } catch { return false; } };
for (const t of list) {
  const [os, arch] = t.split('-') as ['mac' | 'win' | 'linux', 'arm64' | 'x64'], platform = ({ mac: 'darwin', win: 'win32', linux: 'linux' } as const)[os];
  const [dir] = await packager({ dir: stage, out: tmp, name: pkg.productName, executableName: os === 'linux' ? pkg.name : pkg.productName, platform, arch, electronVersion: JSON.parse(readFileSync(root + 'node_modules/electron/package.json', 'utf8')).version, appVersion: pkg.version, appBundleId: 'com.protonmatter.rubblerepublic', appCategoryType: 'public.app-category.action-games', icon: tmp + (os === 'mac' ? 'icon.icns' : 'icon.ico'), overwrite: true, asar: true, prune: false, quiet: true, extendInfo: { NSLocalNetworkUsageDescription: 'Rubble Republic uses your network so friends can join your lobby.' }, win32metadata: { CompanyName: pkg.author, FileDescription: pkg.productName } });
  let sign = '';
  if (os === 'mac') { // Changing the bundle breaks Electron's own signature, and Apple silicon refuses unsigned code. Ad hoc signing repairs that.
    const app = join(dir, `${pkg.productName}.app`);
    if (process.platform === 'darwin') { run('codesign', ['--force', '--deep', '--sign', '-', app]); run('codesign', ['--verify', '--deep', '--strict', app]); sign = 'ad hoc signed'; }
    else if (has(process.env.RCODESIGN ?? 'rcodesign')) { execFileSync(process.env.RCODESIGN ?? 'rcodesign', ['sign', app], { stdio: 'pipe' }); sign = 'ad hoc signed'; } else sign = 'NOT SIGNED: needs codesign or rcodesign';
  }
  const base = `RubbleRepublic-${pkg.version}-${t}`, file = out + base + (os === 'linux' ? '.tar.gz' : '.zip'); rmSync(file, { force: true });
  if (os === 'linux') run('tar', ['-czf', file, '--transform', `s,^\\.,${base},`, '-C', dir, '.']); else if (os === 'mac') run('zip', ['-qry', file, `${pkg.productName}.app`], dir); else if (process.platform === 'win32') run('powershell', ['-NoProfile', '-Command', `Compress-Archive -Path '${dir}\\*' -DestinationPath '${file}'`]); else run('zip', ['-qr', file, '.'], dir);
  console.log(t.padEnd(12), (statSync(file).size / 1048576).toFixed(0) + ' MB', sign);
  if (!process.env.KEEP) rmSync(dir, { recursive: true, force: true });
}
if (!process.env.KEEP) rmSync(tmp, { recursive: true, force: true });
