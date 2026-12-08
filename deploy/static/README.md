# BUSTAR 빌드본 서빙 — 데모 주소 고정(T19, D-21 기본안)

갱신: 2026-12-07 02:10 KST — cws-manager. **데모 주소 두 개는 빌드본 `bustar-static:20261206-1700-0858d5d`(커밋 0858d5d = 앱 a0118ac 실시간 알림 SSE · 내 투자 · 신고서 PDF + smoke 고침, 8절 재배포 — 3-3절)다.** 바로 전 `20261206-1052-b0d0b8e`(되돌리기용 이미지 보관).
갱신: 2026-12-06 19:55 KST — 메인 세션. **데모 주소 두 개는 빌드본 `bustar-static:20261206-1052-b0d0b8e`(커밋 b0d0b8e — manifest 형식 고침 포함, 8절 재배포)다.** 첫 전환은 `20261206-1030-7b4661b`(3-1절, 되돌리기용으로 이미지 보관).
갱신: 2026-12-06 19:50 KST — cws-manager. **전환 끝: 데모 주소 두 개는 빌드본 `bustar-static:20261206-1030-7b4661b`(커밋 7b4661b, 깨끗한 트리)다.**
Vite 3061 · 3062 는 꺼졌다. 3063(디자인 갤러리)만 아직 Vite. 터널 · DNS · bustar-api · bustar-chain 은 건드리지 않았다. 비밀값은 이 폴더에 없다(이름 · 포트 · 이미지 태그뿐).

## 1. 구조

