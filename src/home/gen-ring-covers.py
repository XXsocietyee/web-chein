#!/usr/bin/env python3
"""首页圆环上的十二张封面：从 public/assets/live-covers 里的原图缩到卡片实际画的大小（640 px 宽的竖卡），存成 webp。
原图十二张一共 2.5 MB，手机首屏用不着那么大。封面换了就重跑：  python3 src/home/gen-ring-covers.py   （需要 Pillow）
要缩哪几张，看 src/home/main.js 里的 RING。"""
import json, os, re
from PIL import Image

here = os.path.dirname(os.path.abspath(__file__))
root = os.path.normpath(os.path.join(here, '..', '..'))
ids = re.search(r'const RING = pick\(\[([^\]]+)\]', open(os.path.join(here, 'main.js'), encoding='utf-8').read()).group(1)
ids = [int(x) for x in ids.split(',')]
games = json.load(open(os.path.join(root, 'src', 'web', 'live-games.json'), encoding='utf-8'))
by_id = {g['id']: g for g in games['topics'] + games['templates']}
out = os.path.join(here, 'ring')
os.makedirs(out, exist_ok=True)
W, H = 640, 845          # world.js 里卡片画布的大小
total = 0
for i in ids:
    im = Image.open(os.path.join(root, 'public', by_id[i]['imgUrl'].lstrip('/'))).convert('RGB')
    s = max(W / im.width, H / im.height)
    if s < 1:
        im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
    left, top = max(0, (im.width - W) // 2), max(0, (im.height - H) // 2)
    im = im.crop((left, top, min(im.width, left + W), min(im.height, top + H)))
    dst = os.path.join(out, f'{i}.webp')
    im.save(dst, 'WEBP', quality=72, method=6)
    total += os.path.getsize(dst)
print(f'{len(ids)} covers, {total // 1024} KB')
