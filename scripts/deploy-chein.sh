#!/usr/bin/env bash
# 把 atlab/dist 发到 chein.ink：新 release 目录 + 原子切 current 软链。
# 用法: 在 atlab 目录 npm run build 之后执行本脚本。
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DIST="$ROOT/dist"
HOST="root@47.103.124.64"
SSH=(ssh -i "$HOME/.ssh/chengyin_deploy" -o IdentitiesOnly=yes)
RSYNC=(rsync -az --delete -e "ssh -i $HOME/.ssh/chengyin_deploy -o IdentitiesOnly=yes")
STAMP="$(date +%Y%m%d)-chein-$(printf '%02d' $(( $(${SSH[@]} "$HOST" 'ls -1 /www/wwwroot/chein.ink/releases | wc -l') + 1 )))"
REMOTE="/www/wwwroot/chein.ink/releases/$STAMP"

test -f "$DIST/index.html"
${SSH[@]} "$HOST" "mkdir -p '$REMOTE'"
"${RSYNC[@]}" "$DIST/" "$HOST:$REMOTE/"
${SSH[@]} "$HOST" "ln -sfn 'releases/$STAMP' /www/wwwroot/chein.ink/current && readlink -f /www/wwwroot/chein.ink/current"
echo "switched to $STAMP"