```
터널(그대로, config v31)                      전환 전(~12-06 19:44 KST)  지금(12-06 19:44 KST~)
bustar.carl-lee.dev       → 172.19.0.1:3061 → Vite 개발 서버(web)   → bustar-static :8061 (apps/web/dist)
bustar-admin.carl-lee.dev → 172.19.0.1:3062 → Vite 개발 서버(admin) → bustar-static :8062 (apps/admin/dist)
bustar-design.carl-lee.dev → :3063          → Vite(design) 그대로 — 전환 대상 아님(11절 평가)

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
| `nginx/nginx.conf` · `nginx/app.conf` | 서빙 규칙(위 1절). 이미지에 구워 넣음 — 실행 중 바꾸지 않는다. `nginx.conf` 의 webmanifest mime 은 `20261206-1052-b0d0b8e` 부터 이미지에 있음(3-2절) |
| `build.sh` | 작업 폴더를 스냅숏(`/var/tmp/bustar-static-build/<태그>/`, node_modules · dist · _shots · .env 류 제외)으로 복사해 그것으로 빌드. 태그 `bustar-static:<UTC yyyymmdd-HHMM>-<git 7자>[-dirty]` 출력. 지금 도는 Vite · `frontend/node_modules` 에 영향 없음 |
| `docker-compose.yml` | 서빙 컨테이너. `--env-file` 로 묶음을 고른다(없으면 멈춤). `restart: unless-stopped`, read-only, cap 최소, healthcheck, 로그 10 MB × 3 |
| `trial.vars` | 시험 묶음: `bustar-static-trial`, 3071(web) · 3072(admin), 터널 없음. 태그 `20261206-1700-0858d5d`(컨테이너는 시험 뒤 지움 — 8절에서 다시) |
| `demo.vars` | 데모 묶음: `bustar-static`, 3061 · 3062. **지금 태그 `20261206-1700-0858d5d`**(바꾸는 건 8절 재배포 때만) |
| `cutover.sh` | 전환 · 되돌리기 · 확인(`status` · `check` 읽기만, `to-static` · `to-vite` 는 `--apply` 없으면 할 일만 보여 줌) |
| `smoke.sh` · `smoke.mjs` | 화면 시험(Playwright 컨테이너, 약 3분): 투자자 앱 모바일 2종 — 스플래시가 걷힌 뒤 판정, 로그아웃 상태 `/` → `/login` · `/wallet` → `/login?next=%2Fwallet` · `/portfolio` → `/login?next=%2Fportfolio` · `/notifications` → `/login?next=%2Fnotifications` · `/events/WAVE-27` 그대로, 데모 투자자 A 로그인 → `/wallet` 새로고침 유지 → `/portfolio`(GET `/me/portfolio`) → `/notifications`(안 읽은 알림이 있으면 "열면 모두 읽음" 쓰기가 생기므로 건너뛰고 주의, 그 POST 는 route 로 막아 둠), manifest · 아이콘 머리 + Chrome manifest 해석, U+2212 Pretendard woff2 4개(두 앱 CSS 가 가리키는 `/assets` 200 · font/woff2 · immutable). 백오피스 로그인 뒤 깊은 주소 + 신고서 인쇄 `/issue/filing/print?event=<WAVE-27 id>`(셸 밖, 판이 없으면 `GET …/filing` 404 + "아직 신고서 판이 없습니다"가 정상 — 예상한 응답으로 따로 적음). **실시간 스트림**(로그인 뒤 `GET /api/v1/me/stream` · `/admin/stream` 이 늘 열림): 로그인 뒤 단계는 `networkidle` 대신 domcontentloaded + 화면 요소 + 스트림 뺀 같은 출처 요청 0개 0.5초(settle), 화면 이동으로 끊기는 스트림은 실패 아님, 구간마다 스트림 200 · `text/event-stream` 확인, 429 STREAM_LIMIT 는 주의(3-3절), 로그아웃 구간은 스트림 요청 없어야 통과. `/api` 상태, 실패 요청 · 콘솔 오류(알려진 Google 항목은 따로 적고 실패로 안 셈 — 아래). 쓰기 호출은 데모 로그인(투자자 1 · 백오피스 1)뿐이어야 통과. 마지막 줄 `전부 통과 (통과/전체)`, 실패면 종료 코드 1. `MANIFEST_MIME=warn` 이면 manifest Content-Type 을 실패 대신 "주의"로 |

## 3. 시험 결과 (2026-12-06 00:40~00:55 KST, 태그 `20261205-1544-36d64d9-dirty`)

`-dirty` = 커밋 안 된 frontend 변경(작업 중인 ui 컴포넌트)과 이 폴더의 새 파일이 들어 있다는 뜻. 지금 작업 트리 그대로다.

- 기동: `bustar-static-trial` healthy, `127.0.0.1` · `172.19.0.1` 의 3071 · 3072. 이미지 약 35 MB(압축), 빌드 약 10초(npm 캐시 있을 때).
- 깊은 주소: web `/events/WAVE-27` `/portfolio` `/wallet` `/없는/주소`, admin `/login` `/issue/score` `/operate/settlement` `/issue/launch` — 모두 200 · index.html. 브라우저 첫 로드 · 새로고침 모두 200, 같은 주소 유지.
- 캐시 머리: `/assets/index-*.js` → `public, max-age=31536000, immutable` + gzip, index → `no-cache` + ETag, 없는 asset → 404.
- `/api/v1/health`: web · admin 모두 200(`status: ok`, db up). cloudflared 와 같은 경로(cws-shared 컨테이너 → `172.19.0.1:3071/3072`)로도 200.
- 로그인: 백오피스 `/issue/score`(로그인 전) → `/login` → 미리 채운 데모 계정으로 로그인 → `/issue/score` 로 돌아옴 → 깊은 주소 3개 새로고침해도 로그인 유지. 실패 요청 0, 콘솔 오류 0.
  (이때는 투자자 앱 로그인 화면이 없었다. 7b4661b(D-32 시작 흐름)부터 smoke.mjs 가 투자자 로그인 · `?next=` · 로그인 뒤 깊은 주소까지 본다 — 3-1절.)
- 모바일: 투자자 앱 iPhone 13(390px) · Pixel 7(412px) 네 화면 가로넘침 없음, 실패 요청 · 콘솔 오류 0. 백오피스는 390px 에서 가로 665px(개발 서버도 같음 — 앱 성질, 빌드 탓 아님).
- 개발 서버와 비교: 같은 화면 4개(web 2 · admin 2) 화면 캡처가 **픽셀 단위로 같음**(다른 픽셀 0).
- 백엔드 없이 기동: 백엔드가 없는 망에서도 nginx 는 뜨고 정적 파일 200, `/api` 만 502 → 재부팅 때 기동 순서에 안 묶인다.
- 재시작: 컨테이너 안 nginx 를 멈추면 정책대로 다시 뜸(RestartCount 0 → 1, healthy, 200).
- 전환 스크립트 리허설(남는 포트 3081 · 3082 + Vite 대역 프로세스): `to-static` 6초(끊김 포함), `to-vite` 2초(대역 기준 — 실제 Vite 는 기동 몇 초 더), 다시 `to-static` 6초, **헬스 실패 시 스스로 되돌림** 확인(40초 대기 뒤 대역 복구, 종료 코드 1). 리허설 컨테이너 · 대역 · 임시 태그는 지움.

### 3-1. 전환 기록 (2026-12-06 19:30~19:50 KST, 태그 `20261206-1030-7b4661b`)

- 빌드: `build.sh` → `bustar-static:20261206-1030-7b4661b`(git 7b4661b, `GIT-STATUS.txt` 비어 있음 = 깨끗, source `acaca091cd8d5c3c`). 기록 `/var/tmp/bustar-static-build/20261206-1030-7b4661b/`.
- 시험 포트(3071 · 3072): `cutover.sh check` 200 · static. `smoke.sh` → 처음 실패 4건(68/72) = GSI 403 을 Chrome 이 콘솔에 "Failed to load resource … 403" 로 한 번 더 적는 줄(3건 — 알려진 항목으로 추가) + manifest Content-Type(아래). 고친 뒤 `MANIFEST_MIME=warn` 으로 **전부 통과 (71/71) · 주의 1건**.
- 전환: `cutover.sh to-static --apply` 6초(19:44:22 → 19:44:28). 0.7초 간격 탐침으로 잰 실제 끊김은 **약 1초**(19:44:22.83 한 번 로컬 000 · 외부 web 502, 19:44:23.57 부터 전부 200). 외부 두 줄 static, 깊은 주소 · health 200.
- 외부 smoke(`MANIFEST_MIME=warn smoke.sh https://bustar.carl-lee.dev https://bustar-admin.carl-lee.dev`): **전부 통과 (71/71) · 주의 1건**(manifest Content-Type). 등록 원본이라 GSI 403 · 콘솔 오류 없음, 로그인 뒤 화면을 떠날 때 `play.google.com/log` · `accounts.google.com/gsi/button` ERR_ABORTED 2건(알려진 항목). 결과 `/var/tmp/bustar-smoke/20261206-104433/`.
- 재시작: `docker restart bustar-static` → 6초 뒤 healthy, `cutover.sh check` 전부 200. 탐침상 끊김 약 1초.
- 보관: `bustar-api:r1-20261206`(= 도는 컨테이너 이미지 4a681c1dc69b) · `bustar-chain:r1-20261206`(a3f70b432fe7). 컨테이너는 다시 만들지 않음. 시험 컨테이너 `bustar-static-trial` 은 지움(`down`, 데이터 없음 — 8절에서 다시 만든다).
- **manifest Content-Type**: 이 이미지는 `/manifest.webmanifest` 를 `application/octet-stream` 으로 낸다(nginx 1.30 기본 mime.types 에 webmanifest 없음). Chrome 은 형식을 안 따지고 읽는다(CDP `Page.getAppManifest` 오류 0, 설치 가능성 오류 0) → 화면 · 홈 화면 추가 영향 없음. 고침은 `nginx/nginx.conf` 의 `types { application/manifest+json webmanifest; }` — 이 이미지엔 없다(넣으면 빌드가 `-dirty` 가 되어 이번엔 깨끗한 커밋 빌드를 택함). 커밋 뒤 8절 재배포로 들어가고, 그때부터 `smoke.sh` 를 `MANIFEST_MIME` 없이(strict) 돌린다.

