#!/usr/bin/env bash
# BUSTAR 빌드본 이미지 만들기 — 작업 폴더를 건드리지 않는다.
#   1) frontend/ 를 스냅숏 폴더로 복사(node_modules · dist · _shots · .env 류 제외)
#   2) 그 스냅숏을 문맥으로 docker build(컨테이너 안 npm ci → vite build → nginx 이미지)
# 지금 도는 Vite 개발 서버 · frontend/node_modules 에 영향 없음. 호스트에 빌드 도구를 더 깔지 않는다.
#
# 쓰기:  /workspace/bustar/deploy/static/build.sh            → bustar-static:<UTC yyyymmdd-HHMM>-<git 7자>[-dirty]
#        /workspace/bustar/deploy/static/build.sh <태그>
# 끝에 태그를 출력한다. 그 태그를 trial.vars / demo.vars 의 BUSTAR_STATIC_TAG 에 적는다.
# 스냅숏 · 빌드 기록: /var/tmp/bustar-static-build/<태그>/ (SOURCE.sha256 · build.log)
set -euo pipefail

REPO=/workspace/bustar
HERE=$REPO/deploy/static
ROOT=/var/tmp/bustar-static-build

REV=$(git -C "$REPO" rev-parse --short=7 HEAD)
DIRTY=""
if [ -n "$(git -C "$REPO" status --porcelain -- frontend deploy/static)" ]; then DIRTY="-dirty"; fi
TAG=${1:-$(date -u +%Y%m%d-%H%M)-$REV$DIRTY}
OUT=$ROOT/$TAG

if docker image inspect "bustar-static:$TAG" >/dev/null 2>&1; then
  echo "이미 있는 태그: bustar-static:$TAG — 다른 태그를 주거나 1분 뒤 다시" >&2
  exit 1
fi

mkdir -p "$OUT/frontend" "$OUT/deploy/static"
rsync -a --delete \
  --exclude 'node_modules/' --exclude 'dist/' --exclude '_shots/' --exclude '.vite/' \
  --exclude 'coverage/' --exclude '*.log' --exclude '*.tsbuildinfo' \
  --exclude '.env' --exclude '.env.*' --exclude '*.env' --exclude '.npmrc' \
  "$REPO/frontend/" "$OUT/frontend/"
rsync -a --delete "$HERE/Dockerfile" "$HERE/nginx" "$OUT/deploy/static/"

# 스냅숏 내용 지문(같은 지문 = 같은 소스)
( cd "$OUT" && find frontend deploy -type f -print0 | LC_ALL=C sort -z | xargs -0 sha256sum ) > "$OUT/SOURCE.sha256"
SRC_SHA=$(sha256sum "$OUT/SOURCE.sha256" | cut -c1-16)
git -C "$REPO" status --porcelain -- frontend deploy/static > "$OUT/GIT-STATUS.txt" || true

echo "스냅숏 $OUT (git $REV$DIRTY, source $SRC_SHA) → bustar-static:$TAG 빌드" >&2
DOCKER_BUILDKIT=1 docker build \
  --progress=plain \
  -f "$OUT/deploy/static/Dockerfile" \
  --build-arg BUSTAR_BUILD_TAG="$TAG" \
  --build-arg BUSTAR_GIT_REV="$REV$DIRTY" \
  --build-arg BUSTAR_SOURCE_SHA="$SRC_SHA" \
  -t "bustar-static:$TAG" \
  "$OUT" > "$OUT/build.log" 2>&1 || { echo "빌드 실패 — $OUT/build.log" >&2; tail -40 "$OUT/build.log" >&2; exit 1; }

echo "$TAG"
