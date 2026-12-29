# Builds assets/rubble.ttf from the 5 by 7 glyph data, so menus match the canvas font. Needs fonttools.
import re, pathlib
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
root = pathlib.Path(__file__).resolve().parents[2]
data = re.search(r"const F = '([^']+)'", (root / 'src/client/font.ts').read_text()).group(1).split(' ')
U = 100
names, cmap, glyphs, metrics = ['.notdef'], {}, {}, {}
def draw(cols):
    pen = TTGlyphPen(None)
    for x, c in enumerate(cols):
        y = 0
        while y < 8:
            if c >> y & 1:
                e = y
                while e < 8 and c >> e & 1: e += 1
                a, b, t, d = x * U, (x + 1) * U, (7 - y) * U, (7 - e) * U
                pen.moveTo((a, d)); pen.lineTo((a, t)); pen.lineTo((b, t)); pen.lineTo((b, d)); pen.closePath(); y = e
            else: y += 1
    return pen.glyph()
glyphs['.notdef'] = draw([127, 65, 65, 65, 127]); metrics['.notdef'] = (6 * U, 0)
for i, g in enumerate(data):
    n = f'g{32 + i}'; names.append(n); cmap[32 + i] = n; glyphs[n] = draw([int(g[k:k + 2], 16) for k in range(0, 10, 2)]); metrics[n] = (6 * U, 0)
fb = FontBuilder(8 * U, isTTF=True); fb.setupGlyphOrder(names); fb.setupCharacterMap(cmap); fb.setupGlyf(glyphs); fb.setupHorizontalMetrics(metrics)
fb.setupHorizontalHeader(ascent=7 * U, descent=-U); fb.setupNameTable({'familyName': 'Rubble', 'styleName': 'Regular'}); fb.setupOS2(sTypoAscender=7 * U, usWinAscent=8 * U, usWinDescent=U); fb.setupPost(); fb.font['head'].created = fb.font['head'].modified = 0
fb.font.recalcTimestamp = False
fb.save(root / 'assets/rubble.ttf'); print('assets/rubble.ttf')
