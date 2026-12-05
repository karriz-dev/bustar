# BUSTAR 빌드본 서빙 — 데모 주소 고정(T19, D-21 기본안)

갱신: 2026-12-06 01:00 KST — cws-manager. **준비 · 시험만 했다. 데모 주소 두 개는 아직 Vite 개발 서버다(전환 안 함).**
터널 · DNS · 개발 서버 · bustar-api · bustar-chain 은 건드리지 않았다. 비밀값은 이 폴더에 없다(이름 · 포트 · 이미지 태그뿐).

## 1. 구조

```
터널(그대로, config v31)                      지금                     전환 뒤
bustar.carl-lee.dev       → 172.19.0.1:3061 → Vite 개발 서버(web)   → bustar-static :8061 (apps/web/dist)
bustar-admin.carl-lee.dev → 172.19.0.1:3062 → Vite 개발 서버(admin) → bustar-static :8062 (apps/admin/dist)
bustar-design.carl-lee.dev → :3063          → Vite(design) 그대로 — 이번 전환 대상 아님

bustar-static (nginx 1.30.6, cws-shared 망)
  /api/     → http://bustar-api:8080   (요청 때 Docker DNS 로 찾음 — 백엔드를 다시 만들어도 따라감, 백엔드보다 먼저 떠도 됨)
              Host 그대로(Vite 와 같음), X-Forwarded-For 덧붙임, CF-Connecting-IP 그대로, 제한 시간 180초, 본문 1 MiB, 재전송 없음
  /assets/  → 파일만, Cache-Control: public, max-age=31536000, immutable (없으면 404 — index.html 로 돌리지 않음)
  그 밖     → try_files $uri /index.html (깊은 주소 새로고침), Cache-Control: no-cache
```

터널은 `172.19.0.1:3061 · :3062` 를 그대로 가리키므로 **전환 = 그 포트를 잡는 쪽을 Vite → 컨테이너로 바꾸는 것**이다.
터널 · DNS 변경이 없어 되돌리기도 같은 방식으로 몇 초 안에 끝난다.

## 2. 파일

| 파일 | 무엇 |
|---|---|
| `Dockerfile` | 2단계: node 24(glibc)에서 `npm ci` → `npm run build -w apps/web -w apps/admin` → nginx 이미지. 베이스는 이 PC 에 있는 이미지를 다이제스트로 고정 |
| `nginx/nginx.conf` · `nginx/app.conf` | 서빙 규칙(위 1절). 이미지에 구워 넣음 — 실행 중 바꾸지 않는다 |
| `build.sh` | 작업 폴더를 스냅숏(`/var/tmp/bustar-static-build/<태그>/`, node_modules · dist · _shots · .env 류 제외)으로 복사해 그것으로 빌드. 태그 `bustar-static:<UTC yyyymmdd-HHMM>-<git 7자>[-dirty]` 출력. 지금 도는 Vite · `frontend/node_modules` 에 영향 없음 |
| `docker-compose.yml` | 서빙 컨테이너. `--env-file` 로 묶음을 고른다(없으면 멈춤). `restart: unless-stopped`, read-only, cap 최소, healthcheck, 로그 10 MB × 3 |
| `trial.vars` | 시험 묶음: `bustar-static-trial`, 3071(web) · 3072(admin), 터널 없음 |
| `demo.vars` | 데모 묶음: `bustar-static`, 3061 · 3062. `BUSTAR_STATIC_TAG` 는 전환 직전에 채운다(비어 있으면 compose 가 멈춤) |
| `cutover.sh` | 전환 · 되돌리기 · 확인(`status` · `check` 읽기만, `to-static` · `to-vite` 는 `--apply` 없으면 할 일만 보여 줌) |
| `smoke.sh` · `smoke.mjs` | 화면 시험(Playwright 컨테이너): 깊은 주소 첫 로드 · 새로고침, 투자자 앱 모바일 2종, 백오피스 로그인 뒤 깊은 주소, `/api` 상태, 실패 요청 · 콘솔 오류. 상태를 바꾸는 호출은 데모 로그인 하나뿐. 실패면 종료 코드 1 |

