// Convert the two reviewed Markdown chapters and deploy files into one script-free release asset.
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import { marked } from 'marked';
import { PROTOCOL } from '../src/net/protocol.ts';

const base = 'https://github.com/Protonmatter/rubble-republic/blob/main/';
const read = (name:string) => readFileSync(name, 'utf8');
const data = (name:string, type:string) => 'data:' + type + ';base64,' + readFileSync(name).toString('base64');
const escape = (v:string) => v.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const opsFiles = ['compose.yaml', 'Caddyfile', 'check.mjs', 'test-stack.sh'];
const slug = (s:string) => s.toLowerCase().replace(/[^a-z0-9 -]/g,'').trim().replace(/ +/g, '-');
const nav: string[] = [];

function chapter(name: string, operator: boolean): string {
  const text = read('docs/' + name + '.md').replace(/^# .*\r?\n\r?\n.*\r?\n/, '');
  const html = marked.parse(text, { async: false });
  return html.replace(/<h([23])>(.*?)<\/h\1>/g, (_, level:string, label:string) => {
    const id = slug(label);
    if (level === '2' && !operator) nav.push(`<a href="#${id}">${label}</a>`);
    return `<h${level} id="${id}">${label}</h${level}>`;
  }).replace(/href="([^"]+)"/g, (_, link:string) => {
    if (/^(https:\/\/|#)/.test(link)) return `href="${link}"`;
    if (link === 'hosting.md') return 'href="#operators"';
    if (link.startsWith('play-together.md')) return 'href="' + (link.split('.md')[1] || '#top') + '"';
    if (link.startsWith('../deploy/')) return 'href="#' + slug(link.slice(10)) + '"';
    const target = link.startsWith('../') ? link.slice(3) : 'docs/' + link;
    read(target.split('#')[0]);
    return `href="${base}${target}"`;
  }).replace('<table>\n<thead>\n<tr>\n<th>Action</th>', '<table class="mapping">\n<thead>\n<tr>\n<th>Action</th>')
    .replace('src="archify/hosting.svg"', () => 'src="' + data('docs/archify/hosting.svg','image/svg+xml') + '"');
}
const players = chapter('play-together', false);
const hosting = chapter('hosting', true);
const references = opsFiles.map(name => `<details id="${slug(name)}"><summary>deploy/${name}</summary><pre>${escape(read('deploy/' + name))}</pre></details>`).join('');
const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; font-src data:; base-uri 'none'; form-action 'none'">
<title>Play together · Rubble Republic</title>
<link rel="icon" href="${data('assets/icon.png','image/png')}">
<style>
@font-face{font-family:Rubble;src:url(${data('assets/rubble.ttf','font/ttf')})}
${read('tools/guide.css')}
header{background-image:linear-gradient(90deg,#211b33 0%,#211b33 max(32%,100% - 450px),#211b33cc 62%,#211b3300 96%),url(${data('assets/bg-hub-2.png','image/png')}),url(${data('assets/bg-hub-0.png','image/png')})}
</style></head>
<body id="top">
<header><div><span>Rubble Republic</span><h1>Play together</h1>
<p>1–4 players &nbsp; / &nbsp; Local and online &nbsp; / &nbsp; Protocol ${PROTOCOL}</p></div></header>
<div class="page">
<nav aria-label="Guide contents"><strong>Field guide</strong><a href="#top">Quick start</a>${nav.join('')}<a href="#operators">Server operators</a></nav>
<main><article>${players}</article>
<article id="operators"><span>Server operators</span><h2>Run a multiplayer relay</h2>
<p><a href="#choose-a-host">Compare hosts</a> · <a href="#deploy-one-relay">Deploy</a> · <a href="#verify-from-two-networks">Verify</a> · <a href="#update-or-roll-back">Rollback</a></p>
${hosting}<h2>Deployment files</h2>${references}</article>
<footer>Rubble Republic &nbsp; / &nbsp; <a href="#top">Back to the guide</a></footer>
</main></div></body></html>`;
const ids = [...html.matchAll(/ id="([^"]+)"/g)].map(m => m[1]);
assert.equal(new Set(ids).size, ids.length, 'Repeated guide anchors');
for (const m of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.includes(m[1]), 'Missing guide anchor ' + m[1]);
assert.doesNotMatch(html, /<script\b|src="(?!data:)/i);
mkdirSync('dist', {recursive: true});
writeFileSync('dist/play-together.html', html);
console.log('Offline player and hosting guide built. Checked ' + ids.length + ' anchors.');
