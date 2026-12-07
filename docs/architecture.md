# BUSTAR 구조 (네 개발 에이전트의 공용 정본)

갱신: 2026-12-07 — 덱 v7 정본(D-36), 리서치 담당 bustar-busan-research 추가(D-37).
갱신: 2026-12-03 — 최초 작성. 사용자 결정: 스택(React · TS · Tailwind · Zustand · lucide / Go · Fiber v3 · GORM · PostgreSQL · JWT / Solana devnet), 주소 세 개, 인프라는 cws-manager. 나머지는 기본안(사용자 확인 전) — 바꾸면 이 줄에 적는다.

이 문서는 폴더 · 주소 · 포트 · 담당 · 연결 방식의 정본이다. 에이전트는 자기 칸만 고치고, 다른 칸을 바꿔야 하면 보고에 적는다. 일정 · 범위는 `pmo/plan.md`, 상품의 사실은 `docs/concept.md`, 화면의 기준은 `design.md`.

## 1. 한눈에

```
 [투자자 모바일 웹뷰]          [백오피스]                 [컴포넌트 갤러리]
 bustar.carl-lee.dev          bustar-admin.carl-lee.dev  bustar-design.carl-lee.dev
 frontend/apps/web  :3061     frontend/apps/admin :3062  frontend/apps/design :3063
        │  /api (Vite 프록시)          │                         │
        └──────────────┬───────────────┘                  @bustar/ui 를 보여 줌
                       ▼
            bustar-api (Go · Fiber v3)  127.0.0.1:18400 → 컨테이너 :8080
              │ GORM                     │ HTTP (내부망)
              ▼                          ▼
     cws-postgres (공용 PG 17)    bustar-chain (TS 체인 게이트웨이) 127.0.0.1:18410 → :8090
       DB `bustar`                       │ @solana/web3.js · spl-token · Anchor 클라이언트
                                         ▼
                                Solana devnet — Token-2022 mint · Transfer Hook · 분배 프로그램
```

- 브라우저는 백엔드만 부른다(같은 출처 `/api/v1`). 체인 게이트웨이와 DB 는 밖에 열지 않는다.
- 지갑 서명 키는 체인 게이트웨이만 가진다. 브라우저 · 백엔드 응답 · 로그에 개인키가 나오지 않는다.

## 2. 폴더와 담당

| 폴더 | 무엇 | 담당 |
|---|---|---|
| `design.md` | 디자인 정본(철학 · 토큰 · 컴포넌트 · 문구 · 접근성) | **bustar-designer** |
| `frontend/` | npm workspaces 뿌리(`package.json`, 공용 설정) | bustar-frontend (designer 와 함께 씀 — 뿌리 설정을 바꾸면 보고) |
| `frontend/packages/ui` | 컴포넌트 라이브러리 `@bustar/ui`(React · TS · Tailwind · 토큰 CSS) | **bustar-designer** |
| `frontend/apps/design` | 컴포넌트 갤러리(bustar-design.carl-lee.dev) | **bustar-designer** |
| `frontend/apps/web` | 투자자 모바일 웹뷰 SPA(bustar.carl-lee.dev) | **bustar-frontend** |
| `frontend/apps/admin` | 백오피스 SPA — 발행 콘솔 · STAR Stage 홍보 센터 · 운영(bustar-admin.carl-lee.dev) | **bustar-frontend** |
| `backend/` | Go 모듈 — API · 업무 규칙(STAR Score) · STAR Agent(LLM) · 원장 · 마이그레이션 | **bustar-backend** |
| `docs/api.md` | 프런트 ↔ 백엔드 계약 | **bustar-backend**(프런트는 요청만) |
| `chain/` | Anchor 프로그램(`programs/`) · 체인 게이트웨이(`gateway/`) · 배포 스크립트 | **bustar-solanadev** |
| `docs/chain-api.md` | 백엔드 ↔ 체인 게이트웨이 계약, 배포된 주소(프로그램 ID · mint · 지갑 공개키) | **bustar-solanadev** |
| `deploy/dev/` | 개발용 docker compose(bustar-api · bustar-chain 서비스) | 각 서비스 담당이 자기 서비스 블록만. 운영 배포는 cws-manager |
| `docs/concept.md`, `pmo/` | 상품 정리 · 계획 | bustar-pmo |
| `docs/research/<주제>/` · `frontend/apps/web/public/media/` | 부산 현지 리서치(사실표 · 덱 대조 · 데모 데이터 제안 · 이미지 출처 표)와 행사 이미지(재사용 허락 사진 · codex 생성 예시 이미지). 원본은 `_orig/`(gitignore) | **bustar-busan-research**(2026-12-07 추가, D-37) — 화면 반영은 bustar-frontend |
| `video/<작업>/` | 시연 영상(HyperFrames 구성 · 스토리보드 · 대본 · 녹화 스크립트). 녹화 · 소리 · 렌더 결과는 `.gitignore`(저장소에 안 올림), 사본은 NAS `/mnt/nas/bustar/video/<작업>/` | **bustar-marketer**(2026-12-05 추가) |
| 터널 · DNS · 공용 DB 생성 · 운영 배포 · 백업 | `/opt/cws/` | **cws-manager** |

## 3. 주소와 포트

