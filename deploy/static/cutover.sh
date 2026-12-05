#!/usr/bin/env bash
# 데모 주소 전환 — Vite 개발 서버(3061 · 3062) ↔ 빌드본 컨테이너 bustar-static. 절차서: deploy/static/README.md
# 터널 · DNS 는 바꾸지 않는다: 터널은 그대로 http://172.19.0.1:3061 · :3062 를 가리키고, 그 포트를 잡는 쪽만 바뀐다.
#
#   cutover.sh status              누가 3061 · 3062 를 잡고 있나(vite/static) + 로컬 · 외부 확인 (읽기만)
#   cutover.sh check               로컬 · 외부 확인만 (읽기만)
#   cutover.sh to-static [--apply] Vite 두 개 끄기 → bustar-static(demo.vars 의 태그) 켜기 → 확인. 40초 안에 healthy 가
#                                  안 되면 스스로 Vite 로 되돌린다. --apply 없으면 할 일만 보여 준다.
#   cutover.sh to-vite   [--apply] 되돌리기: bustar-static 멈춤(stop — 재부팅 뒤에도 안 뜸) → Vite 두 개 다시 켜기 → 확인
#
# VARS=<파일> 로 다른 묶음(예: 리허설 포트)에 쓸 수 있다. 외부(https) 확인은 웹 포트가 3061 일 때만.
set -euo pipefail

HERE=/workspace/bustar/deploy/static
FRONT=/workspace/bustar/frontend
VARS=${VARS:-$HERE/demo.vars}
LOGDIR=/var/tmp/bustar-vite
WEB_HOST=bustar.carl-lee.dev
ADM_HOST=bustar-admin.carl-lee.dev

# vars 파일 읽기(이름=값 줄만)
while IFS='=' read -r k v; do
  case "$k" in BUSTAR_*) printf -v "$k" '%s' "$v" ;; esac
done < <(grep -E '^BUSTAR_[A-Z_]+=' "$VARS")
WEB_PORT=${BUSTAR_WEB_PORT:?}; ADM_PORT=${BUSTAR_ADMIN_PORT:?}; NAME=${BUSTAR_STATIC_NAME:?}; TAG=${BUSTAR_STATIC_TAG:-}

compose() { docker compose -f "$HERE/docker-compose.yml" --env-file "$VARS" "$@"; }
say() { printf '%s %s\n' "$(date +%H:%M:%S)" "$*"; }

# 포트를 잡은 호스트 프로세스 pid(docker-proxy 제외)
host_pid() { ss -Hltnp "sport = :$1" 2>/dev/null | grep -v docker-proxy | grep -o 'pid=[0-9]*' | head -1 | cut -d= -f2; }
docker_on() { ss -Hltnp "sport = :$1" 2>/dev/null | grep -q docker-proxy; }

# 그 포트의 응답이 무엇인가: vite · static · none
kind() {
  local body
  body=$(curl -s -m 5 "http://127.0.0.1:$1/" 2>/dev/null) || { echo none; return; }
  if grep -q '@vite/client' <<<"$body"; then echo vite
  elif grep -q '/assets/index-' <<<"$body"; then echo static
  else echo none; fi
}

code() { curl -s -o /dev/null -m "${2:-10}" -w '%{http_code}' "$1" 2>/dev/null || true; }

check() {
  local ok=0 k
  for pair in "web $WEB_PORT /events/WAVE-27" "admin $ADM_PORT /issue/score"; do
    set -- $pair
    k=$(kind "$2")
    printf '  로컬 %-5s :%s  %-6s  깊은주소 %s  /api/v1/health %s\n' "$1" "$2" "$k" "$(code "http://127.0.0.1:$2$3")" "$(code "http://127.0.0.1:$2/api/v1/health")"
  done
  if [ "$WEB_PORT" = 3061 ]; then
    for pair in "$WEB_HOST /events/WAVE-27" "$ADM_HOST /issue/score"; do
      set -- $pair
      local body; body=$(curl -s -m 15 "https://$1/" 2>/dev/null || true)
      k=none; grep -q '@vite/client' <<<"$body" && k=vite; grep -q '/assets/index-' <<<"$body" && k=static
      printf '  외부 %-26s %-6s  깊은주소 %s  /api/v1/health %s\n' "$1" "$k" "$(code "https://$1$2" 20)" "$(code "https://$1/api/v1/health" 20)"
    done
  fi
  docker ps -a --filter "name=^${NAME}\$" --format '  컨테이너 {{.Names}} {{.Image}} {{.Status}}' || true
  return $ok
}

stop_vite() { # port
  local pid pgid i
  pid=$(host_pid "$1")
  [ -z "$pid" ] && { say "  :$1 에 호스트 프로세스 없음"; return 0; }
  pgid=$(ps -o pgid= -p "$pid" | tr -d ' ')
  say "  :$1 Vite 끄기 — pid $pid, 프로세스 묶음 $pgid ($(ps -o cmd= -p "$pgid" 2>/dev/null | cut -c1-70))"
  kill -TERM -- "-$pgid" 2>/dev/null || kill -TERM "$pid"
  for i in $(seq 1 20); do [ -z "$(host_pid "$1")" ] && return 0; sleep 0.5; done
  say "  :$1 10초 안에 안 꺼짐 → KILL"; kill -KILL -- "-$pgid" 2>/dev/null || true; sleep 1
  [ -z "$(host_pid "$1")" ]
}

