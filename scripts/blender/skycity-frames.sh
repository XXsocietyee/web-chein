#!/bin/zsh
# 把 Blender 渲染出来的 72 帧（jpg）转成合作页用的滚动序列：public/assets/scrub/skycity/0001.webp …
# 用法：scripts/blender/skycity-frames.sh <渲染输出目录>      （还没渲完的帧先用最后一帧顶上）
SRC="$1"; OUT="$(cd "$(dirname "$0")/../.." && pwd)/public/assets/scrub/skycity"; PY="${PY:-python3}"
mkdir -p "$OUT"
"$PY" - "$SRC" "$OUT" <<'PYEOF'
import os, sys
from PIL import Image, ImageEnhance
src, out = sys.argv[1], sys.argv[2]; last = None; n = 0
for i in range(1, 73):
    p = os.path.join(src, f'{i:04d}.jpg')
    if os.path.exists(p) and os.path.getsize(p) > 10000:
        try: im = Image.open(p).convert('RGB'); im.load(); last = im; n += 1
        except Exception: pass
    if last is None: continue
    # 压暗一点、对比高一点：页面上是白字，画面要沉下去
    im = ImageEnhance.Contrast(ImageEnhance.Brightness(last).enhance(0.8)).enhance(1.12)
    im.save(os.path.join(out, f'{i:04d}.webp'), quality=80, method=5)
print('frames rendered', n, 'KB', sum(os.path.getsize(os.path.join(out, f)) for f in os.listdir(out)) // 1024)
PYEOF