## 3. 시험 결과 (2026-12-06 00:40~00:55 KST, 태그 `20261205-1544-36d64d9-dirty`)

`-dirty` = 커밋 안 된 frontend 변경(작업 중인 ui 컴포넌트)과 이 폴더의 새 파일이 들어 있다는 뜻. 지금 작업 트리 그대로다.

- 기동: `bustar-static-trial` healthy, `127.0.0.1` · `172.19.0.1` 의 3071 · 3072. 이미지 약 35 MB(압축), 빌드 약 10초(npm 캐시 있을 때).
- 깊은 주소: web `/events/WAVE-27` `/portfolio` `/wallet` `/없는/주소`, admin `/login` `/issue/score` `/operate/settlement` `/issue/launch` — 모두 200 · index.html. 브라우저 첫 로드 · 새로고침 모두 200, 같은 주소 유지.
- 캐시 머리: `/assets/index-*.js` → `public, max-age=31536000, immutable` + gzip, index → `no-cache` + ETag, 없는 asset → 404.
- `/api/v1/health`: web · admin 모두 200(`status: ok`, db up). cloudflared 와 같은 경로(cws-shared 컨테이너 → `172.19.0.1:3071/3072`)로도 200.
- 로그인: 백오피스 `/issue/score`(로그인 전) → `/login` → 미리 채운 데모 계정으로 로그인 → `/issue/score` 로 돌아옴 → 깊은 주소 3개 새로고침해도 로그인 유지. 실패 요청 0, 콘솔 오류 0.
  (투자자 앱 로그인 화면은 아직 없다 — `apps/web` 에 화면이 생기면 smoke.mjs 에 더한다.)
- 모바일: 투자자 앱 iPhone 13(390px) · Pixel 7(412px) 네 화면 가로넘침 없음, 실패 요청 · 콘솔 오류 0. 백오피스는 390px 에서 가로 665px(개발 서버도 같음 — 앱 성질, 빌드 탓 아님).
- 개발 서버와 비교: 같은 화면 4개(web 2 · admin 2) 화면 캡처가 **픽셀 단위로 같음**(다른 픽셀 0).
- 백엔드 없이 기동: 백엔드가 없는 망에서도 nginx 는 뜨고 정적 파일 200, `/api` 만 502 → 재부팅 때 기동 순서에 안 묶인다.
- 재시작: 컨테이너 안 nginx 를 멈추면 정책대로 다시 뜸(RestartCount 0 → 1, healthy, 200).
- 전환 스크립트 리허설(남는 포트 3081 · 3082 + Vite 대역 프로세스): `to-static` 6초(끊김 포함), `to-vite` 2초(대역 기준 — 실제 Vite 는 기동 몇 초 더), 다시 `to-static` 6초, **헬스 실패 시 스스로 되돌림** 확인(40초 대기 뒤 대역 복구, 종료 코드 1). 리허설 컨테이너 · 대역 · 임시 태그는 지움.

## 4. 재부팅 · 재시작

- `docker.service` · `containerd.service` 는 enabled. `bustar-static(-trial)` · `bustar-api` · `bustar-chain` · `cws-postgres` · `cws-cloudflared` 모두 `restart: unless-stopped` → 사람 손 없이 다시 뜬다(compose 를 다시 부를 필요 없음).
- `172.19.0.1` 포트 바인드: docker 가 cws-shared 브리지를 만든 뒤 컨테이너를 켜므로 되는 방식이고 `cws-sl-blog`(172.19.0.1:18300)도 같다. 다만 이 PC 는 98일째 켜져 있어 재부팅으로 확인한 적은 없다 → 12-08 03:00 재부팅 시험 때 `bustar-static-trial`(3071 · 3072)로 확인한다.
- **Vite 개발 서버 세 개(3061 · 3062 · 3063)는 재부팅 뒤 다시 뜨지 않는다**(로그인 세션에서 nohup 으로 띄운 프로세스, systemd 없음). 전환 전에 재부팅하면 데모 주소가 502 → 다시 켜기:
  ```
  /workspace/bustar/deploy/static/cutover.sh to-vite --apply          # 3061 · 3062 (약 10초)
  cd /workspace/bustar/frontend/apps/design && VITE_ALLOWED_HOSTS=bustar-design.carl-lee.dev VITE_HMR_CLIENT_PORT=443 \
    setsid -f nohup npm run dev -- --host 0.0.0.0 --port 3063 --strictPort >/var/tmp/bustar-vite/design-3063.log 2>&1 </dev/null
  ```
