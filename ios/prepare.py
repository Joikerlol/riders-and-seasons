#!/usr/bin/env python3
"""Copies the web game into ios/web so the app carries it whole and plays offline.
The game's own files are not changed; everything app-only is added here."""
import pathlib, re, shutil
IOS = pathlib.Path(__file__).resolve().parent; ROOT = IOS.parent; OUT = IOS / 'web'
WEB = 'https://joikerlol.github.io/riders-and-seasons/'

def once(s, a, b):
    assert s.count(a) == 1, f'expected exactly one: {a[:70]}'
    return s.replace(a, b)

HEAD = '''<style>
@font-face{font-family:"Pixelify Sans";font-weight:400 700;src:url(fonts/PixelifySans.ttf) format("truetype")}
@font-face{font-family:"Jacquard 24";src:url(fonts/Jacquard24.ttf) format("truetype")}
</style>
<script>
// Invitations point at the web game, so a friend without the app can still join. iOS shows the share sheet.
(function () {
  var share = function (o) {
    var tail = String(o.url || '').replace(/^[^?#]*/, '');
    window.webkit.messageHandlers.share.postMessage({ text: o.text || '', url: 'WEBURL' + tail });
    return Promise.resolve();
  };
  try { Object.defineProperty(navigator, 'share', { value: share, configurable: true }); } catch (e) { navigator.share = share; }
})();
</script>
'''.replace('WEBURL', WEB)
# Last in the page's styles: keep clear of the notch, the rounded corners and the home bar.
CSS = '''
#game{padding:env(safe-area-inset-top) 0 max(env(safe-area-inset-bottom) - 12px,0px)}
#title .card{padding-top:calc(env(safe-area-inset-top) + max(3vh,14px))}
#title .go{padding-bottom:calc(env(safe-area-inset-bottom) + 10px)}
#title small{font-size:12.5px}
.sheet{padding:calc(env(safe-area-inset-top) + 12px) 16px calc(env(safe-area-inset-bottom) + 12px)}
'''

page = (ROOT / 'index.html').read_text()
page, n = re.subn(r'<link rel="stylesheet" href="https://fonts\.googleapis\.com[^>]*>\n', lambda m: HEAD, page); assert n == 1
page = once(page, 'maximum-scale=1,user-scalable=no"', 'maximum-scale=1,user-scalable=no,viewport-fit=cover"')
i = page.rindex('</style>'); page = page[:i] + CSS + page[i:]
page, n = re.subn(r'(src="src/\w+\.js)\?v=\d+"', r'\1"', page); assert n == 10, n
assert 'googleapis' not in page

shutil.rmtree(OUT, ignore_errors=True); (OUT / 'src').mkdir(parents=True); (OUT / 'fonts').mkdir()
(OUT / 'index.html').write_text(page)
for f in sorted((ROOT / 'src').glob('*.js')): shutil.copy(f, OUT / 'src')
for f in sorted((IOS / 'fonts').iterdir()): shutil.copy(f, OUT / 'fonts')
print('ios/web ready:', sum(f.stat().st_size for f in OUT.rglob('*') if f.is_file()) // 1024, 'KB, game version', re.search(r'"version":\s*(\d+)', (ROOT / 'version.json').read_text()).group(1))
