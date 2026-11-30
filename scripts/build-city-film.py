#!/usr/bin/env python3
"""把买来 / 免费可商用的航拍素材拼成首页按滚动播放的“城市影片”。
用法：python scripts/build-city-film.py <素材目录>      （需要 ffmpeg 和 Pillow）
素材（Mixkit Stock Video Free License：可商用、无需署名，见 public/assets/city-film/SOURCES.md）：
  横屏：11_hd.mp4（俯瞰立交与车流）→ 49847_hd.mp4（在楼群之间穿行，倒放成向前飞）
  竖屏：49876_hd.mp4（俯瞰大街）→ 49878_hd.mp4（楼群）
输出 public/assets/city-film/{main,portrait}/0001.webp… 和 manifest.json。"""
import json, os, shutil, subprocess, sys, tempfile
from PIL import Image, ImageEnhance
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = sys.argv[1]
OUT = os.path.join(ROOT, 'public/assets/city-film')

def frames(clip, n, size, reverse=False, t0=0.0, t1=1.0):
    """从一段视频里均匀取 n 帧。"""
    path = os.path.join(SRC, clip)
    dur = float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path]).decode())
    tmp = tempfile.mkdtemp()
    a, b = dur * t0, dur * t1
    subprocess.check_call(['ffmpeg', '-loglevel', 'error', '-y', '-ss', f'{a:.3f}', '-t', f'{b - a:.3f}', '-i', path, '-vf', f'fps={n / (b - a):.5f},scale={size[0]}:{size[1]}:force_original_aspect_ratio=increase,crop={size[0]}:{size[1]}', '-q:v', '2', os.path.join(tmp, '%04d.jpg')])
    fs = sorted(os.listdir(tmp))[:n]
    ims = [Image.open(os.path.join(tmp, f)).convert('RGB').copy() for f in fs]
    shutil.rmtree(tmp)
    return ims[::-1] if reverse else ims

def zoom(im, k):
    """往画面中心推近 k 倍（模拟镜头下降）。"""
    if k <= 1.001: return im
    w, h = im.size; cw, ch = w / k, h / k
    return im.crop((int((w - cw) / 2), int((h - ch) / 2), int((w + cw) / 2), int((h + ch) / 2))).resize((w, h), Image.LANCZOS)

def build(name, size, a, b, na, nb, fade=10):
    A = frames(a[0], na, size, **a[1]); B = frames(b[0], nb, size, **b[1])
    # 第一段的后一半慢慢推近，像从高空往下降
    A = [zoom(im, 1 + 0.75 * max(0.0, (i / (len(A) - 1) - 0.45) / 0.55) ** 1.6) for i, im in enumerate(A)]
    seq = A[:-fade] + [Image.blend(A[len(A) - fade + i], B[i], (i + 1) / (fade + 1)) for i in range(fade)] + B[fade:]
    d = os.path.join(OUT, name); shutil.rmtree(d, ignore_errors=True); os.makedirs(d)
    for i, im in enumerate(seq):
        im = ImageEnhance.Brightness(im).enhance(1.25)          # 夜景素材偏暗，提一点
        im.save(os.path.join(d, f'{i + 1:04d}.webp'), quality=64, method=5)
    kb = sum(os.path.getsize(os.path.join(d, f)) for f in os.listdir(d)) // 1024
    print(name, len(seq), 'frames', kb, 'KB')
    return {'count': len(seq), 'pattern': name + '/%04d.webp', 'start': 1}

os.makedirs(OUT, exist_ok=True)
m = {
    'main': build('main', (1440, 810), ('11_hd.mp4', {}), ('49847_hd.mp4', {'reverse': True}), 56, 96),
    'portrait': build('portrait', (720, 1280), ('49876_hd.mp4', {}), ('49878_hd.mp4', {}), 50, 60),
}
json.dump(m, open(os.path.join(OUT, 'manifest.json'), 'w'), indent=1)