- `docker compose stop` 한 컨테이너는 재부팅 뒤에도 꺼진 채다 → 되돌린 뒤 재부팅해도 빌드본이 데모 포트를 다시 잡지 않는다.

## 5. 터널 응답 시간 제한 (확인만, 바꾸지 않음)

- **Cloudflare 엣지 Proxy Read Timeout = 125초**(지금 문서 값 — 예전 100초). 원본이 그 안에 응답을 안 주면 방문자는 **524**.
  carl-lee.dev 는 **Free 플랜**이라 못 늘린다(늘리는 방법은 Enterprise 만: 존 설정 `proxy_read_timeout` 또는 Cache Rule 의 Proxy Read Timeout, 최대 6000초).
- **터널(cloudflared) 설정으로는 못 늘린다**: originRequest 에는 응답 시간 제한 칸이 없다(`connectTimeout` 30초 · `tlsTimeout` · keepalive 뿐). 지금 bustar 세 경로의 originRequest 는 `httpHostHeader` 하나뿐. 두 층 중 짧은 쪽이 이기므로 실제 한계는 125초.
  Proxy Write Timeout 30초(요청 본문 보내기)도 고정 — 본문 1 MiB 이하라 영향 없음.
- nginx 는 180초라 먼저 끊지 않는다. 127.0.0.1 로 직접 부르면 Cloudflare 제한은 없다.
- 실측(bustar-api 로그 712건): 가장 긴 요청 12.3초(`filing/draft` LLM), `distribute` 9.2초 · `issue` 6.6초 · `close` 2.3초 · `chain/kyc` · `chain/transfers` 2초대 → **지금은 여유가 크다**.
- 걸릴 수 있는 경우: 백엔드 체인 클라이언트 한 번 제한 150초 + 재시도 2번(2 · 8초), devnet RPC 가 느려 blockhash 만료(60~90초)까지 기다릴 때, `finalized` 를 요청하면 +45초. 이때 브라우저는 524 를 받지만 서버 처리는 계속된다(멱등 키 · DB 기록 — 새로고침하면 결과가 보이는지는 be 확인).
- 줄이는 방법(be · fe 판단, 이번에 안 바꿈): ① 백엔드의 체인 호출 총 시간(재시도 포함)을 120초 아래로, ② 오래 걸리는 쓰기는 202 + 상태 조회(폴링)로.

## 6. 전환 절차 — 데모 주소 두 개를 빌드본으로 (12-08 08:00, 메인 세션이 "개발 끝" 알린 뒤)

미리 확인: fe · des 가 `frontend/` 수정을 멈췄고 be · sol 확정 재기동이 끝났다(pmo 동결 시점). 전환 뒤에는 `frontend/` 를 고쳐도 데모 주소에 반영되지 않는다(의도).

