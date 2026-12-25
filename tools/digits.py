"""Cuts the numerals out of Fira Sans (SIL Open Font License) for index.html.
   python3 tools/digits.py <folder with FiraSans-Medium.ttf and -Bold.ttf>   (needs fontTools)"""
import base64, io, sys
from fontTools import subset
from fontTools.ttLib import TTFont
TEXT = '0123456789+\u2212\u00d7'
for style, weight in (("Medium", "400"), ('Bold', '700')):
    f = TTFont(f'{sys.argv[1]}/FiraSans-{style}.ttf')
    s = subset.Subsetter(subset.Options(layout_features=[], hinting=False, notdef_outline=False, name_IDs=[0, 13, 14]))
    s.populate(text=TEXT); s.subset(f)
    cm = f.getBestCmap(); w = max(f['hmtx'][cm[ord(c)]][0] for c in '0123456789')
    for c in '0123456789':      # equal widths, so counters do not jiggle
        g = cm[ord(c)]; a, l = f['hmtx'][g]; d = (w - a) // 2
        f['glyf'][g].coordinates.translate((d, 0)); f['glyf'][g].recalcBounds(f['glyf']); f['hmtx'][g] = (w, l + d)
    f.flavor = 'woff'; o = io.BytesIO(); f.save(o)
    print('@font-face{font-family:"Reign Digits";font-weight:%s;src:url(data:font/woff;base64,%s) format("woff");unicode-range:U+2B,U+30-39,U+D7,U+2212}' % (weight, base64.b64encode(o.getvalue()).decode()))
