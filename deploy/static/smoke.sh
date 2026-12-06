#!/usr/bin/env bash
# BUSTAR 빌드본 화면 시험 — Playwright 컨테이너(호스트에 설치 없음, 이 PC 에 있는 이미지)로 smoke.mjs 를 돌린다.
#   smoke.sh                                                           → 시험 포트 http://127.0.0.1:3071 · :3072
#   smoke.sh https://bustar.carl-lee.dev https://bustar-admin.carl-lee.dev   → 데모 주소(전환 뒤, 터널 경유)
# 상태를 바꾸는 호출은 POST /api/v1/auth/login(투자자 데모 · 백오피스 데모)뿐. 결과 · 화면: /var/tmp/bustar-smoke/<시각>/. 실패면 종료 코드 1.
#   MANIFEST_MIME=warn smoke.sh …  → manifest Content-Type 이 application/manifest+json 이 아니어도 실패 대신 "주의"(기본 strict)
# 로그인 뒤에는 실시간 스트림(GET /api/v1/me/stream · /admin/stream)이 늘 열려 있어 networkidle 을 쓰지 않는다 — 기다리는 법 · 스트림 판정은 smoke.mjs 머리말.
set -euo pipefail
WEB=${1:-http://127.0.0.1:3071}
ADM=${2:-http://127.0.0.1:3072}
OUT=/var/tmp/bustar-smoke/$(date +%Y%m%d-%H%M%S)
mkdir -p "$OUT"
docker run --rm --network host --ipc=host -e WEB="$WEB" -e ADM="$ADM" -e OUT=/out -e MANIFEST_MIME="${MANIFEST_MIME:-strict}" \
  -v /workspace/bustar/deploy/static/smoke.mjs:/t/smoke.mjs:ro -v "$OUT":/out \
  mcr.microsoft.com/playwright:v1.64.1-noble \
  bash -c 'cd /tmp && npm i --silent --no-audit --no-fund playwright-core@1.64.1 >/dev/null 2>&1 && cp /t/smoke.mjs /tmp/smoke.mjs && node /tmp/smoke.mjs' \
  && rc=0 || rc=$?
echo "화면 · results.json: $OUT"
exit $rc