| # | 할 일 | 명령 | 시간 |
|---|---|---|---|
| 1 | 지금 상태 | `/workspace/bustar/deploy/static/cutover.sh status` → 로컬 · 외부 모두 `vite`, 200 | 10초 |
| 2 | 동결 빌드 | `/workspace/bustar/deploy/static/build.sh` → 마지막 줄 태그(예 `20261207-2300-abcdef1`) | 10~60초 |
| 3 | 시험 포트에 먼저 | `trial.vars` 의 `BUSTAR_STATIC_TAG` 를 그 태그로 → `cd /workspace/bustar/deploy/static && docker compose --env-file trial.vars up -d` | 10초 |
| 4 | 시험 | `VARS=/workspace/bustar/deploy/static/trial.vars /workspace/bustar/deploy/static/cutover.sh check` (200 · static) + `/workspace/bustar/deploy/static/smoke.sh` → `전부 통과` | 1분 |
| 5 | 데모 태그 기입 | `demo.vars` 의 `BUSTAR_STATIC_TAG=` 에 같은 태그 | 10초 |
| 6 | 할 일 보기 | `/workspace/bustar/deploy/static/cutover.sh to-static` (dry-run) | 10초 |
| 7 | **전환** | `/workspace/bustar/deploy/static/cutover.sh to-static --apply` — Vite 3061 · 3062 끔 → `bustar-static` 켬 → healthy → 로컬 · 외부 확인 출력. 40초 안에 healthy 가 안 되면 스스로 Vite 로 되돌린다 | **끊김 6~10초** |
| 8 | 외부 확인 | 출력에서 외부 두 줄이 `static`, 깊은 주소 200, health 200. 이어서 `/workspace/bustar/deploy/static/smoke.sh https://bustar.carl-lee.dev https://bustar-admin.carl-lee.dev` → `전부 통과`. 휴대폰 LTE 로 두 주소 한 번 | 2~3분 |
| 9 | 재시작 시험 | `docker restart bustar-static` → `cutover.sh check` 200 | 30초 |
| 10 | 기록 · 보관 | pmo 에 태그 전달. 되돌리기용 백엔드 이미지 보관: `docker tag bustar-api:dev bustar-api:r1-20261208` · `docker tag bustar-chain:dev bustar-chain:r1-20261208`(도는 컨테이너엔 영향 없음). 시험 컨테이너 정리(선택): `docker compose --env-file trial.vars down` | 1분 |

합계 약 10~15분(대부분 시험), 데모 주소가 끊기는 시간은 7번의 6~10초.
전환 전에 열어 둔 탭(개발 서버 화면)은 **새로고침해야** 빌드본이 된다 — 그 전에는 화면 이동 때 개발 서버 파일(`/src/…`)을 못 찾아 오류가 날 수 있다. 시연 · 점검용 브라우저는 전환 뒤 새로 연다.

**하지 말 것**: Vite 가 떠 있을 때 `docker compose --env-file demo.vars up -d` 를 직접 부르지 않는다 — 포트 충돌로 못 뜬 컨테이너가 남고, 재부팅 때 Vite 보다 먼저 3061 · 3062 를 잡을 수 있다. 전환은 `cutover.sh` 로만.

## 7. 되돌리기

```
/workspace/bustar/deploy/static/cutover.sh to-vite            # 할 일 보기
/workspace/bustar/deploy/static/cutover.sh to-vite --apply    # bustar-static stop → Vite 3061 · 3062 다시 켬 → 확인
```
- 약 5~15초(Vite 기동 시간). Vite 는 지금과 같은 명령 · 환경으로 켠다(`VITE_ALLOWED_HOSTS=<호스트명> VITE_HMR_CLIENT_PORT=443 npm run dev -w apps/<web|admin> -- --host 0.0.0.0 --port <포트> --strictPort`, 작업 폴더 `/workspace/bustar/frontend`), 로그 `/var/tmp/bustar-vite/<앱>-<포트>.log`.
- 확인: 출력의 로컬 · 외부 줄이 `vite`, 200. 컨테이너는 지우지 않고 멈춰만 둔다 — 다시 전환은 `to-static --apply`(6초).
- 빌드본이 문제인데 Vite 로 돌아가고 싶지 않으면: 이전 태그로 재배포(8절).

## 8. 재배포(제출 뒤 — 검증된 것만, 예 12-11)

