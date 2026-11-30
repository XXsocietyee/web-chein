#!/usr/bin/env python3
"""上线前的静态检查：dist 里每个页面、样式和脚本引用到的本站文件都得存在。
用法：npm run build 之后  python3 scripts/qa/check-dist.py"""
import re, os, sys, json
from urllib.parse import urlparse, unquote
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'dist')
ROOT = os.path.normpath(ROOT)
missing = {}
def exists(path):
    p = os.path.join(ROOT, path.lstrip('/'))
    return os.path.isfile(p) or os.path.isfile(os.path.join(p, 'index.html'))
def note(src, ref):
    missing.setdefault(ref, set()).add(src)
def local(ref, base):
    ref = ref.strip()
    if not ref or ref.startswith(('#', 'data:', 'mailto:', 'tel:', 'javascript:', 'blob:', '//', 'http://', 'https://', '${', '{')): return None
    u = urlparse(ref); path = unquote(u.path)
    if not path or path == "/" or path.startswith("#"): return None
    if not path.startswith('/'): path = os.path.normpath(os.path.join('/', os.path.dirname(base), path))
    return path
pages = sorted(f for f in os.listdir(ROOT) if f.endswith('.html'))
for f in pages:
    s = open(os.path.join(ROOT, f), encoding='utf-8').read()
    for m in re.finditer(r'(?:href|src|poster|data-src|data-poster|content)="([^"]+)"', s):
        ref = m.group(1)
        if m.group(0).startswith('content') and not ref.startswith('/'): continue
        if m.group(0).startswith('content') and not re.search(r'\.(png|jpg|jpeg|webp|svg|ico|json|webmanifest)$', ref): continue
        p = local(ref, f)
        if p and not exists(p): note(f, p)
    for m in re.finditer(r'srcset="([^"]+)"', s):
        for part in m.group(1).split(','):
            p = local(part.strip().split(' ')[0], f)
            if p and not exists(p): note(f, p)
for dp, dn, fn in os.walk(ROOT):
    for f in fn:
        full = os.path.join(dp, f); rel = os.path.relpath(full, ROOT)
        if rel.startswith(('city/models', 'games/')) : continue
        if f.endswith('.css'):
            s = open(full, encoding='utf-8', errors='ignore').read()
            for m in re.finditer(r'url\(\s*["\']?([^"\')]+)["\']?\s*\)', s):
                p = local(m.group(1), rel)
                if p and not exists(p): note(rel, p)
        elif f.endswith('.js') or f.endswith('.html'):
            s = open(full, encoding='utf-8', errors='ignore').read()
            for m in re.finditer(r'["\'`](/(?:assets|city|games|vendor)/[A-Za-z0-9_\-./%]+\.(?:png|jpe?g|webp|svg|gif|mp4|webm|json|glb|woff2?|js|css|html|ico|txt))["\'`?]', s):
                p = unquote(m.group(1))
                if not exists(p): note(rel, p)
print(len(pages), 'pages checked')
if not missing: print('OK: every referenced local file exists')
for ref in sorted(missing): print('MISSING', ref, '<-', ', '.join(sorted(missing[ref]))[:160])
sys.exit(1 if missing else 0)
