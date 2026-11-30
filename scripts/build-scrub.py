#!/usr/bin/env python3
"""把实拍视频拆成“跟着滚动播放”的帧。用法：python scripts/build-scrub.py <素材目录>（需要 ffmpeg 和 Pillow）
素材都来自 Mixkit（Mixkit Stock Video Free License：可商用、无需署名），见 public/assets/scrub/SOURCES.md。"""
import os, shutil, subprocess, sys, tempfile
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC, OUT = sys.argv[1], os.path.join(ROOT, 'public/assets/scrub')
CLIPS = {   # 文件夹: (素材文件, 说明)
    'traffic': ('11_hd.mp4', 'Aerial view of city traffic at night — mixkit.co/free-stock-video/aerial-view-of-city-traffic-at-night-11/'),
    'street': ('31066_hd.mp4', 'Fast traffic in a Shanghai street — mixkit.co/free-stock-video/fast-traffic-in-a-shanghai-street-31066/'),
    'walk': ('28611_hd.mp4', 'People walking in the Qianmen street in China — mixkit.co/free-stock-video/people-walking-in-the-qianmen-street-in-china-28611/'),
    'aerial': ('4000_hd.mp4', 'Busy street in the city — mixkit.co/free-stock-video/busy-street-in-the-city-4000/'),
}
N, W, H = 72, 1280, 720
os.makedirs(OUT, exist_ok=True)
lines = ['# Scroll-driven video clips', '', 'All clips: Mixkit Stock Video Free License (free for commercial use, no attribution required; not to be redistributed as stock).', '']
for name, (f, note) in CLIPS.items():
    path = os.path.join(SRC, f)
    dur = float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path]).decode())
    tmp = tempfile.mkdtemp()
    subprocess.check_call(['ffmpeg', '-loglevel', 'error', '-y', '-i', path, '-vf', f'fps={N / dur:.5f},scale={W}:{H}:force_original_aspect_ratio=increase:flags=lanczos,crop={W}:{H}', '-q:v', '2', os.path.join(tmp, '%04d.jpg')])
    d = os.path.join(OUT, name); shutil.rmtree(d, ignore_errors=True); os.makedirs(d)
    fs = sorted(os.listdir(tmp))[:N]
    for i, x in enumerate(fs): Image.open(os.path.join(tmp, x)).convert('RGB').save(os.path.join(d, f'{i + 1:04d}.webp'), quality=80, method=5)
    shutil.rmtree(tmp)
    kb = sum(os.path.getsize(os.path.join(d, x)) for x in os.listdir(d)) // 1024
    print(name, len(fs), 'frames', kb, 'KB')
    lines.append(f'- {name}/ ({len(fs)} frames): {note}')
open(os.path.join(OUT, 'SOURCES.md'), 'w').write('\n'.join(lines) + '\n')