### 3-2. 재배포 기록 (2026-12-06 19:52~19:58 KST, 태그 `20261206-1052-b0d0b8e`)

- 까닭: `/manifest.webmanifest` 가 `application/octet-stream` 으로 나가던 것(nginx 기본 mime.types 에 없음)을 `application/manifest+json` 으로. 바뀐 것은 nginx.conf · smoke · README 뿐, 앱 코드는 7b4661b 와 같다.
- 8절 순서: `build.sh`(git b0d0b8e, 깨끗) → 시험 포트 3071 · 3072 `smoke.sh` **72/72**(`MANIFEST_MIME` 없이 strict) → `demo.vars` 태그 → `docker compose --env-file demo.vars up -d` → `cutover.sh check` 네 줄 static · 200 → 외부 `smoke.sh https://bustar.carl-lee.dev https://bustar-admin.carl-lee.dev` **72/72**. 시험 컨테이너는 다시 지움.
- 되돌리기: `demo.vars` 를 `20261206-1030-7b4661b` 로 바꾸고 같은 명령.

### 3-3. 재배포 기록 (2026-12-07 02:00~02:15 KST, 태그 `20261206-1700-0858d5d`)

- 까닭: 앱 커밋 a0118ac — 실시간 알림 SSE(D-33, 투자자 `GET /api/v1/me/stream` · 콘솔 `GET /api/v1/admin/stream`), 내 투자(D-35, `GET /me/portfolio`), 증권신고서 인쇄(D-34, 콘솔 `/issue/filing/print`), U+2212 Pretendard woff2 4개. 백엔드(bustar-api)는 이미 새 코드 — bustar-api · bustar-chain 은 다시 만들지 않음.
- smoke 고침(0858d5d): 로그인 뒤에는 스트림이 늘 열려 `networkidle` 이 안 온다(콘솔 구간이 실패해 나머지를 건너뛰던 문제) → domcontentloaded + 화면 요소(콘솔은 사이드바 `백오피스 메뉴`) + settle(스트림 뺀 같은 출처 요청 0개 0.5초). 끊기는 스트림(ERR_ABORTED)은 실패 아님, 구간마다 스트림 200 · `text/event-stream` 확인, 로그아웃 구간은 스트림 없어야 함. 새 경로 `/notifications`(로그아웃 → `/login?next=%2Fnotifications`, 로그인 뒤 화면) · `/portfolio`(GET `/me/portfolio` 200) · `/issue/filing/print?event=<WAVE-27 id>`(셸 밖, 지금은 판 없음 → `…/filing` 404 + "아직 신고서 판이 없습니다" = 예상한 응답) · U+2212 woff2 4개(두 앱 200 · font/woff2 · immutable). 이어 a142ed7: 외부 smoke 첫 판에서 Pixel 7 로그인 화면에 한 번 나온 Google 항목(accounts.google.com iframe 의 report-only CSP `frame-ancestors 'self'` 콘솔 줄 + `csp.withgoogle.com` 보고 전송 ERR_BLOCKED_BY_ORB — 막는 것 없음, 우리 쪽에서 못 고침)을 알려진 항목으로. smoke 파일은 이미지에 안 들어가므로 이미지는 0858d5d 그대로.
- 8절 순서: `build.sh`(git 0858d5d 깨끗, `GIT-STATUS.txt` 비어 있음, source `40657e0d2cf1ae04`, 기록 `/var/tmp/bustar-static-build/20261206-1700-0858d5d/`) → 시험 3071 · 3072 `cutover.sh check` static · 200 → `smoke.sh` **105/105 · 주의 1**(결과 `/var/tmp/bustar-smoke/20261206-170052/`) → `demo.vars` 태그 → `docker compose --env-file demo.vars up -d` 02:04:17 KST(0.4초 간격 탐침: 02:04:17.47 한 번 로컬 000 · 외부 502, 02:04:18.17 부터 전부 200 → 끊김 1초 미만, 6초 뒤 healthy) → `cutover.sh check` 네 줄 static · 200, 외부 index 가 새 청크(web `index-Bl8ktaat.js` · admin `index-Np-K9ZNv.js`) → 외부 `smoke.sh https://bustar.carl-lee.dev https://bustar-admin.carl-lee.dev` 첫 판 103/105(위 Google CSP 2건) → a142ed7 로 다시 **105/105 · 주의 1**(결과 `/var/tmp/bustar-smoke/20261206-170851/`). 시험 컨테이너는 지움.
- 주의 1(시험 · 외부 같음) = **콘솔 스트림 429 STREAM_LIMIT ×2**: 백엔드 허브 한도가 계정당 동시 5 연결(`BUSTAR_STREAM_PER_USER`)인데, 떠난 탭의 연결을 서버가 약 60초 뒤에야 놓는다(bustar-api 로그 `stream closed … client_gone seconds 60` — nginx 가 다음 ping 쓰기 때 끊김을 알고, 백엔드는 그 뒤 ping 쓰기에서 앎). smoke 가 콘솔에서 이동 · 새로고침으로 1분 안에 7번 붙어 6 · 7번째가 429. 앱은 1분 뒤 다시 붙고 화면 · REST 는 그대로. **공개 데모는 모두 같은 데모 계정을 쓰므로 동시에 5탭 넘게 열면 실시간이 1분씩 빠진다** — be 판단(데모 계정 한도 · 오래된 연결 밀어내기 · 끊김 감지).
- **nginx 를 거친 SSE**(02:12 KST, 데모 투자자 A 로그인 1번 — 토큰 미출력, 그 밖 쓰기 없음): `curl -N https://bustar.carl-lee.dev/api/v1/me/stream` 45초 — 시작 17:12:22.549Z → `event: ready` 22.737(0.19초, `unread 0`) → `: ping` 42.737 · 13:02.736(**정확히 20.000초 간격, 버퍼링 없음**). 외부 머리 `HTTP/2 200` · `content-type: text/event-stream` · `cache-control: no-store` · `cf-cache-status: DYNAMIC` · **Content-Encoding 없음**(브라우저처럼 gzip/br/zstd 를 받는다고 보내도 압축 안 함 — nginx `gzip_types` 에 event-stream 없음, Cloudflare 도 안 함). `X-Accel-Buffering: no` 는 백엔드가 붙이고 nginx 가 받아 버퍼링을 끈 뒤 밖으로는 내지 않는다(외부 · 로컬 응답 모두 없음). 같은 토큰으로 nginx 직접(127.0.0.1:3061) 3초: `HTTP/1.1 200` · `text/event-stream` · chunked · 압축 없음 · ready 즉시. nginx `proxy_read_timeout 180s` 는 20초 ping 이 있어 안 걸리고, Cloudflare 125초(5절)도 읽기 사이 시간 제한이라 20초 ping 이면 안 걸린다(45초 실측, 15분 수명 전체는 재지 않음).
- 기록만: 콘솔 390px 가로 697px(앞 판 665px — 앱 성질, 실패로 안 셈).
- 되돌리기: `demo.vars` 를 `20261206-1052-b0d0b8e` 로 바꾸고 `cd /workspace/bustar/deploy/static && docker compose --env-file demo.vars up -d`(그 이미지에는 SSE · 알림 화면이 없다 — 백엔드는 새 코드라 옛 화면도 그대로 돈다).

