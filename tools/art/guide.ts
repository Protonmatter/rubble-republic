// Offline art proofs for review or printing. Only use production assets. The
// unlocked catalogue is separate from the player's collectible gallery.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { plates, portraits, biographies, bosses, intel } from '../../src/client/field-guide.ts';
import { HERO, HEROES } from '../../src/content/heroes.ts';
import { ENEMIES } from '../../src/content/enemies.ts';
import { WEAPONS } from '../../src/content/weapons.ts';

const ids = [...HEROES, ...bosses].map((q) => q.id);
const name = (id: string) => HERO[id]?.name ?? ENEMIES[id].name;
const file = (n: string) => readFileSync(new URL('../../assets/' + n, import.meta.url));
const atlas = JSON.parse(file('atlas.json').toString());
const sprite = (key: string) => {
  const [x, y, w, h] = atlas[key];
  return `<canvas data-x="${x}" data-y="${y}" width="${w}" height="${h}"></canvas>`;
};

function card(id: string, i: number) {
  const hero = HERO[id],
    e = ENEMIES[id],
    tile = portraits.get(id)!;
  const record = bosses.find((b) => b.id === id);
  const tag = hero ? hero.title : 'Site ' + record!.mission + ' / Boss intel';
  const pin = sprite((hero ? 'p/' : 'pin/') + id);
  const poses = hero
    ? [0, 3, 13].map((n) => sprite('h/' + id + '/' + n))
    : [0, 2].map((n) => sprite('b/' + id + '/' + n));
  const gear = hero
    ? [WEAPONS[hero.weapon].name, hero.specName, hero.pasName]
    : e.attacks!.map((phase, i) => 'Phase ' + (i + 1) + ' &nbsp; ' + phase.join(' / '));
  return `<article>
    <div class="print" style="--image:var(--p${Math.floor(tile / 6)});--crop:${tile>=30?'200% 100%':'300% 200%'};background-position:${tile>=30?(tile%2)*100:(tile%3)*50}% ${tile>=30?0:(Math.floor(tile/3)%2)*100}%">
      <header>RUBBLE REPUBLIC &nbsp; / &nbsp; ${String(i + 1).padStart(2, '0')}</header>
      <footer><h1 style="font-size:${Math.min(6.6, 69 / name(id).length)}cqw">${name(id)}</h1><b>${tag}</b></footer>
    </div>
    <aside>
      <div class="pin">${pin}</div><b>${hero ? 'Union crew' : 'Management'}</b><h2>“${hero?.quote ?? e.intro}”</h2>
      <p>${hero ? biographies[id] : intel[id]}</p>
      <div class="kit">${gear.join('<br>')}</div>
      <div class="poses ${hero ? 'crew' : 'boss'}">${poses.join('')}</div>
      <b>${hero ? 'Idle &nbsp; / &nbsp; Stride &nbsp; / &nbsp; Victory' : 'Idle &nbsp; / &nbsp; Attack warning'}</b>
    </aside></article>`;
}

