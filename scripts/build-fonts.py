#!/usr/bin/env python3
"""把标题用的字体裁成“只含本站用到的字”的小文件。改了文案之后重新运行一次：
    python scripts/build-fonts.py        （需要：pip install fonttools brotli）
字体（都是 SIL OFL，可商用、可自托管）：
  · 未来荧黑 Glow Sans SC Light —— 中文标题（细黑体，不是宋体；github.com/welai/glow-sans）
  · Bodoni Moda —— 英文标题与标题里的数字（时装刊物那一类的高反差衬线）
  · Inter —— 英文与数字正文
原始文件在 scripts/fonts-src/，成品在 public/assets/fonts/。"""
import glob, os, re, subprocess, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC, OUT = os.path.join(ROOT, 'scripts/fonts-src'), os.path.join(ROOT, 'public/assets/fonts')

files = glob.glob(ROOT + '/*.html') + glob.glob(ROOT + '/src/**/*.*', recursive=True) + glob.glob(ROOT + '/public/*.js') + glob.glob(ROOT + '/scripts/gen-inner-pages.py') + glob.glob(ROOT + '/public/games/merge/**/*.*', recursive=True)
chars = set()
for f in files:
    if f.endswith(('.html', '.js', '.jsx', '.json', '.css', '.py')):
        try: chars |= set(open(f, encoding='utf-8').read())
        except Exception: pass
cjk = ''.join(sorted(c for c in chars if '⺀' <= c <= '鿿' or '　' <= c <= '〿' or '＀' <= c <= '￯'))
latin = ''.join(chr(i) for i in list(range(0x20, 0x7f)) + list(range(0xa0, 0x180))) + '–—‘’“”…·•→←↑↓↗×¥€°′″∞'
print(len(cjk), 'CJK characters used on the site')

def subset(src, out, text, extra=()):
    tf = os.path.join(OUT, out + '.txt')
    open(tf, 'w', encoding='utf-8').write(text)
    subprocess.check_call([sys.executable, '-m', 'fontTools.subset', os.path.join(SRC, src), '--text-file=' + tf, '--flavor=woff2', '--layout-features=*', '--output-file=' + os.path.join(OUT, out), *extra])
    os.remove(tf)
    print(out, os.path.getsize(os.path.join(OUT, out)) // 1024, 'KB')

subset('GlowSansSC-Normal-Light.otf', 'GlowSansSC-Light.woff2', cjk + latin)
subset('GlowSansSC-Normal-Book.otf', 'GlowSansSC-Book.woff2', cjk + latin)
# Bodoni Moda 原件是可变字体（字重 400–900）。标题在样式里写的是 600，中文那一半（未来荧黑）不管写多少都用细的一档；
# 英文和数字也照此办理：把字重钉死在 500（光学尺寸那根轴留着），fonts.css 里按荧黑的两段字重范围各登记一次。
# 以前只登记了 500 这一个字重，标题写 600 时浏览器选中的是“100–600 的荧黑”，里面没有拉丁字，英文和数字就掉到系统字体上去了。
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
BODONI_WGHT = 500
pinned = instancer.instantiateVariableFont(TTFont(os.path.join(SRC, 'BodoniModa.ttf')), {'wght': BODONI_WGHT})
pinned.save(os.path.join(SRC, 'BodoniModa.pinned.tmp.ttf'))
subset('BodoniModa.pinned.tmp.ttf', 'BodoniModa.woff2', latin)
os.remove(os.path.join(SRC, 'BodoniModa.pinned.tmp.ttf'))
subset('Inter.ttf', 'Inter.woff2', latin)

# ── 正文字体 HarmonyOS Sans SC：每个字重拆成两份 ──────────────────────────────────────────
# 原来每个字重是一整份 GB2312 常用字（约 0.93 MB），每一页都要下两份。现在：
#   · *.site.woff2 —— 只含本站文案里出现过的字（约 0.2 MB），每页都用它；
#   · 原来那一整份留着当后备：页面上出现了文案之外的字（接口返回的名字、用户输入）时，浏览器才去下。
# 做法是 unicode-range：后声明的规则优先，所以每个 @font-face 先写“整份”，再写“本站用字”。
# fonts.css 由 scripts/fonts-src/fonts.template.css 生成，别直接改 public 里的那份。
def ranges(cps):
    cps = sorted(cps); out = []; i = 0
    while i < len(cps):
        j = i
        while j + 1 < len(cps) and cps[j + 1] == cps[j] + 1: j += 1
        out.append('U+%X' % cps[i] if i == j else 'U+%X-%X' % (cps[i], cps[j])); i = j + 1
    return ','.join(out)
site_range = None
for weight in ('Regular', 'Medium'):
    full = os.path.join(OUT, 'HarmonyOS_Sans_SC_%s.woff2' % weight)
    have = set(TTFont(full).getBestCmap().keys())
    want = sorted(have & set(map(ord, cjk + latin)))
    tf = os.path.join(OUT, 'h.txt'); open(tf, 'w', encoding='utf-8').write(''.join(map(chr, want)))
    out = os.path.join(OUT, 'HarmonyOS_Sans_SC_%s.site.woff2' % weight)
    subprocess.check_call([sys.executable, '-m', 'fontTools.subset', full, '--text-file=' + tf, '--flavor=woff2', '--layout-features=*', '--output-file=' + out])
    os.remove(tf)
    print(os.path.basename(out), os.path.getsize(out) // 1024, 'KB', len(want), 'glyphs')
    site_range = ranges(want); site_cjk = ranges([c for c in want if c >= 0x2E80])
css = open(os.path.join(SRC, 'fonts.template.css'), encoding='utf-8').read()
def split(m):
    block = m.group(0)
    w = re.search(r'HarmonyOS_Sans_SC_(Regular|Medium)\.woff2', block)
    if not w: return block
    site = block.replace('HarmonyOS_Sans_SC_%s.woff2' % w.group(1), 'HarmonyOS_Sans_SC_%s.site.woff2' % w.group(1))
    only_cjk = 'unicode-range' in block          # 这条规则原来只管中文（英文另有 Inter）：拆出来的那份也只管中文
    site = re.sub(r'\s*unicode-range:[^;}]*;?', '', site)
    site = re.sub(r'\}\s*$', ' unicode-range: ' + (site_cjk if only_cjk else site_range) + '; }', site)
    return block + '\n' + site
css = re.sub(r'@font-face\s*\{[^}]*\}', split, css)
open(os.path.join(OUT, 'fonts.css'), 'w', encoding='utf-8').write(css)
print('fonts.css', len(css) // 1024, 'KB')
