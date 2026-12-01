#!/usr/bin/env python3
"""把字体裁成“只含本站用到的字”的小文件，并生成 public/assets/fonts/fonts.css。改了文案之后重新运行一次：
    python scripts/build-fonts.py        （需要：pip install fonttools brotli）
全站只用一个字族：HarmonyOS Sans SC（华为，免费商用、可嵌入，许可见 public/assets/fonts/HarmonyOS-Sans-LICENSE.txt），
三个字重 Regular / Medium / Bold，中文、英文、数字都是它。
每个字重在 public/assets/fonts/ 里有两份：
  · HarmonyOS_Sans_SC_<字重>.woff2      —— 整份（GB2312 常用字 + 拉丁字母，约 0.95 MB），后备用；
  · HarmonyOS_Sans_SC_<字重>.site.woff2 —— 只含本站文案里出现过的字（约 0.24 MB），由这个脚本生成。
整份是从官方字体包里的 TTF 裁出来的（https://developer.huawei.com/images/download/general/HarmonyOS-Sans.zip，
HarmonyOS_Sans_SC/HarmonyOS_Sans_SC_<字重>.ttf，Version 1.0）。要重做某一份整份：把那个 TTF 放进 scripts/fonts-src/，
删掉 public 里对应的整份再运行，脚本会按 Regular 那一份的字符范围重新裁。"""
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

from fontTools.ttLib import TTFont
# ── HarmonyOS Sans SC：每个字重拆成两份 ──────────────────────────────────────────
# 每一页都只下载 *.site.woff2（本站文案里出现过的字，每个字重约 0.24 MB）；
# 整份留着当后备：页面上出现了文案之外的字（接口返回的名字、用户输入）时，浏览器才去下。
# 做法是 unicode-range，而且两份的范围不重叠：子集登记“本站用字”，整份登记“其余的字”。
# （以前整份不写范围，和子集重叠，Chrome 会把两份都下载。）
# fonts.css 由 scripts/fonts-src/fonts.template.css 生成，别直接改 public 里的那份。
def ranges(cps):
    cps = sorted(cps); out = []; i = 0
    while i < len(cps):
        j = i
        while j + 1 < len(cps) and cps[j + 1] == cps[j] + 1: j += 1
        out.append('U+%X' % cps[i] if i == j else 'U+%X-%X' % (cps[i], cps[j])); i = j + 1
    return ','.join(out)
WEIGHTS = ('Regular', 'Medium', 'Bold')
base = set(TTFont(os.path.join(OUT, 'HarmonyOS_Sans_SC_Regular.woff2')).getBestCmap().keys())   # 整份里有哪些字，以 Regular 为准
site_range = None
for weight in WEIGHTS:
    full = os.path.join(OUT, 'HarmonyOS_Sans_SC_%s.woff2' % weight)
    ttf = os.path.join(SRC, 'HarmonyOS_Sans_SC_%s.ttf' % weight)
    if not os.path.exists(full):
        if not os.path.exists(ttf): sys.exit('缺 %s：把官方字体包里的 %s 放进 scripts/fonts-src/ 再运行' % (os.path.basename(full), os.path.basename(ttf)))
        subprocess.check_call([sys.executable, '-m', 'fontTools.subset', ttf, '--unicodes=' + ','.join('%X' % c for c in sorted(base)), '--flavor=woff2', '--layout-features=*', '--output-file=' + full])
        print(os.path.basename(full), os.path.getsize(full) // 1024, 'KB (整份)')
    have = set(TTFont(full).getBestCmap().keys())
    want = sorted(have & set(map(ord, cjk + latin)))
    tf = os.path.join(OUT, 'h.txt'); open(tf, 'w', encoding='utf-8').write(''.join(map(chr, want)))
    out = os.path.join(OUT, 'HarmonyOS_Sans_SC_%s.site.woff2' % weight)
    subprocess.check_call([sys.executable, '-m', 'fontTools.subset', full, '--text-file=' + tf, '--flavor=woff2', '--layout-features=*', '--output-file=' + out])
    os.remove(tf)
    print(os.path.basename(out), os.path.getsize(out) // 1024, 'KB', len(want), 'glyphs')
    assert site_range in (None, ranges(want)), '三个字重的字符范围应当一样'
    site_range = ranges(want); rest_range = ranges(have - set(want))
css = open(os.path.join(SRC, 'fonts.template.css'), encoding='utf-8').read()
def split(m):
    block = m.group(0)
    w = re.search(r'HarmonyOS_Sans_SC_(%s)\.woff2' % '|'.join(WEIGHTS), block)
    if not w: return block
    site = block.replace('HarmonyOS_Sans_SC_%s.woff2' % w.group(1), 'HarmonyOS_Sans_SC_%s.site.woff2' % w.group(1))
    site = re.sub(r'\}\s*$', ' unicode-range: ' + site_range + ';\n}', site)
    block = re.sub(r'\}\s*$', ' unicode-range: ' + rest_range + ';\n}', block)
    return block + '\n' + site
css = re.sub(r'@font-face\s*\{[^}]*\}', split, css)
open(os.path.join(OUT, 'fonts.css'), 'w', encoding='utf-8').write(css)
print('fonts.css', len(css) // 1024, 'KB')