## 4. 재부팅 · 재시작

- `docker.service` · `containerd.service` · `docker.socket` 은 enabled. 아래 컨테이너는 모두 `restart: unless-stopped` → 사람 손 없이 다시 뜬다(compose 를 다시 부를 필요 없음).

| 무엇 | 재부팅 뒤 | 메모 |
|---|---|---|
| `bustar-static`(3061 · 3062, 데모 두 주소) | **뜬다** | 백엔드보다 먼저 떠도 됨(정적 200, `/api` 만 잠깐 502) |
| `bustar-api`(127.0.0.1:18400) | **뜬다** | DB 가 늦게 떠도 스스로 다시 붙음(`db: 연결 · 준비 실패, 다시 시도합니다`, 2초부터 backoff) |
| `bustar-chain`(127.0.0.1:18410) | **뜬다** | 키는 `/root/.config/bustar/solana`(로컬 디스크) 읽기 전용 마운트, 환경은 컨테이너에 들어 있음 |
| `cws-postgres` · `cws-cloudflared` | **뜬다** | 터널 · DNS 그대로 |
| 디자인 갤러리 Vite :3063(`bustar-design.carl-lee.dev`) | **안 뜬다** | nohup 프로세스(systemd 없음) → 외부 502. 아래 명령으로 다시 켠다. 빌드본화는 11절(평가만) |
| Vite 3061 · 3062 | 없음(전환으로 끔) | 되돌릴 때만 `cutover.sh to-vite --apply` 가 다시 켠다 |
| (bustar 밖) 이 PC 의 다른 Vite 개발 서버들(stp · mint · mmf 등 30xx) | 안 뜬다 | bustar 와 무관 — 각 담당 |

