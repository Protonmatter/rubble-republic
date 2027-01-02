// Render the six-panel GitHub figures from the same v1 model used by Archify Studio.
import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const here = (file) => new URL(file, import.meta.url);
const read = (file) => readFileSync(here(file), 'utf8').replaceAll('\r\n', '\n');
const atlas = JSON.parse(read('./atlas-model.json'));
const sources = new Map(atlas.sources.map(({ id, path }) => [id, read('../../' + path).split('\n')]));
const check = process.argv.includes('--check');
const refresh = process.argv.includes('--refresh');
assert(!check || !refresh, 'Choose --check or --refresh');
const escape = (s) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const number = (i) => String(i + 1).padStart(2, '0');
const ink = '#211d34', teal = '#006763', ochre = '#984418';
const color = (item) => item.status === 'documented' ? ochre : teal;

// Keep a single node or edge on each line so moved source ranges have a small diff.
function format(value, level = 0) {
  const pad = '  '.repeat(level);
  if (Array.isArray(value) && value.length && typeof value[0] === 'object') {
    return '[\n' + value.map(v => pad + '  ' + format(v, level + 1)).join(',\n') + '\n' + pad + ']';
  }
  if (value !== atlas && !value?.nodes) return JSON.stringify(value);
  const rows = Object.entries(value).map(([k, v]) => pad + '  ' + JSON.stringify(k) + ': ' + format(v, level + 1));
  return '{\n' + rows.join(',\n') + '\n' + pad + '}';
}

function evidence(ref, name) {
  const { line, end_line = line, source, anchor, before = 0 } = ref;
  const lines = sources.get(source), where = name + ' in ' + source;
  assert(lines && anchor && [line, end_line, before].every(Number.isSafeInteger) &&
    line > 0 && before >= 0 && line + before <= end_line, 'Invalid citation for ' + where);
  const matches = lines.flatMap((s, i) => s.includes(anchor) ? [i + 1] : []);
  assert.equal(matches.length, 1, 'Choose a unique source anchor for ' + where + ' (' + anchor + ')');
  const first = matches[0] - before, last = first + end_line - line;
  assert(first > 0 && last <= lines.length, 'Review the cited range for ' + where);
  if (!refresh) assert.equal(first, line, 'Moved evidence for ' + where + '. Review and run node docs/archify/render.mjs --refresh');
  ref.line = first;
  if (ref.end_line !== undefined) ref.end_line = last;
}

function validate(route) {
  assert.match(route.id, /^[a-z][a-z0-9-]*$/);
  const cells = new Set();
  for (const n of route.nodes) {
    assert([44, 452, 860].includes(n.x) && [108, 330].includes(n.y) && n.width === 252 && n.height === 108);
    cells.add(n.x + ',' + n.y);
  }
  assert.equal(cells.size, 6);
  assert.equal(route.nodes.length, 6);
  const items = [...route.nodes, ...route.edges];
  assert.equal(new Set(items.map(item => item.id)).size, items.length);
  for (const item of items) {
    assert(['static', 'documented'].includes(item.status) && item.sources.length);
    for (const ref of item.sources) evidence(ref, route.id + '/' + item.id);
  }
}

function draw(route, index) {
  validate(route);
  const svg = [
    '<svg xmlns="http://www.w3.org/2000/svg" width="1156" height="492" viewBox="0 0 1156 492" role="img" aria-labelledby="title desc">',
    `<title id="title">${escape(route.title)}</title><desc id="desc">${escape(route.summary)}</desc>`,
    `<rect width="1156" height="492" fill="#f9f6ed"/><path fill="${ink}" d="M0 0h1156v84H0z"/>`,
    '<path fill="#ffad39" d="M44 21h12v12H44zM61 21h12v12H61zM78 21h12v12H78z"/>',
    '<g font-family="Arial, DejaVu Sans, sans-serif">',
  ];
  function text(x, y, size, fill, value, bold = false, center = false) {
    svg.push(`<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" font-weight="${bold ? 700 : 400}" text-anchor="${center ? 'middle' : 'start'}">${escape(value)}</text>`);
  }
  text(104, 32, 14, '#ffcb7c', 'RUBBLE REPUBLIC   /   ' + route.group, true);
  text(44, 65, 26, 'white', route.title, true);
  text(1045, 52, 19, 'white', number(index) + ' / ' + number(atlas.routes.length - 1), true);
  route.nodes.forEach((n, i) => {
    const { x, y } = n, c = color(n);
    svg.push(`<g transform="translate(${x} ${y})"><title>${escape(n.detail)}</title>`,
      `<rect width="252" height="108" rx="6" fill="white" stroke="${ink}" stroke-width="2"/>`,
      `<rect x="16" y="13" width="31" height="21" rx="3" fill="${c}"/>`);
    text(31.5, 29, 14, 'white', number(i), true, true);
    text(56, 29, 13, c, n.kind.toUpperCase(), true);
    text(16, 63, 21, ink, n.label, true);
    text(16, 89, 16, '#4e4b60', n.sublabel);
    svg.push('</g>');
  });
  const nodes = new Map(route.nodes.map(n => [n.id, n]));
  for (const e of route.edges) {
    const a = nodes.get(e.from), b = nodes.get(e.to);
    assert(a && b && Math.abs(a.x - b.x) / 408 + Math.abs(a.y - b.y) / 222 === 1, 'Connect neighboring panels only');
    const cx = (a.x + b.x) / 2 + 126, cy = (a.y + b.y) / 2 + 54;
    const vertical = a.x === b.x, span = vertical ? 55 : 76, c = color(e);
    const angle = vertical ? (a.y < b.y ? 90 : -90) : (a.x < b.x ? 0 : 180);
    svg.push(`<g transform="translate(${cx} ${cy})"><title>${escape(e.detail)}</title>`,
      `<g transform="rotate(${angle})"><path d="M-${span} 0H${span - 10}" stroke="${c}" stroke-width="3"/>`,
      `<path d="M${span} 0l-14 -7v14z" fill="${c}"/></g>`);
    text(vertical ? 14 : 0, -10, 15, ink, e.label, true, !vertical);
    if (e.transport) {
      const { mechanism, port } = e.transport;
      text(vertical ? 14 : 0, 23, 14, c, mechanism + (port ? ' :' + port : ''), false, !vertical);
    }
    svg.push('</g>');
  }
  text(44, 474, 14, teal, 'SOURCE REVIEW', true);
  if (route.nodes.some(n => n.status === 'documented')) text(217, 474, 14, ochre, 'PROPOSED DEPLOYMENT', true);
  text(923, 474, 14, ink, 'ARCHIFY   /   SYSTEM MAP', true);
  return [...svg, '</g>', '</svg>', ''].join('\n');
}

assert.equal(atlas.schemaVersion, 1);
assert.equal(sources.size, atlas.sources.length);
assert.equal(new Set(atlas.routes.map(r => r.id)).size, atlas.routes.length);
const figures = atlas.routes.map(draw);
if (refresh) writeFileSync(here('atlas-model.json'), format(atlas) + '\n');
atlas.routes.forEach((route, i) => {
  const file = route.id + '.svg', svg = figures[i];
  if (check) assert(read(file) === svg, file + ' is stale. Run node docs/archify/render.mjs');
  else writeFileSync(here(file), svg);
});
console.log(atlas.routes.length, 'diagrams,', sources.size, 'source files');