start_vite() { # app port host
  mkdir -p "$LOGDIR"
  local log="$LOGDIR/$1-$2.log" i
  say "  :$2 Vite 켜기 (apps/$1, 로그 $log)"
  # setsid -f: 새 세션으로 떼어 내고 곧바로 돌아온다(부르는 쪽의 출력 파이프를 붙잡지 않음 — 지금 도는 Vite 와 같은 꼴:
  # 자기 세션 · 부모 init). 끌 때는 stop_vite 가 프로세스 묶음째 끈다.
  if [ "${BUSTAR_VITE_STANDIN:-0}" = 1 ]; then  # 리허설용 대역(실제 Vite 대신) — 운영에서 쓰지 않음
    mkdir -p "$LOGDIR/standin-$2" && echo '<script type="module" src="/@vite/client"></script>' > "$LOGDIR/standin-$2/index.html"
    ( cd "$LOGDIR/standin-$2" && setsid -f nohup python3 -m http.server "$2" --bind 0.0.0.0 >"$log" 2>&1 </dev/null )
  else
    ( cd "$FRONT" && VITE_ALLOWED_HOSTS="$3" VITE_HMR_CLIENT_PORT=443 \
        setsid -f nohup npm run dev -w "apps/$1" -- --host 0.0.0.0 --port "$2" --strictPort >"$log" 2>&1 </dev/null )
  fi
  for i in $(seq 1 60); do [ "$(kind "$2")" = vite ] && return 0; sleep 0.5; done
  say "  :$2 30초 안에 Vite 응답 없음 — $log 확인"; return 1
}

wait_healthy() {
  local i s
  for i in $(seq 1 40); do
    s=$(docker inspect -f '{{.State.Health.Status}}' "$NAME" 2>/dev/null || echo missing)
    [ "$s" = healthy ] && return 0
    sleep 1
  done
  say "  $NAME 40초 안에 healthy 아님(마지막 $s)"; docker logs --tail 20 "$NAME" 2>&1 | sed 's/^/    /'; return 1
}

to_static() {
  [ -n "$TAG" ] || { echo "BUSTAR_STATIC_TAG 가 비어 있음 — $VARS 에 동결 태그를 적으세요(build.sh 출력)" >&2; exit 1; }
  docker image inspect "bustar-static:$TAG" >/dev/null 2>&1 || { echo "이미지 없음: bustar-static:$TAG" >&2; exit 1; }
  echo "할 일: :$WEB_PORT · :$ADM_PORT Vite 끄기 → $NAME (bustar-static:$TAG) 켜기 → healthy 대기 → 확인 (터널 · DNS 그대로)"
  echo "지금:"; check || true
  [ "${1:-}" = --apply ] || { echo "(dry-run — 실제로 하려면 --apply)"; return 0; }
  local t0=$SECONDS
  say "전환 시작"
  stop_vite "$WEB_PORT"; stop_vite "$ADM_PORT"
  if ! compose up -d 2>&1 | sed 's/^/    /' || ! wait_healthy; then
    say "실패 → Vite 로 되돌림"
    compose stop 2>&1 | sed 's/^/    /' || true
    start_vite web "$WEB_PORT" "$WEB_HOST"; start_vite admin "$ADM_PORT" "$ADM_HOST"
    check || true; exit 1
  fi
  say "전환 끝 ($((SECONDS - t0))초)"; check
}

to_vite() {
  echo "할 일: $NAME 멈추기(stop) → :$WEB_PORT · :$ADM_PORT Vite 켜기 → 확인 (터널 · DNS 그대로)"
  echo "지금:"; check || true
  [ "${1:-}" = --apply ] || { echo "(dry-run — 실제로 하려면 --apply)"; return 0; }
  local t0=$SECONDS
  say "되돌리기 시작"
  compose stop 2>&1 | sed 's/^/    /' || true
  for p in "$WEB_PORT" "$ADM_PORT"; do docker_on "$p" && { echo "  :$p 에 아직 docker 포트가 있음 — 중단" >&2; exit 1; }; done
  start_vite web "$WEB_PORT" "$WEB_HOST"; start_vite admin "$ADM_PORT" "$ADM_HOST"
  say "되돌리기 끝 ($((SECONDS - t0))초)"; check
}

case "${1:-status}" in
  status|check) echo "묶음 $VARS (웹 :$WEB_PORT · 백오피스 :$ADM_PORT · 컨테이너 $NAME · 태그 ${TAG:-<비어 있음>})"; check ;;
  to-static) to_static "${2:-}" ;;
  to-vite) to_vite "${2:-}" ;;
  *) sed -n '2,13p' "$0"; exit 2 ;;
esac