- `172.19.0.1` 포트 바인드: docker 가 cws-shared 브리지를 만든 뒤 컨테이너를 켜므로 되는 방식이고 `cws-sl-blog`(172.19.0.1:18300)도 같다. 재부팅으로 확인한 적은 아직 없다(이 PC 99일째) → 첫 재부팅 때 아래 점검으로 확인(이제 `bustar-static` 자체가 확인 대상).
- 3063 다시 켜기(재부팅 뒤):
  ```
  mkdir -p /var/tmp/bustar-vite && cd /workspace/bustar/frontend/apps/design && VITE_ALLOWED_HOSTS=bustar-design.carl-lee.dev VITE_HMR_CLIENT_PORT=443 \
    setsid -f nohup npm run dev -- --host 0.0.0.0 --port 3063 --strictPort >/var/tmp/bustar-vite/design-3063.log 2>&1 </dev/null
  ```
- **재부팅 뒤 한 번 돌릴 점검**(한 줄, 결과 `/var/tmp/bustar-reboot-check-<시각>.txt`. 기대: 컨테이너 5개 Up(healthy), 로컬 · 외부 네 줄 `static` · 200, design 두 줄은 3063 을 다시 켜기 전엔 000 · 502):
  ```
  { date -Is; echo "booted $(uptime -s)"; echo "docker $(systemctl is-active docker)"; docker ps -a --filter name=bustar --filter name=cws-postgres --filter name=cws-cloudflared --format '{{.Names}}  {{.Status}}'; /workspace/bustar/deploy/static/cutover.sh check; for u in http://127.0.0.1:3063/ https://bustar-design.carl-lee.dev/; do curl -s -o /dev/null -m 15 -w "design %{http_code} $u\n" "$u"; done; } 2>&1 | tee /var/tmp/bustar-reboot-check-$(date +%Y%m%d-%H%M%S).txt
  ```
  기준값(재부팅 전 2026-12-06 19:49 KST): `/var/tmp/bustar-reboot-check-20261206-104930.txt`. 화면까지 보려면 이어서 `smoke.sh https://bustar.carl-lee.dev https://bustar-admin.carl-lee.dev`(약 2분 20초).