const html = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Rubble Republic · Field guide</title>
<style>
:root{${plates.map((_, i) => `--p${i}:url(data:image/webp;base64,${file('sheet' + i + '.webp').toString('base64')});`).join('')}}
*{box-sizing:border-box}
body{background:#131323;margin:0;color:#ffeac6;font-family:Arial,sans-serif}
main{width:min(96vw,141vh,1280px);margin:3vh auto;container-type:inline-size}
nav{display:flex;gap:8px;margin-bottom:12px}
button,select{background:#ffb63b;color:#231829;padding:10px 16px;border:0;font:bold 15px monospace;cursor:pointer}
select{flex:1;min-width:0;background:#20364a;color:#fff4da}
article{display:grid;grid-template-columns:53% 47%;border:.3cqw solid #ffb540;aspect-ratio:1.54;overflow:hidden}
article[hidden]{display:none}
.print{overflow:hidden;display:flex;flex-direction:column;justify-content:space-between;position:relative}
.print:before{content:'';position:absolute;height:102%;aspect-ratio:1;left:50%;top:-1%;transform:translateX(-50%);background-image:var(--image);background-size:var(--crop);background-position:inherit;clip-path:inset(.8%)}
header{position:relative;font:bold 1.55cqw monospace;background:#20152c;padding:1cqw 1.5cqw;align-self:flex-start;margin:2cqw}
footer{background:linear-gradient(transparent,#140f21ee 47%);padding:13cqw 2cqw 3cqw;position:relative}
h1{margin:0 0 1cqw;font-weight:1000;letter-spacing:-.05em;line-height:1;text-transform:uppercase}
aside{position:relative;background:linear-gradient(#20506355 1px,transparent 1px),linear-gradient(90deg,#20506355 1px,transparent 1px),#092434;background-size:2cqw 2cqw;padding:3.5cqw 3cqw 2cqw 4.5cqw}
aside:before{content:'';position:absolute;inset:0 auto 0 0;width:1.5cqw;background:repeating-linear-gradient(-45deg,#ffb540 0 1cqw,#171322 1cqw 2cqw)}
b{font:bold 1.6cqw monospace;text-transform:uppercase;letter-spacing:.06em;color:#ffb540}
h2{font-size:2.8cqw;line-height:1.08;font-style:italic;margin:1.2cqw 0}
p{clear:both;font-size:2.1cqw;line-height:1.35;min-height:12cqw;padding-top:1.5cqw;margin:1cqw 0}
.kit{border-block:1px solid #ffdc8c9c;padding:1.15cqw 0;font:1.43cqw/1.45 monospace;min-height:9.2cqw;color:#9beddf}
.pin{float:right;width:10cqw;height:10cqw;display:grid;place-items:center;border-radius:50%;background:#f5a138;outline:.35cqw solid #ffedbe;overflow:hidden;margin:0 .4cqw 1.3cqw 1cqw}
canvas{image-rendering:pixelated;width:100%}
.pin canvas{width:92%}
.poses{height:19cqw;display:flex;align-items:end;justify-content:space-evenly;margin-bottom:1.4cqw}
.poses.crew canvas{width:34%}.poses.boss canvas{width:50%}
@media print{
@page{size:landscape;margin:5mm}
*{print-color-adjust:exact}
nav{display:none}main{width:100%;margin:0}
article,article[hidden]{display:grid;break-after:page;break-inside:avoid}
}
</style>
<main><nav><button id="prev" aria-label="Previous">←</button><select aria-label="Choose profile">${ids.map((id, i) => `<option>${i + 1} / ${name(id)}</option>`).join('')}</select><button id="next" aria-label="Next">→</button></nav>
${ids.map(card).join('')}</main>
<script>
const cards=[...document.querySelectorAll('article')], pick=document.querySelector('select');
function turn(n){pick.selectedIndex=(n+cards.length)%cards.length;cards.forEach((c,i)=>c.hidden=i!==pick.selectedIndex)}
turn(0);
document.querySelector('#next').onclick=()=>turn(pick.selectedIndex+1);
document.querySelector('#prev').onclick=()=>turn(pick.selectedIndex-1);
pick.onchange=()=>turn(pick.selectedIndex);
document.onkeydown=e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();turn(pick.selectedIndex+(e.key==='ArrowLeft'?-1:1))}};
const atlas=new Image();
atlas.onload=()=>document.querySelectorAll('canvas').forEach(c=>c.getContext('2d').drawImage(atlas,+c.dataset.x,+c.dataset.y,c.width,c.height,0,0,c.width,c.height));
atlas.src='data:image/png;base64,${file('atlas.png').toString('base64')}';
</script></html>`;
const out = new URL('../../dist/', import.meta.url);
mkdirSync(out, { recursive: true });
writeFileSync(new URL('field-guide.html', out), html);
