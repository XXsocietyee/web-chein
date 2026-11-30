#!/usr/bin/env bash
# 把一段素材做成网站用的循环片：去声音，结尾的半秒叠化回开头（不倒放，人不会倒着走），压成 H.264。
# 用法: loop-clip.sh <原片> <public/assets/video 里的名字，不带扩展名> [画面滤镜，默认不动] [crf，默认 25]
set -euo pipefail
SRC="$1"; OUT="public/assets/video/$2"; VF="${3:-null}"; CRF="${4:-25}"; X=0.5
L=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$SRC")
OFF=$(python3 -c "print(round(${L}-2*${X}-0.05,3))"); END=$(python3 -c "print(round(${L}-0.05,3))")
ffmpeg -v error -y -i "$SRC" -an -filter_complex "[0:v]${VF},fps=30,split[a][b];[a]trim=${X}:${END},setpts=PTS-STARTPTS[main];[b]trim=0:${X},setpts=PTS-STARTPTS[head];[main][head]xfade=transition=fade:duration=${X}:offset=${OFF}[v]" -map "[v]" -c:v libx264 -preset slow -crf "$CRF" -pix_fmt yuv420p -movflags +faststart "$OUT.mp4"
ffmpeg -v error -y -ss 0.2 -i "$OUT.mp4" -frames:v 1 -q:v 3 "$OUT.jpg"
ls -la "$OUT.mp4" | awk -v l="$L" '{printf "%s %.1f MB (source %.1fs)\n",$9,$5/1048576,l}'