- `docker compose stop` 한 컨테이너는 재부팅 뒤에도 꺼진 채다 → `to-vite` 로 되돌린 뒤 재부팅하면 빌드본은 안 뜨고 Vite 도 안 뜬다(그땐 `to-vite --apply` 다시).

## 5. 터널 응답 시간 제한 (확인만, 바꾸지 않음)

- **Cloudflare 엣지 Proxy Read Timeout = 125초**(지금 문서 값 — 예전 100초). 원본이 그 안에 응답을 안 주면 방문자는 **524**.
  carl-lee.dev 는 **Free 플랜**이라 못 늘린다(늘리는 방법은 Enterprise 만: 존 설정 `proxy_read_timeout` 또는 Cache Rule 의 Proxy Read Timeout, 최대 6000초).
- **터널(cloudflared) 설정으로는 못 늘린다**: originRequest 에는 응답 시간 제한 칸이 없다(`connectTimeout` 30초 · `tlsTimeout` · keepalive 뿐). 지금 bustar 세 경로의 originRequest 는 `httpHostHeader` 하나뿐. 두 층 중 짧은 쪽이 이기므로 실제 한계는 125초.
  Proxy Write Timeout 30초(요청 본문 보내기)도 고정 — 본문 1 MiB 이하라 영향 없음.
