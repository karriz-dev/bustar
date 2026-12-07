#!/usr/bin/env bash
# 시험 스택 리허설 한 바퀴(R-sub): `subscription` 리셋 → T4 ~ T11 → `default` 리셋.
# 메인 세션이 "새 백엔드가 18401 에 떴다"고 알린 뒤에만 돌린다. 발행(devnet mint)은 T6 에서 한 번.
# 사용: BUSTAR_DEMO_PW=… BUSTAR_ADMIN_URL=<시험 콘솔> BUSTAR_WEB_URL=<시험 투자자 앱> tools/rehearse-v7.sh
# 운영 주소는 받지 않는다(두 스크립트도 BUSTAR_LIVE_GO 없이는 운영 주소를 열지 않는다).
set -u
cd "$(dirname "$0")/.."
: "${BUSTAR_ADMIN_URL:?시험 콘솔 주소}" "${BUSTAR_WEB_URL:?시험 투자자 앱 주소}" "${BUSTAR_DEMO_PW:?}"
case "$BUSTAR_ADMIN_URL$BUSTAR_WEB_URL" in
  *bustar-admin.carl-lee.dev*|*//bustar.carl-lee.dev*) echo "운영 주소는 리허설에 쓰지 않는다" >&2; exit 2 ;;
esac
unset BUSTAR_LIVE_GO
node tools/reset-v7.mjs subscription || exit 1
rc=0
for t in t4 t5 t6 t7 t8 t9 t10 t11; do
  echo "=== $t"
  node tools/rec-v7.mjs "$t" || { rc=1; echo "멈춤: $t" >&2; break; }
done
node tools/reset-v7.mjs default || rc=1
exit $rc