| 이름 | 주소 | 로컬 | 메모 |
|---|---|---|---|
| 투자자 앱 | https://bustar.carl-lee.dev | Vite `0.0.0.0:3061` | 터널 → `http://172.19.0.1:3061` (cws-manager) |
| 백오피스 | https://bustar-admin.carl-lee.dev | Vite `0.0.0.0:3062` | 터널 → `:3062` |
| 컴포넌트 갤러리 | https://bustar-design.carl-lee.dev | Vite `0.0.0.0:3063` | 터널 → `:3063` |
| API | (같은 출처 `/api/v1`) | `127.0.0.1:18400` → 컨테이너 `bustar-api:8080` | Vite 프록시가 `/api` 를 넘긴다 |
| 체인 게이트웨이 | 밖에 열지 않음 | `127.0.0.1:18410` → 컨테이너 `bustar-chain:8090` | 백엔드는 `http://bustar-chain:8090` |
| DB | 밖에 열지 않음 | `cws-postgres:5432`(cws-shared 망) · 호스트 `127.0.0.1:5432` | DB · 계정 `bustar` (cws-manager 가 `cws db create bustar`) |

- 2026-12-03 cws-manager 가 세 주소의 터널 경로 · CNAME 을 만들었다(config v31, Access 미적용). dev 서버가 떠 있지 않으면 502. 터널은 Host 머리를 각 호스트명으로 보내므로 Vite `server.allowedHosts` 에 그 이름이 없으면 403. 경로를 더하거나 빼는 일은 **사용자가 요청할 때 cws-manager 가** 한다. carl-lee.dev 는 1단계 이름만 TLS 가 된다(`bustar-admin` 처럼 하이픈 이름을 쓴다).
- DB `bustar` 는 2026-12-03 생성(공용 PG 6시간 백업 포함). 접속 주소는 `deploy/dev/.env` 의 `DATABASE_URL`(컨테이너용 `cws-postgres:5432`) · `DATABASE_URL_HOST`(호스트용 `127.0.0.1:5432`).
- 터널을 거치면 공개 인터넷에 열린다(Cloudflare Access 미적용이 기본). 백오피스는 로그인으로 막고, 데모 계정 비밀번호는 공개 값으로 본다.

## 4. 연결 규칙

- 프런트 → 백엔드: REST JSON, `/api/v1/…`, JWT(Authorization 머리 또는 httpOnly 쿠키 — bustar-backend 가 정해 `api.md` 에 적는다). 오류 꼴은 하나.
- 백엔드 → 체인: `docs/chain-api.md` 의 HTTP 계약. 체인 호출은 느리고 실패할 수 있다 — 백엔드는 요청 번호(멱등 키)를 붙이고, 결과(서명 · 탐색기 링크 · 상태)를 DB 에 기록한다. 데모 모드에서는 미리 실행해 둔 서명으로 대체할 수 있고, 대체했다는 표시를 응답에 싣는다.
- 업무 규칙(점수 · 시뮬 · 승인 · 상태 전이)은 백엔드에만. 화면은 다시 계산하지 않는다. 체인 규칙(화이트리스트 · 동결 · 소각)은 프로그램에만.
- 모든 화면 · 응답의 데이터는 가상이다: "가상 데이터 · 모의 연동 · 원금 비보장" 표시를 지우지 않는다.

## 5. 비밀값

| 비밀 | 어디에 | 누가 넣나 |
|---|---|---|
| DB 접속 주소 | `deploy/dev/.env`(600, git 제외) | cws-manager 가 만든 값을 사용자 확인 후 |
| `ANTHROPIC_API_KEY` | `deploy/dev/ai.env`(600, git 제외 — 따로 둔 까닭: 사용자가 직접 편집) | 사용자 |
| JWT 서명 열쇠 | `deploy/dev/.env` | bustar-backend 가 무작위 생성(출력하지 않음) |
| 게이트웨이 전용 값(`BUSTAR_CHAIN_TOKEN` 사본 · `SOLANA_RPC_URL`) | `deploy/dev/chain.env`(600, git 제외 — bustar-chain 컨테이너는 이 파일만 받는다. 토큰을 바꾸면 `.env` 와 함께) | bustar-solanadev(2026-12-05 분리) |
| 투자자 수탁형 지갑 비밀키(D-31) | PostgreSQL `custodial_wallets` 에 **AES-256-GCM 암호문**으로만. 암호화 열쇠 `BUSTAR_WALLET_ENCRYPTION_KEY` 는 `deploy/dev/chain.env`(게이트웨이만) — 백엔드 · DB 에 없음. 백업 NAS `wallet-backup-devnet/` | bustar-solanadev(열쇠 · 암호화) · bustar-backend(저장) |
| `GOOGLE_CLIENT_ID`(공개 값) | `deploy/dev/.env` | 사용자(Google Cloud 콘솔에서 생성) |
| devnet 지갑 키쌍 | `/root/.config/bustar/solana/*.json`(700/600, 저장소 밖) → bustar-chain 컨테이너에 읽기 전용으로 | bustar-solanadev 가 생성. **공개키만** 보고 |

저장소에 `.env` · 키 파일을 넣지 않는다. 비밀값을 출력 · 로그 · 응답 · 보고에 적지 않는다.

## 6. 정해지지 않은 것

- 데모 당일 배포 형태(개발 서버 그대로 / 빌드한 정적 파일 + 컨테이너) — cws-manager 와 pmo 가 12-09 전에 정한다.
- ~~git 원격 위치~~ — 2026-12-03 확정: https://github.com/karriz-dev/bustar (**공개 저장소**, push 는 SSH, 사용자가 시킬 때만). 기본 가지 `main`.
- 체인 게이트웨이를 TS 로 따로 두는 것(기본안). Go 에서 직접 체인을 부르는 쪽으로 바꾸면 2 · 3 · 4 절을 고친다.