- nginx 는 180초라 먼저 끊지 않는다. 127.0.0.1 로 직접 부르면 Cloudflare 제한은 없다.
- 실측(bustar-api 로그 712건): 가장 긴 요청 12.3초(`filing/draft` LLM), `distribute` 9.2초 · `issue` 6.6초 · `close` 2.3초 · `chain/kyc` · `chain/transfers` 2초대 → **지금은 여유가 크다**.
- 걸릴 수 있는 경우: 백엔드 체인 클라이언트 한 번 제한 150초 + 재시도 2번(2 · 8초), devnet RPC 가 느려 blockhash 만료(60~90초)까지 기다릴 때, `finalized` 를 요청하면 +45초. 이때 브라우저는 524 를 받지만 서버 처리는 계속된다(멱등 키 · DB 기록 — 새로고침하면 결과가 보이는지는 be 확인).
- 줄이는 방법(be · fe 판단, 이번에 안 바꿈): ① 백엔드의 체인 호출 총 시간(재시도 포함)을 120초 아래로, ② 오래 걸리는 쓰기는 202 + 상태 조회(폴링)로.

## 6. 전환 절차 — 데모 주소 두 개를 빌드본으로 (**2026-12-06 19:44 KST 실행 끝** — 결과 3-1절)

(실행 때 달라진 점: 4번 smoke 는 `MANIFEST_MIME=warn` 으로 돌림(3-1절), 7번 실제 끊김은 약 1초, 10번 태그 이름은 `r1-20261206`.)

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

0. 먼저 `deploy/static` 변경을 커밋한다(`build.sh` 는 `frontend` · `deploy/static` 에 커밋 안 된 변경이 있으면 태그에 `-dirty` 를 붙인다 — README · smoke 만 바뀌어도). 다음 재배포에는 manifest mime 고침(`nginx/nginx.conf`)이 들어간다.
1. `build.sh` → 새 태그 → `trial.vars` 에 넣고 `docker compose --env-file trial.vars up -d` → `smoke.sh` 통과(mime 고침이 든 이미지부터는 `MANIFEST_MIME` 없이 strict).
2. `demo.vars` 의 태그를 새 태그로 → `cd /workspace/bustar/deploy/static && docker compose --env-file demo.vars up -d`(컨테이너 다시 만듦, 끊김 1~3초 — `docker restart` 실측 약 1초) → `cutover.sh check` · `smoke.sh <https 두 주소>`.
3. 되돌리기 = `demo.vars` 를 이전 태그로 바꾸고 같은 명령. 이전 태그 이미지는 지우지 않는다(지금 데모 태그 `20261208-0212-5624aaf`(12-08 11:17 KST 승인본 Word · PDF 내려받기), 바로 전 `20261207-0818-b03b105`(12-07 17:20 KST 태그라인 덱 v7), 그 전 `20261207-0658-82f45e5`(16:03 KST D-49 신탁 · SPC, API `bustar-api:dev` = `v7trial-20261207d`, 마이그레이션 9), 그 전 `20261207-0610-abfe3f4`(15:14 로그인 다시 그림), 그 전 `20261207-0531-cb66bb0`(14:34 정식 로고), `20261207-0517-506870f`(14:20 덱 v7 전환), v2 `20261206-1700-0858d5d`. API 되돌리기 이미지: D-49 전 `bustar-api:v7-20261207-pre-d49`, v7 전 `bustar-api:v2-20261207`. DB 백업: D-49 전 `/var/backups/bustar/bustar-public-pre-d49-20261207-1558.dump`, v7 전 `/var/backups/bustar/bustar-public-pre-v7-20261207-1416.dump`(이 PC, 저장소 밖). 마이그레이션 0009 는 더하기만이라 D-49 전 이미지로 되돌려도 돌아간다(표 세 개가 남을 뿐)).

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