1. `build.sh` → 새 태그 → `trial.vars` 에 넣고 `docker compose --env-file trial.vars up -d` → `smoke.sh` 통과.
2. `demo.vars` 의 태그를 새 태그로 → `cd /workspace/bustar/deploy/static && docker compose --env-file demo.vars up -d`(컨테이너 다시 만듦, 끊김 2~3초) → `cutover.sh check` · `smoke.sh <https 두 주소>`.
3. 되돌리기 = `demo.vars` 를 이전 태그로 바꾸고 같은 명령. 이전 태그 이미지는 지우지 않는다.

배포 사이에 열려 있던 탭은 옛 index.html 을 들고 있어, 다음 화면 이동 때 옛 청크(`/assets/…`)를 못 찾을 수 있다(새로고침하면 해결). index.html 은 `no-cache` 라 Cloudflare · 브라우저가 붙잡지 않는다(지금 외부 머리 `cache-control: no-cache` · `cf-cache-status: DYNAMIC` 확인).

## 9. 2차 개발 주소 · 포트 분리안 (D-21 기본안 — 제출 뒤 데모 주소는 고정)

| | 데모(고정) | 2차 개발 |
|---|---|---|
| 투자자 앱 | bustar.carl-lee.dev → `bustar-static` :3061 | `bustar-dev.carl-lee.dev` → Vite :3064 |
| 백오피스 | bustar-admin.carl-lee.dev → `bustar-static` :3062 | `bustar-admin-dev.carl-lee.dev` → Vite :3065 |
| API | `bustar-api` 127.0.0.1:18400 (이미지 `r1` 보관) | `bustar-api-dev` 127.0.0.1:18401 |
| 체인 게이트웨이 | `bustar-chain` 127.0.0.1:18410 | `bustar-chain-dev` 127.0.0.1:18411 (데이터 볼륨 따로) |
| DB | 공용 PG `bustar` | `bustar_dev`(`cws db create`) |

- Vite 설정이 이미 `VITE_ALLOWED_HOSTS` · `BUSTAR_API_TARGET` 를 받으므로 프런트 코드 수정 없이 띄울 수 있다:
  `VITE_ALLOWED_HOSTS=bustar-dev.carl-lee.dev VITE_HMR_CLIENT_PORT=443 BUSTAR_API_TARGET=http://127.0.0.1:18401 npm run dev -w apps/web -- --host 0.0.0.0 --port 3064 --strictPort`
- **백엔드 · 체인도 나눠야 데모가 안 흔들린다**: 지금 `deploy/dev/docker-compose.yml` 이 만드는 `bustar-api` · `bustar-chain`(이미지 `:dev`, 이름 고정)이 곧 데모 백엔드다. 제출 뒤 거기서 `up --build` 하면 데모 주소가 새 백엔드를 쓴다. 개발용은 이름 · 포트 · 이미지 태그가 다른 compose 묶음으로(be · sol 담당, cws 가 DB · 주소).
- 체인 지갑: 두 게이트웨이가 같은 devnet 지갑으로 쓰면 게이트웨이 안의 쓰기 줄 세우기가 둘로 갈라진다 — 개발용 지갑을 따로 두는 쪽을 권함(sol 판단).
- 개발 주소 두 개의 터널 경로 · DNS 는 **사용자 확인 뒤** cws 가 만든다(1단계 이름이라 TLS 됨). 공개 주소가 필요 없으면 127.0.0.1 · LAN 으로만 개발해도 된다.

## 10. 남은 확인

- 데모 주소 전환(6절)과 2차 개발 주소의 터널 · DNS 추가는 사용자 확인 뒤.
- 12-08 03:00 재부팅 시험: 그때 데모 주소는 아직 Vite → 재부팅 뒤 4절 명령으로 Vite 를 다시 켜야 한다(아니면 전환을 재부팅 시험 앞으로 당기는 안 — pmo · 사용자 판단).
- `cws status` 는 `cws-` 이름 컨테이너만 보여 준다 — bustar 컨테이너는 `docker ps --filter name=bustar` 로 본다.
