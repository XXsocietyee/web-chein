#!/usr/bin/env python3
"""上线前的检查：sitemap 里的每个网址、页面和脚本里指向本站 .html 的每个链接，都得是这次构建出来的页面。
sitemap 里不能有 noindex 的页面，也不能有 vite.config.js 没有构建的页面。
用法：npm run build 之后  python3 scripts/qa/check-links.py"""
import os, re, sys
from urllib.parse import urlparse, unquote

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.normpath(os.path.join(HERE, '..', '..'))
DIST = os.path.join(REPO, 'dist')
SITE = 'chein.ink'
problems = []

# 1. 构建的页面：vite.config.js 的 input，加上 public/ 里原样复制进 dist 的 .html
cfg = open(os.path.join(REPO, 'vite.config.js'), encoding='utf-8').read()
inputs = set(re.findall(r"resolve\(__dirname,\s*'([^']+\.html)'\)", cfg))
if not inputs:
    sys.exit('could not read the page list from vite.config.js')
built = {f for f in os.listdir(DIST) if f.endswith('.html')} if os.path.isdir(DIST) else set()
if not built:
    sys.exit('dist/ is empty: run npm run build first')
for f in sorted(inputs - built):
    problems.append(f'vite.config.js input {f} is not in dist/')

def page_exists(path):
    """path 是站内绝对路径，如 /topics.html 或 /games/x/index.html"""
    p = os.path.join(DIST, path.lstrip('/'))
    return os.path.isfile(p) or os.path.isfile(os.path.join(p, 'index.html'))

def noindex(name):
    s = open(os.path.join(DIST, name), encoding='utf-8', errors='ignore').read()
    return re.search(r'<meta[^>]+name="robots"[^>]+content="[^"]*noindex', s) is not None

# 2. sitemap.xml
sm_path = os.path.join(REPO, 'public', 'sitemap.xml')
locs = re.findall(r'<loc>\s*([^<\s]+)\s*</loc>', open(sm_path, encoding='utf-8').read())
seen = set()
for loc in locs:
    u = urlparse(loc)
    if u.netloc != SITE:
        problems.append(f'sitemap: {loc} is not on {SITE}'); continue
    if u.query or u.fragment:
        problems.append(f'sitemap: {loc} has a query or fragment (canonical is the bare page)')
    name = 'index.html' if u.path in ('', '/') else unquote(u.path).lstrip('/')
    if name in seen: problems.append(f'sitemap: {loc} is listed twice')
    seen.add(name)
    if name not in inputs:
        problems.append(f'sitemap: {loc} -> {name} is not a vite.config.js input')
    elif name not in built:
        problems.append(f'sitemap: {loc} -> {name} is not in dist/')
    elif noindex(name):
        problems.append(f'sitemap: {loc} -> {name} is marked noindex')

# 3. 站内链接：dist 里的页面和脚本，以及 public/ 里手写的脚本
SKIP = ('games/', 'city/', 'assets/vendor/', 'vendor/')
HREF = re.compile(r'''(?:href=|location(?:\.href)?\s*=\s*|location\.replace\(|["'`])\s*["'`]?((?:https?://(?:www\.)?chein\.ink)?(?:\.?/)?[A-Za-z0-9_\-/]*[A-Za-z0-9_\-]\.html)(?=[?#"'`\s)])''')
checked = 0
for dp, dn, fn in os.walk(DIST):
    rel_dir = os.path.relpath(dp, DIST)
    if rel_dir != '.' and (rel_dir + '/').startswith(SKIP): continue
    for f in fn:
        if not f.endswith(('.html', '.js', '.mjs')): continue
        full = os.path.join(dp, f); rel = os.path.relpath(full, DIST)
        s = open(full, encoding='utf-8', errors='ignore').read()
        for m in HREF.finditer(s):
            ref = m.group(1)
            path = urlparse(ref).path if ref.startswith('http') else ref
            if path.startswith('./'): path = path[1:]
            if not path.startswith('/'):
                # 相对链接只在 html 里按页面位置解析；js 里的裸文件名太容易误报（比如源码注释）
                if not f.endswith('.html'): continue
                path = os.path.normpath(os.path.join('/', os.path.dirname(rel), path))
            checked += 1
            if not page_exists(path):
                problems.append(f'link: {rel} -> {ref} (no such page in dist/)')

print(f'{len(inputs)} pages in vite.config.js, {len(locs)} sitemap URLs, {checked} internal page links checked')
if not problems:
    print('OK: sitemap and internal page links all point at built pages')
for p in sorted(set(problems)):
    print('FAIL', p)
sys.exit(1 if problems else 0)
