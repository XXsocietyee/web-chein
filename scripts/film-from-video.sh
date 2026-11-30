#!/bin/zsh
# 本机预览用：把一段视频拆成帧，放进 dist/assets/city-film，首页就会按滚动播放它。
# 只写进 dist（下次 npm run build 会清掉），不会进源码。别把没有授权的视频部署上线。
#   用法：scripts/film-from-video.sh ~/Downloads/shot.mp4 [帧数，默认 120]
# 正式的渲染帧请放到 public/assets/city-film/main/0001.webp…，并写 public/assets/city-film/manifest.json（格式见 src/home/film.js）。
set -e
V="$1"; N="${2:-120}"
[ -f "$V" ] || { echo "找不到视频：$V"; exit 1; }
cd "$(dirname "$0")/.."
F=dist/assets/city-film
rm -rf "$F"; mkdir -p "$F/main"
D=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$V")
FPS=$(python3 -c "print(max(1.0, $N / float('$D')))")
ffmpeg -loglevel error -y -i "$V" -vf "fps=$FPS,scale=1920:-2" -frames:v "$N" -q:v 4 "$F/main/%04d.jpg"
C=$(ls "$F/main" | wc -l | tr -d ' ')
echo "{ \"main\": { \"count\": $C, \"pattern\": \"main/%04d.jpg\", \"start\": 1 } }" > "$F/manifest.json"
echo "已生成 $C 帧。打开 http://127.0.0.1:4173/?t=2.6 看效果。"
