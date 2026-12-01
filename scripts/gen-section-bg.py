#!/usr/bin/env python3
"""页面分段背景用的“模糊剧照”：从自家产品片的封面（public/assets/video/product/<名字>-zh.jpg）缩小、高斯模糊，
存成很小的 JPG（每张几 KB）放在 public/assets/bg/。CSS 里再压一层暗色（src/site/site.css、public/portal.css），字压在上面读得清。
画面糊到认不出界面和字，所以中英文共用一张。封面换了之后重新运行：python3 scripts/gen-section-bg.py（需要 pip install pillow）"""
import os
from PIL import Image, ImageFilter, ImageEnhance
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC, OUT = os.path.join(ROOT, 'public/assets/video/product'), os.path.join(ROOT, 'public/assets/bg')
NAMES = ['create', 'collect', 'modules', 'library', 'weekend', 'club', 'merchant', 'roam']
os.makedirs(OUT, exist_ok=True)
for n in NAMES:
    im = Image.open(os.path.join(SRC, n + '-zh.jpg')).convert('RGB').resize((480, 270), Image.LANCZOS)
    im = im.filter(ImageFilter.GaussianBlur(26))
    im = ImageEnhance.Color(im).enhance(1.15)
    out = os.path.join(OUT, n + '.jpg')
    im.save(out, quality=72, optimize=True, progressive=True)
    # 画面的平均色：分段光斑的颜色照着它取（见 CSS 里的 --pool）
    r, g, b = im.resize((1, 1), Image.BOX).getpixel((0, 0))
    print('%-9s %5d B  mean #%02x%02x%02x' % (n, os.path.getsize(out), r, g, b))