- manifest mime 고침은 `20261206-1052-b0d0b8e` 부터 들어가 있다(3-2절).
- 실시간 스트림 계정당 5 연결 · 떠난 연결 약 60초 유지 → 공개 데모 계정 공유 때 429(3-3절) — be 판단.
- 첫 재부팅 때 4절 점검 한 줄로 `bustar-static` 의 `172.19.0.1` 바인드 자동 복구를 확인한다. 3063 은 그때 손으로 다시 켠다(또는 11절).
- 2차 개발 주소의 터널 · DNS 추가는 사용자 확인 뒤.
- `cws status` 는 `cws-` 이름 컨테이너만 보여 준다 — bustar 컨테이너는 `docker ps --filter name=bustar` 로 본다.

## 11. 3063(디자인 갤러리)도 빌드본으로? — 평가만(실행 안 함, 사용자 확인 대상)

- **가능성: 높음.** `apps/design` 은 `/api` 를 안 쓰고 화면 이동도 `#해시`뿐(`import.meta.glob` · `?raw` 없음) → 정적 파일 그대로 서빙된다. 호스트에서 이미 `vite build` 가 된다(`apps/design/dist` 3.6 MB, 파일 94개).
- 바꿀 것: Dockerfile `npm run build … -w apps/design` + `COPY … apps/design/dist /srv/design`, nginx 에 `listen 8063; root /srv/design;` server 하나, 컨테이너는 **따로**(`bustar-design-static` — 같은 이미지, 3063 만, healthcheck 8063). `bustar-static` 에 포트를 더하면 데모 컨테이너를 다시 만들어야 해서(끊김 1~3초) 따로 두는 쪽이 낫다. `cutover.sh` 는 3061 · 3062 만 다루므로 3063 용 끄기/켜기 몇 줄이 필요.
- 위험: ① **갤러리가 얼어붙는다** — des 가 `packages/ui` · `apps/design` 을 고쳐도 반영 안 됨(HMR 없음), 고칠 때마다 빌드 · 재배포. 동결 뒤라면 문제 아님, 아직 des 작업 중이면 손해. ② Vite 3063 은 지금 `0.0.0.0`(LAN 에서도 열림) — 컨테이너는 관례대로 `127.0.0.1` · `172.19.0.1` 만 → LAN 주소로 보던 사람은 못 봄. ③ Dockerfile · nginx · compose 변경 → 커밋 뒤 빌드해야 `-dirty` 아님. 같은 커밋이면 web · admin 결과물은 지금과 같아 데모 컨테이너는 그대로 둬도 된다. ④ 전환 때 bustar-design 주소 몇 초 끊김.
- 시간: 약 30~40분(파일 고침 10 · 빌드 1 · 시험 포트 기동 · 갤러리 화면 시험(해시 이동 · 콘솔 오류) 10~15 · 전환 2 · 기록 5). 커밋은 메인 세션.
- 더 싼 대안: 재부팅 뒤 4절 명령으로 Vite 3063 을 손으로 다시 켜기(1분). systemd 로 Vite 를 자동 기동하는 안도 있으나 호스트 개발 서버를 상시화하는 것이라 CWS 원칙(배포 전용)과 어긋남.
