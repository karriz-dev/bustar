#!/usr/bin/env bash
# architecture.html → architecture-dark.png · architecture-light.png (2배, 2560×2000)
# 크롬 headless 하나만 있으면 된다. CHROME=<경로> 로 바꿀 수 있고, 없으면 Playwright 캐시의 headless shell 을 찾는다.
set -euo pipefail
cd "$(dirname "$0")"
CHROME="${CHROME:-$(ls -d "$HOME"/.cache/ms-playwright/chromium_headless_shell-*/chrome-headless-shell-linux64/chrome-headless-shell 2>/dev/null | sort -V | tail -1)}"
[ -x "$CHROME" ] || { echo "크롬 headless 를 찾지 못했습니다. CHROME=<경로> 로 알려 주세요." >&2; exit 1; }
[ -f ../../frontend/node_modules/pretendard/dist/public/static/Pretendard-Regular.otf ] || { echo "Pretendard 가 없습니다. frontend 에서 npm ci 를 먼저 하세요." >&2; exit 1; }
for theme in dark light; do
  hash=""; [ "$theme" = light ] && hash="#light"
  "$CHROME" --headless --no-sandbox --hide-scrollbars --force-device-scale-factor=2 --window-size=1280,1000 \
    --virtual-time-budget=4000 --screenshot="$PWD/architecture-$theme.png" "file://$PWD/architecture.html$hash" 2>/dev/null
  echo "architecture-$theme.png"
done
