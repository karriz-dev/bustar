# BUSTAR API 계약 (프런트 ↔ 백엔드)

갱신: 2026-12-06(KST) — **더함(1차 제출 첫 관통)**: 정정 diff(T09, §6.6 — 신고서 판에 `kind` · `statements`, 시드 종목의 첫 초안은 v1 발행사 원안 + v2 STAR 초안), 홍보 문구 3분류(T10, §5.5 — 승인 전에 모든 홍보 문구 심사 필요, 409 `ADS_NOT_REVIEWED`), 매출 원장 · 가상 판매 배치 · 판매율(S8, §5.6), 정산 · 분배 · 소각(S9, §5.7), 공개 종목 `sales` · `settlement`(§5.1), 리셋 `preset: "scored"`(§7, 녹화용 72점 상태), 필수 점검 8개(`salesAssumptionBasis`, §6.5). 바뀜: 전이 표의 `open_subscribe` · `start_ops` 는 가상 판매 배치가 함께 기록(§1.7). 이전: 2026-12-05(KST) — **K23 로 하나 바뀜**: 투자자 역할은 콘솔 주소(`/events` · `/events/{id}` · `/score/catalog`)에서 403, 시뮬레이션은 승인 뒤 종목만(§4.12, 승인 전 403 `NOT_DISCLOSED`). **더함**: 공개 종목 `metrics`(D-24, §5.1), 광고 심사로 · 승인(T11, §5.2), 투자자 M4 계약 초안(§5.3), 체인 주소(§5.4, 운영자), T07 · T08 구현(§6.4 · §6.5 — 초안에 칸 더함), 하루 상한 0 = 없음(D-20, §6.1), 리셋 `preset`(§7), 오류 코드(§1.5). 이전: 2026-12-04 — **더하기만**: 공개 읽기 `GET /public/events` · `/public/events/{code}`(§5.1), 프록시 뒤 클라이언트 IP(§1.8), STAR Agent 기반(§6 — 연결 확인 · 사용량, `agent` 꼴, 429 `AI_LIMIT_REACHED`), T07 · T08 계약 초안(§6.4 · §6.5), health `ai.model` · `ai.cacheOnly`, 재채점 규칙 한 줄(§4.11). M1 주소 · 응답 꼴은 그대로. 이전: 2026-12-03 최초 작성(공통 · 인증 · health · M1 · 데모 리셋). 작성 · 관리: bustar-backend

- 이 문서는 프런트(`frontend/apps/web` · `apps/admin`)와 백엔드(`backend/`, bustar-api)의 계약이다. 백엔드가 쓰고 관리한다. 프런트는 바꿔 달라고 요청만 한다.
- 계약을 바꾸면 위 "갱신" 줄과 §9 변경 기록에 적는다. 적힌 것만 믿는다 — 응답에 있어도 여기 없는 칸은 바뀔 수 있다.
- 일정: M1 12-05(이 판), M2 · M4 12-07, M3 12-08(plan.md T26).
- **모든 데이터는 가상이다.** 실제 기관(DART · 예탁원 · 증권사 · 신탁 · 예매처 · PG) 연동은 모의다.

## 1. 공통

### 1.1 주소 · 형식

| 항목 | 값 |
|---|---|
| 기준 주소 | 같은 출처 `/api/v1` (Vite 가 `/api` 를 `http://127.0.0.1:18400` 으로 넘김) |
| 본문 | JSON(UTF-8), 칸 이름 camelCase. 요청 본문은 엄격하게 읽는다 — **모르는 칸이 있으면 400** |
| 돈 | 원 단위 정수(`750000000`). 소수 없음 |
| 비율 | `Rate` 객체 `{ "bp": 6528, "pct": 65.3 }` — 아래 1.2 |
| 날짜 · 시각 | 날짜 `"2027-08-07"`, 시각 RFC 3339 UTC(`"2026-12-03T23:33:25Z"`) |
| ID | UUID 문자열. 시드 종목 · 계정은 리셋 뒤에도 같은 ID(§7) |
| 요청 번호 | 응답 머리 `X-Request-Id`. 오류 본문의 `requestId` 와 같다. 문제를 알릴 때 이 값을 준다 |

### 1.2 비율(`Rate`)과 표시

```json
{ "bp": 6528, "pct": 65.3 }
```

- `bp`: 0.01% 단위 정수(10000 = 100%). 슬라이더 위치 · 비교용.
- `pct`: **소수 첫째 자리까지 이미 반올림한 퍼센트**(표시용). 둘 다 백엔드가 정확한 분수에서 각각 반올림한다(0 에서 먼 쪽).
- 화면은 다시 계산하지 않는다. `pct` 를 design.md §4.5 규칙(`formatPercent` — 부호 + / U+2212, 끝의 .0 빼기)으로 적기만 한다. 금액은 원 정수를 `formatWon` 으로.
- 수익률은 **반올림 전 금액으로 정확히** 계산한다(D-18 기본값): 85% → +14.2%, 30% → −13.5%. 덱 05A 의 +14.0% · −12.5% 와 다르다(덱 수정 대상, requirements.md 덱 정합 메모 2).

### 1.3 인증 — `Authorization: Bearer`

**정한 것: 토큰은 `Authorization: Bearer <accessToken>` 머리로 보낸다. 쿠키는 쓰지 않는다.**

- 까닭: 두 SPA 가 각자 같은 출처 `/api` 로 부르므로 CORS · 쿠키 도메인 설정이 필요 없고, 쿠키를 안 쓰니 CSRF 방어가 따로 필요 없다. 되돌리기도 쉽다(나중에 httpOnly 쿠키로 바꾸면 이 절을 고친다).
- 토큰 보관: 프런트가 메모리(Zustand) + `sessionStorage` 정도로 둔다(탭을 닫으면 끝). `localStorage` 는 권하지 않는다. 데모 데이터는 가상이고 토큰에는 세션 번호 · 계정 · 역할만 있다.
- 유효 시간: **12시간**(`expiresAt`). 발표 중 만료되지 않게 길게 잡았다(위험 K19). 만료 · 로그아웃 뒤에는 `401 SESSION_EXPIRED`.
- 서버는 요청마다 세션이 살아 있는지 DB 에서 본다 — 로그아웃하면 그 토큰은 바로 죽는다.
- 401 을 받으면(`UNAUTHENTICATED` · `SESSION_EXPIRED`) 로그인 화면으로 보낸다. 403 `FORBIDDEN` 은 역할이 맞지 않는 것.

### 1.4 역할

| `role` | 이름(`roleLabel`) | 데모 계정 | 메모 |
|---|---|---|---|
| `operator` | 운영자 | `operator` | 모든 일 · 데모 리셋 |
| `issuer` | 발행사 | `issuer` | 행사 등록 · 입력 수정 · 채점 · 구조 설계(Maker) |
| `broker` | 증권사 | `broker` | 채점 보기 · (M2) 승인 Checker |
| `trustee` | 신탁 | `trustee` | 보기 · (M4) 사업비 인출 · 정산 Checker |
| `investor` | 투자자 | `investor-a` · `investor-b`(KYC 완료) · `investor-x`(비인가) | 공개 종목(§5.1) · 승인 뒤 종목의 시뮬(§4.12) · (M4) 내 청약 · 내 지갑(§5.3). **콘솔 주소(§4 · §6 · §5.4)는 403**(K23, D-25) |

- 데모 계정 비밀번호(모두 같음, **공개 값**): `bustar-demo-2026`. 운영자가 `BUSTAR_DEMO_PASSWORD` 로 바꿀 수 있다 — 바꾸면 이 줄이 틀린다.
- `kycStatus`: `verified`(KYC 완료) · `none`(비인가) · `n/a`(투자자 아님). `walletLabel` 은 `docs/chain-api.md` §1.1 의 지갑 이름(`issuer` · `investor-a` …).
- **권한은 서버가 막는다.** 화면이 단추를 숨기는 것은 편의일 뿐이다.

### 1.5 오류 꼴(하나뿐)

```json
{
  "error": {
    "code": "STATE_CONFLICT",
    "message": "지금 상태(구조 설계)에서는 할 수 없는 일입니다.",
    "requestId": "29Y0RCzPAEPEYmekPM-fiRBKRoeJL9cHFCV5dUmj0JY",
    "details": { "status": "structured", "action": "score", "allowedActions": ["update_input", "structure", "draft_filing"] }
  }
}
```

- `message` 는 화면에 그대로 보여도 되는 한국어 문장이다. 내부 오류 글 · SQL · 스택은 싣지 않는다.
- `details` 는 코드에 따라 있거나 없다.

| HTTP | `code` | 언제 | `details` |
|---|---|---|---|
| 400 | `BAD_REQUEST` | JSON 이 깨짐 · 모르는 칸 · 형식이 틀림 · 잘못된 쿼리 | — |
| 401 | `UNAUTHENTICATED` | 토큰 없음 · 서명이 틀림 | — |
| 401 | `SESSION_EXPIRED` | 토큰 만료 · 로그아웃한 세션 | — |
| 401 | `INVALID_CREDENTIALS` | 로그인 아이디 · 비밀번호가 틀림(어느 쪽인지 알리지 않음) | — |
| 403 | `FORBIDDEN` | 역할이 맞지 않음 | — |
| 404 | `NOT_FOUND` | 없는 주소(데모 모드가 꺼졌을 때 데모 주소 포함) | — |
| 404 | `EVENT_NOT_FOUND` | 종목 없음 | — |
| 404 | `SCORE_NOT_FOUND` | 아직 채점 기록 없음 | — |
| 409 | `STATE_CONFLICT` | 지금 상태에서 허용되지 않는 일(§1.7 전이 표) | `status` · `action` · `allowedActions` |
| 409 | `DUPLICATE` | 같은 종목 코드가 이미 있음 | — |
| 409 | `MAKER_CHECKER` | 만든 사람(광고 심사로 보낸 사람)과 승인한 사람이 같음(§5.2) | — |
| 409 | `FILING_INCOMPLETE` | 신고서 필수 기재가 빠짐 — 광고 심사로 · 승인 못 함(§5.2) | `version` · `failedChecks`(점검 key 목록) · `missing` |
| 403 | `NOT_DISCLOSED` | 투자자 역할이 승인 전 종목의 투자 정보(시뮬)를 요청(D-24, §4.12) | `disclosed: false` · `notice` · `reason: "before_approval"` |
| 409 | `ADS_NOT_REVIEWED` | 광고 심사(3분류)를 받지 않은 홍보 문구가 있어 승인 못 함(§5.2 · §5.5) | `pendingCodes`(문구 코드 목록) |
| 404 | `PROMO_NOT_FOUND` | 없는 홍보 문구 코드(§5.5) | — |
| 404 | `SETTLEMENT_NOT_FOUND` | 아직 정산 기록 없음(§5.7) | — |
| 403 | `KYC_REQUIRED` | (M4 초안) KYC 완료가 아닌 투자자의 청약(§5.3) | — |
| 404 | `FILING_NOT_FOUND` | 아직 신고서 초안 없음(§6.5) | — |
| 502 | `CHAIN_FAILED` | 체인 게이트웨이가 요청을 거절(4xx). **체인 거부(Hook 등)는 오류가 아니라 200 + `chain.ok: false`**(§5.4) | `layer` · `code` · `message` · `gatewayStatus` · `requestKey` |
| 503 | `CHAIN_FAILED` | 게이트웨이 5xx(RPC 장애 · 착지 확인 실패) — 같은 요청을 다시 보내면 같은 키로 이어 한다 | 위와 같음 |
| 503 | `CHAIN_UNAVAILABLE` | 게이트웨이에 닿지 못함 · 토큰 미설정 | — |
| 413 | `PAYLOAD_TOO_LARGE` | 본문 1MB 초과 | — |
| 422 | `VALIDATION_FAILED` | 입력값 검사 실패 | `fields: [{ field, message }]` — `field` 는 칸 이름(등록 때는 `input.projectCost` 꼴) |
| 429 | `RATE_LIMITED` | 너무 많은 요청 — 클라이언트 IP(§1.8)당 분당: 로그인 20 · 공개 읽기 300 · STAR Agent 주소 30. 머리 `Retry-After`(초) | — |
| 429 | `AI_LIMIT_REACHED` | STAR Agent 하루 호출 상한(§6.1). **대체 응답이 `details.fallback` 에 있다** — 화면은 그것을 "대체 응답" 배지로 보여 주면 된다. 머리 `Retry-After`(초, 다음 KST 0시까지) | `scope`(`user` · `global`) · `limit` · `used` · `resetAt` · `fallback`(그 주소의 200 응답과 같은 꼴, `agent.source: "fallback"`) |
| 500 | `INTERNAL` | 서버 문제 — `requestId` 를 알려 주세요 | — |
| 503 | `DB_UNAVAILABLE` | DB 에 아직 붙지 않음(기동 직후 · DB 장애) | — |

### 1.6 규제 표시(`disclosure`)

종목에 관한 응답(종목 · 채점 · 보강 · 시뮬)마다 싣는다. 화면은 이 값을 지우거나 흐리게 하지 않는다(design.md `DataNotice` · `FlagBadge`).

```json
"disclosure": {
  "virtualData": true,
  "mockIntegration": true,
  "principalProtected": false,
  "referralReward": "ticket_or_visit_only",
  "lines": ["화면 예시 · 가상 데이터 · 모의 연동", "원금이 보장되지 않습니다.", "공유 보상은 예매 · 방문에만 연결되며 청약 전환에는 보상이 없습니다."]
}
```

### 1.7 종목 상태와 전이

행사 1건 = 증권 1종목. 상태는 `{ "code": "scored", "label": "채점" }` 꼴로 준다. 응답의 `allowedActions` 는 **지금 상태에서** 할 수 있는 일이다(역할은 따로 거른다). 표에 없는 전이는 `409 STATE_CONFLICT`.

| 순서 | `status.code` | `label` |
|---|---|---|
| 1 | `registered` | 등록 |
| 2 | `scored` | 채점 |
| 3 | `structured` | 구조 설계 |
| 4 | `filing_draft` | 신고서 작성 |
| 5 | `ad_review` | 광고 심사 |
| 6 | `approved` | 승인 |
| 7 | `issued` | 발행 |
| 8 | `subscription` | 청약 · 배정 |
| 9 | `operating` | 운영 |
| 10 | `settled` | 정산 |
| 11 | `distributed` | 분배 |
| 12 | `closed` | 소각 · 종료 |

| 행동(`allowedActions` 값) | 어디서 → 어디로 | 역할 | 주소 |
|---|---|---|---|
| `update_input` | 등록 · 채점 · 구조 설계 → **등록** | 발행사 · 운영자 | `PUT /events/{id}/input` |
| `score` | 등록 · 채점 → 채점 | 발행사 · 운영자 · 증권사 | `POST /events/{id}/score` |
| `structure` | 채점 · 구조 설계 → 구조 설계 | 발행사 · 운영자 | `POST /events/{id}/structure` |
| `draft_filing` | 구조 설계 · 신고서 작성 → 신고서 작성 | 발행사 · 운영자 | `POST /events/{id}/filing/draft`(§6.5) |
| `submit_ads` | 신고서 작성 · 광고 심사 → 광고 심사 | 발행사 · 운영자 | `POST /events/{id}/ads/submit`(§5.2) |
| `approve` | 광고 심사 → 승인(Maker/Checker) | 증권사 · 운영자 | `POST /events/{id}/approve`(§5.2) |
| `issue` | 승인 → 발행(체인 mint) | 운영자 | `POST /events/{id}/issue`(§5.4) |
| `open_subscribe` · `start_ops` | 발행 → 청약 · 배정 → 운영 | 운영자 | **따로 부르지 않는다** — 첫 가상 판매 배치(`POST /events/{id}/sales/batch`, §5.6)가 같은 트랜잭션에서 두 전이를 기록한다(배정 결과는 시드 · 모의, R4.10) |
| `settle` | 운영 → 정산 | 운영자 · 신탁 | `POST /events/{id}/settle`(§5.7) |
| `distribute` | 정산 → 분배(체인) | 운영자 | `POST /events/{id}/distribute`(§5.7) |
| `close` | 분배 → 소각 · 종료(체인) | 운영자 | `POST /events/{id}/close`(§5.7) |

### 1.8 클라이언트 IP · 횟수 제한

요청 길: 브라우저 → Cloudflare → 터널 → Vite 프록시 → bustar-api. 횟수 제한(§1.5 `RATE_LIMITED`)은 **실제 클라이언트 IP** 로 센다.

- 직전 상대(TCP)가 믿는 프록시(루프백 · `cws-shared` 망 `172.19.0.0/16`, 환경변수 `BUSTAR_TRUSTED_PROXIES`)일 때만 머리를 본다: ① `CF-Connecting-IP`(Cloudflare 가 덮어쓰는 한 IP) ② 없으면 `X-Forwarded-For` 를 **오른쪽부터** 읽어 믿는 프록시가 아닌 첫 IP(왼쪽은 클라이언트가 마음대로 넣을 수 있어 쓰지 않는다).
- 그 밖에서 온 요청은 머리를 모두 무시하고 TCP 상대 주소를 쓴다. 프런트가 따로 할 일은 없다(Vite 프록시는 머리를 그대로 넘긴다 — 2026-12-04 확인).

## 2. health

### `GET /api/v1/health` — 인증 없음

DB 가 없어도 **늘 200** 이고 DB 상태를 싣는다. `status` 는 DB 가 붙어 있으면 `ok`, 아니면 `degraded`.

```json
{
  "status": "ok",
  "service": "bustar-api",
  "version": "dev",
  "time": "2026-12-03T23:31:05.273972016Z",
  "uptimeSeconds": 0,
  "demo": true,
  "db": { "status": "up", "latencyMs": 0, "migrationsApplied": 1 },
  "ai": { "configured": true, "model": "claude-sonnet-5-5", "cacheOnly": false },
  "rulesVersion": "deck-repro-2026-12-03"
}
```

- `db.status`: `up` · `down` · `unconfigured`. `down` 이면 `db.lastError` 에 분류(`network` · `timeout` · `auth` · `pg:<SQLSTATE>`)만 싣는다.
- `ai.configured`: Claude 키가 있는가(값은 싣지 않는다). `false` 면 STAR Agent 는 늘 대체 응답. `ai.cacheOnly`: 캐시 전용 모드(§6.1).

## 3. 인증

### `POST /api/v1/auth/login` — 인증 없음, 분당 20회/IP

요청:

```json
{ "username": "issuer", "password": "bustar-demo-2026" }
```

응답 200(`Cache-Control: no-store`):

```json
{
  "accessToken": "<JWT>",
  "tokenType": "Bearer",
  "expiresAt": "2026-12-04T11:33:25.473169521Z",
  "user": {
    "id": "b0000000-0000-4000-8000-000000000002",
    "username": "issuer",
    "displayName": "데모 발행사(기획사)",
    "role": "issuer",
    "roleLabel": "발행사",
    "kycStatus": "n/a",
    "walletLabel": "issuer"
  }
}
```

오류: 401 `INVALID_CREDENTIALS`, 429 `RATE_LIMITED`, 503 `DB_UNAVAILABLE`.

### `POST /api/v1/auth/logout` — 로그인 필요

204(본문 없음). 그 토큰은 바로 쓸 수 없다.

### `GET /api/v1/auth/me` — 로그인 필요

```json
{ "user": { "id": "…", "username": "issuer", "displayName": "데모 발행사(기획사)", "role": "issuer", "roleLabel": "발행사", "kycStatus": "n/a", "walletLabel": "issuer" }, "expiresAt": "2026-12-04T11:33:25Z" }
```

### `GET /api/v1/auth/demo-accounts` — 인증 없음, 데모 모드에서만(아니면 404)

로그인 화면의 "데모 계정 고르기"용. 비밀번호는 싣지 않는다(§1.4 의 공개 값).

```json
{ "demo": true, "accounts": [ { "id": "…", "username": "operator", "displayName": "데모 운영자", "role": "operator", "roleLabel": "운영자", "kycStatus": "n/a", "walletLabel": "" }, "… 7개" ] }
```

## 4. M1 — 행사 등록 · STAR Score · 판매율 시뮬레이션 · 보강

데모 흐름(S1 → S2): 목록에서 WAVE-27 → 상세(입력 폼 채움) → (입력 수정) → **채점 72 · 조건부추진** → 슬라이더(시뮬) → **보강 토글 78** → 구조 설계 확정.

### 4.1 채점 입력(`input`)

`score.Input`. 등록 · 입력 수정 · 상세 응답이 같은 꼴을 쓴다. 매출 모형은 덱 05A 의 가정이다: **티켓 매출만 판매율에 비례**하고 협찬 · F&B/MD 매출과 사업비는 고정.

| 칸 | 이름 | 단위 · 값 | WAVE-27 |
|---|---|---|---|
| **사업 · 매출** | | | |
| `projectCost` | 사업비 | 원, > 0 | 750000000 |
| `ticketCapacity` | 판매 가능 티켓 | 장 | 16000 |
| `ticketPrice` | 티켓 평균 단가 | 원 | 45000 |
| `sponsorRevenue` | 협찬 매출 총액(선입금 포함) | 원 | 200000000 |
| `fnbMdRevenue` | F&B · MD 매출 | 원 | 80000000 |
| `baseSellThroughBp` | 기본 판매율 가정 | bp | 8500 |
| `prevYearSellThroughBp` | 전년 동급 행사 판매율 | bp, 0 = 실적 없음 | 8500 |
| **조달 · 구조** | | | |
| `unitPrice` | 1주 가격 | 원 | 10000 |
| `units` | 모집 주수 | 주 | 40000 |
| `subordinatedAmount` | 발행인 후순위 자기투자 | 원 | 200000000 |
| `sponsorPrepayAmount` | 협찬 선입금(≤ 협찬 매출) | 원 | 150000000 |
| `sponsorPrepayConfirmed` | 협찬 선입금 확정(false = LOI) | bool | false (보강 토글) |
| `investorProfitShareBp` | 이익 중 투자자 몫 | bp | 4000 |
| `rainInsurance` | 우천 · 취소 보험 | bool | false (보강 토글) |
| `milestoneDrawdown` | 신탁 보관 + 마일스톤별 사업비 인출 | bool | true |
| `thirdPartyCustody` | 청약금 · 매출금 제3자(신탁) 보관 | bool | true |
| `principalFirst` | 투자자 원금 우선 회수 순서 명시 | bool | true |
| `salesDataLinked` | 예매처 · PG 매출 연동 공시 | bool | true |
| `termMonths` | 발행부터 청산까지 | 개월, 1~120 | 4 |
| `settlementProcedure` | 정산 · 분배 · 소각 절차 명시 | bool | true |
| `refundOnUndersubscription` | 모집 미달 시 전액 반환 | bool | false |
| **위험 · 거래상대방** | | | |
| `venue` | 장소 | `indoor`(실내) · `outdoor`(야외) | outdoor |
| `eventDays` | 행사 일수 | 일 | 2 |
| `headlinerConfirmed` | 핵심 콘텐츠(헤드라이너 · 입점 브랜드) 확정 | bool | false |
| `issuerPriorEditions` | 발행인 동급 행사 개최 실적 | 회 | 2 |
| `artistContractSigned` | 출연 · 입점 계약 체결 | bool | true |
| `venueContractSigned` | 대관(장소) 계약 체결 | bool | true |
| `sponsorTier` | 협찬사 구분 | `listed_or_public` · `general` · `none` | general |
| `brokerStatus` | 증권사(계좌관리기관) | `confirmed` · `negotiating` · `none` | negotiating |
| `trusteeStatus` | 신탁(청약금 보관) | `confirmed` · `negotiating` · `none` | negotiating |
| **규제 · 공시** | | | |
| `conflictDisclosed` | 이해상충 · 발행인 후순위 투자 기재 | bool | false (M2 누락 점검이 잡는 항목) |
| `perksSeparated` | 투자자 혜택(Perk)을 증권과 분리 | bool | true |
| `referralTicketOnly` | 공유 보상은 예매 · 방문에만 | bool | true |
| `riskDisclosureWritten` | 원금 비보장 · 손실 시작 판매율 위험 고지 | bool | true |
| **시장 · 확장** | | | |
| `recurring` | 정례 개최 | bool | true |
| `localTourismLinked` | 부산 관광 · 지역 연계 | bool | true |

- 빠진 칸은 0 · false · "" 로 읽힌다(그래서 검사에 걸릴 수 있다). 폼은 상세 응답의 `input` 을 통째로 고쳐 보내면 된다.
- 422 `VALIDATION_FAILED` 의 `fields[].message` 는 칸 옆에 그대로 보여도 된다(예: "사업비는 0보다 큰 금액으로 적어 주세요.").

### 4.2 `GET /api/v1/score/catalog` — 콘솔 역할(운영자 · 발행사 · 증권사 · 신탁). 투자자 403(D-25)

채점 틀: 묶음 3 · 지표 10 · 만점 · 판정 구간 · 규칙 판(`rulesVersion`).

```json
{
  "rulesVersion": "deck-repro-2026-12-03",
  "max": 100,
  "bands": [50, 70, 85],
  "verdicts": [ { "min": 85, "max": 100, "verdict": { "code": "proceed", "label": "적극추진", "shortLabel": "적극추진", "guidance": "…" } }, "… 70~84 conditional · 50~69 restructure · 0~49 hold" ],
  "groups": [ { "key": "assetStability", "name": "자산안정성", "max": 35, "indicators": [ { "key": "assetRisk", "name": "자산위험", "max": 10 }, "…" ] }, "…" ],
  "note": "…"
}
```

지표 `key`: `assetRisk` · `cashFlowStability` · `counterpartyCredit`(자산안정성 35) / `creditEnhancement` · `structureFit` · `maturityRepayment`(구조화 35) / `issuanceFeasibility` · `regulatoryFit` · `marketability` · `scalability`(실행가능성 30).

### 4.3 종목(`Event`) 꼴

```json
{
  "id": "e0000000-0000-4000-8000-000000000027",
  "code": "WAVE-27",
  "name": "광안리 썸머 웨이브 페스티벌 2027",
  "scene": "FESTIVAL",
  "venueName": "광안리 해변 특설무대",
  "startsOn": "2027-08-07",
  "endsOn": "2027-08-08",
  "liquidationOn": "2027-09-22",
  "summary": "해변 음악 페스티벌 2일. …(가상 데이터).",
  "status": { "code": "registered", "label": "등록" },
  "allowedActions": ["update_input", "score"],
  "inputVersion": 1,
  "isSeed": true,
  "offering": { "unitPrice": 10000, "units": 40000, "amount": 400000000 },
  "latestScore": null,
  "input": { "…": "§4.1 — 상세 · 등록 · 입력 수정 응답에만" },
  "disclosure": { "…": "§1.6" },
  "createdAt": "2026-12-03T23:33:25.557326Z",
  "updatedAt": "2026-12-03T23:33:25.557326Z"
}
```

- `scene`: `FESTIVAL` · `STAGE` · `POP_UP`.
- `latestScore`: 마지막 채점 요약 `{ kind, total, verdict, inputVersion, stale, createdAt }` 또는 `null`. `stale: true` 면 채점 뒤 입력이 바뀌었다(다시 채점해야 함).
- `inputVersion`: 입력이 바뀔 때마다(입력 수정 · 구조 설계) 1씩 오른다.

### 4.4 `GET /api/v1/events?page=1&pageSize=20` — 콘솔 역할. 투자자 403 — 투자자는 §5.1(K23)

최근 것부터(시드는 WAVE-27 → YEONGDO-27 순). `pageSize` 1~100.

```json
{ "items": [ { "…": "Event(입력 칸 없음)" } ], "page": 1, "pageSize": 20, "total": 2 }
```

### 4.5 `POST /api/v1/events` — 행사 등록(S1), 발행사 · 운영자

```json
{
  "code": "WAVE-28",
  "name": "행사 이름",
  "scene": "FESTIVAL",
  "venueName": "장소",
  "startsOn": "2028-08-05",
  "endsOn": "2028-08-06",
  "liquidationOn": "2028-09-20",
  "summary": "소개",
  "input": { "…": "§4.1 전체" }
}
```

- `code`: 영문 대문자 · 숫자 · 하이픈 2~32자. 같은 코드가 있으면 409 `DUPLICATE`. 날짜 칸은 생략 가능.
- 201 + `Event`(상태 `registered`). 오류: 422(`fields[].field` 는 `code` · `name` · `scene` · `input.projectCost` 꼴).

### 4.6 `GET /api/v1/events/{id}` — 콘솔 역할. 투자자 403 — 투자자는 §5.1(K23)

200 + `Event`(`input` 포함).

### 4.7 `PUT /api/v1/events/{id}/input` — 입력 수정, 발행사 · 운영자

본문 = §4.1 의 `input` **전체**. 상태 등록 · 채점 · 구조 설계에서만(그 밖은 409). 성공하면 상태가 **등록**으로 돌아가고 `inputVersion` 이 오른다 → 다시 채점한다. 200 + `Event`.

### 4.8 `POST /api/v1/events/{id}/score` — 채점(S2), 발행사 · 운영자 · 증권사

본문 없음. 저장된 입력으로 채점하고 기록을 남긴다(덧붙이기). 상태 등록 · 채점 → **채점**. 200:

```json
{
  "event": { "id": "…", "code": "WAVE-27", "status": { "code": "scored", "label": "채점" }, "inputVersion": 1, "allowedActions": ["update_input", "score", "structure"] },
  "run": { "id": "…", "eventId": "…", "kind": "base", "inputVersion": 1, "inputHash": "…", "stale": false, "createdBy": "…", "createdAt": "…" },
  "result": {
    "rulesVersion": "deck-repro-2026-12-03",
    "total": 72,
    "max": 100,
    "verdict": { "code": "conditional", "label": "조건부추진", "shortLabel": "조건부", "guidance": "약한 지표를 보강하는 조건으로 추진합니다." },
    "bands": [50, 70, 85],
    "groups": [
      {
        "key": "assetStability", "name": "자산안정성", "score": 20, "max": 35,
        "indicators": [
          {
            "key": "cashFlowStability", "name": "현금흐름 안정성", "group": "assetStability", "score": 6, "max": 15, "weak": true,
            "items": [
              { "key": "prevYearBasis", "label": "판매율 가정의 근거(전년 동급 행사 실적)", "points": 2, "maxPoints": 2, "detail": "전년 판매율 85.0%" },
              { "key": "safetyMargin", "label": "안전 여유(기준 판매율 − 손익분기)", "points": 2, "maxPoints": 4, "detail": "기준 판매율 85.0% − 손익분기 65.3% — 30%p 이상 4 · 20%p 3 · 10%p 2 · 5%p 1" },
              { "key": "sponsorPrepay", "label": "협찬 선입금 확정", "points": 0, "maxPoints": 4, "detail": "선입금 확정 전(LOI) — 40% 이상 4 · 30% 3 · 20% 2 · 10% 1" },
              { "key": "rainInsurance", "label": "우천 · 취소 보험", "points": 0, "maxPoints": 2, "detail": "없음" },
              { "key": "nonTicketShare", "label": "티켓 외 매출 비중(기본 판매율)", "points": 2, "maxPoints": 3, "detail": "(협찬 + F&B · MD) / 총매출 = 31.4% — 40% 이상 3 · 25% 2 · 10% 1" }
            ]
          }
        ]
      }
    ],
    "keyFigures": {
      "baseSellThrough": { "bp": 8500, "pct": 85 },
      "baseReturn": { "bp": 1420, "pct": 14.2 },
      "breakEven": { "exists": true, "sellThrough": { "bp": 6528, "pct": 65.3 }, "note": "" },
      "lossStart": { "exists": true, "sellThrough": { "bp": 3750, "pct": 37.5 }, "note": "" }
    }
  },
  "source": "rules",
  "disclosure": { "…": "§1.6" }
}
```

- `groups` 는 3개, 지표는 모두 10개(위 예시는 하나만 보임). 지표 순서는 catalog 와 같다.
- `verdict.label`(조건부추진)은 점수판 배지, `shortLabel`(조건부)은 짧은 자리용. 판정은 백엔드 값을 그대로 쓴다.
- `weak`: 만점의 50% 미만(design.md IndicatorBar "보강 필요").
- `items`: 지표 안 채점 항목(규칙 기반 근거). 합 = 지표 점수. **LLM 근거 문장(T07)은 이 응답에 넣지 않고 따로 부른다** — §6.4(초안). 채점 응답은 지금처럼 바로 오고(룰 엔진), 근거 문장은 뒤따라 그린다. 점수는 바뀌지 않는다.
- `source: "rules"`: 점수는 룰 엔진만 낸다.
- `keyFigures.lossStart`: 이 판매율 **미만**에서 원금 손실("원금 손실 시작 37.5% 미만"). `exists: false` 면 0~100% 안에 없다(`note` 에 까닭, `sellThrough` 는 0% 또는 100%).

### 4.9 `GET /api/v1/events/{id}/score?kind=base|structured` — 콘솔 역할(운영자 · 발행사 · 증권사 · 신탁)

마지막 채점 기록(`kind` 생략 시 종류 무관). 꼴은 §4.8 과 같다. `run.stale: true` 면 기록 뒤 입력이 바뀌었다. 기록이 없으면 404 `SCORE_NOT_FOUND`.

### 4.10 `POST /api/v1/events/{id}/score/reinforce` — 보강 재채점(토글), 콘솔 역할

저장하지 않는 비교 계산이다(상태 무관, 토글할 때마다 불러도 된다). 본문(모든 칸 선택, 빠진 칸은 저장된 입력값):

```json
{ "subordinatedAmount": 200000000, "rainInsurance": true, "sponsorPrepayConfirmed": true }
```

- **본문이 비면 덱 04① 기본 보강**(`rainInsurance: true, sponsorPrepayConfirmed: true`).
- 후순위 토글은 `subordinatedAmount` 를 `0`(없음) 또는 원래 금액으로 보낸다.

200:

```json
{
  "event": { "…": "§4.8 event" },
  "comparison": {
    "applied": { "rainInsurance": true, "sponsorPrepayConfirmed": true },
    "before": { "…": "Result(§4.8 result) — 72" },
    "after": { "…": "Result — 78" },
    "totalDelta": 6,
    "deltas": [
      { "key": "cashFlowStability", "name": "현금흐름 안정성", "before": 6, "after": 10, "delta": 4 },
      { "key": "creditEnhancement", "name": "신용보강", "before": 15, "after": 17, "delta": 2 }
    ]
  },
  "source": "rules",
  "disclosure": { "…": "§1.6" }
}
```

- `deltas` 는 바뀐 지표만(design.md "↑+4"). 후순위를 0 으로 보내면 59 · 구조보완, 손실 시작이 손익분기(65.3%)와 같아진다 — `after.keyFigures` 로 슬라이더 기준선을 다시 그린다.

### 4.11 `POST /api/v1/events/{id}/structure` — 보강 적용 · 구조 설계 확정, 발행사 · 운영자

본문은 §4.10 과 같다(비면 기본 보강). 토글을 **입력에 저장**하고(`inputVersion` +1) 채점 기록(`kind: "structured"`)을 남긴다. 상태 채점 · 구조 설계 → **구조 설계**. 200 + §4.8 꼴(`run.reinforcement` 에 적용한 토글). WAVE-27 기본 보강 → `result.total` 78.

- **규칙(2026-12-04): 구조 설계 확정 뒤에는 다시 채점하지 않는다.** S3(신고서)에서 고친 기재 사항(예: 이해상충 · 발행인 후순위 기재)은 점수가 아니라 **신고서 누락 점검에만** 반영한다(§6.5). 까닭: 채점 규칙상 그 항목(3점)을 다시 채점하면 72 → 75(보강 78 → 81)가 되어 덱 숫자(72 → 78)가 깨진다. 전이 표로 막혀 있다 — 구조 설계에서 `score` 는 409, 신고서 작성부터는 `update_input` · `score` 모두 409.

### 4.12 `GET /api/v1/events/{id}/simulation?stepBp=100` — 판매율 슬라이더, 콘솔 역할 · 투자자는 승인 뒤 종목만

- 투자자 역할 + 승인(`approved`) 전 종목 → 403 `NOT_DISCLOSED`(`details: { disclosed: false, notice: "증권신고서와 함께 공시", reason: "before_approval" }` — §5.1 `metrics` 의 숨김 꼴과 같은 값). 승인 뒤(발행 · 청약 · 운영 · 정산 …)는 200(D-24, K23). 콘솔 역할은 늘 200.

슬라이더 한 번에 그릴 수 있게 0~100% 를 `stepBp` 간격(10 = 0.1% ~ 2500 = 25%, 기본 100 = 1%)으로 일괄 계산하고, 기준선 지점(기본 판매율 · 손익분기 · 손실 시작)을 행으로 끼워 넣는다. 저장된 입력 기준(보강 토글 비교는 §4.10).

```json
{
  "event": { "…": "§4.8 event" },
  "inputVersion": 1,
  "simulation": {
    "offering": 400000000,
    "subordinated": 200000000,
    "sponsorPrepay": 150000000,
    "fundingTotal": 750000000,
    "projectCost": 750000000,
    "fundingGap": 0,
    "investorProfitShare": { "bp": 4000, "pct": 40 },
    "baseSellThrough": { "bp": 8500, "pct": 85 },
    "breakEven": { "exists": true, "sellThrough": { "bp": 6528, "pct": 65.3 }, "note": "" },
    "lossStart": { "exists": true, "sellThrough": { "bp": 3750, "pct": 37.5 }, "note": "" },
    "base": { "…": "Row — 85%" },
    "sensitivity": [ { "…": "Row — 100%" }, { "…": "Row — 85%" }, { "…": "Row — 60%" }, { "…": "Row — 30%" } ],
    "stepBp": 100,
    "rows": [
      {
        "sellThrough": { "bp": 3750, "pct": 37.5 },
        "ticketsSold": 6000,
        "ticketRevenue": 270000000,
        "sponsorRevenue": 200000000,
        "fnbMdRevenue": 80000000,
        "totalRevenue": 550000000,
        "projectCost": 750000000,
        "operatingProfit": -200000000,
        "subordinatedAbsorbed": 200000000,
        "investorProfit": 0,
        "investorPayout": 400000000,
        "investorReturn": { "bp": 0, "pct": 0 },
        "zone": "absorbed",
        "markers": ["lossStart"]
      }
    ],
    "assumptions": ["티켓 매출만 판매율에 비례하고 협찬 · F&B · MD 매출과 사업비는 고정입니다(덱 05A 가정).", "…"]
  },
  "disclosure": { "…": "§1.6" }
}
```

- `rows`: 오름차순. `stepBp=100` 이면 101칸 + 기준선 2칸(37.5 · 65.28) = 103행.
- `markers`: `base`(기본 판매율) · `breakEven`(손익분기) · `lossStart`(원금 손실 시작) — 슬라이더 기준선 · 눈금.
- `zone`: `profit`(영업이익 ≥ 0) · `absorbed`(영업손실을 후순위가 모두 흡수, 투자자 0%) · `loss`(원금 손실 — design.md `Badge tone="danger"` "원금 손실").
- `investorProfit`: 투자자 손익(이익 배분 또는 −원금 손실), `investorPayout` = 모집액 + `investorProfit`.
- `sensitivity`: 덱 05A 민감도 표(100 · 기본 · 60 · 30%, 내림차순). WAVE-27 값:

| 판매율 | `totalRevenue` | `operatingProfit` | `investorReturn.pct` | `zone` |
|---|---|---|---|---|
| 100% | 1,000,000,000 | +250,000,000 | 25 | profit |
| 85%(base) | 892,000,000 | +142,000,000 | 14.2 | profit |
| 60% | 712,000,000 | −38,000,000 | 0 | absorbed |
| 30% | 496,000,000 | −254,000,000 | −13.5 | loss |

- `fundingGap` = 사업비 − 조달 합계(0 이면 맞음). 0 이 아니면 화면에 경고로 보여도 된다.

## 5. 공개 종목 · 승인 · 투자자(M4) · 체인(M3)

### 5.1 공개 종목 읽기 — 로그인 없음, 클라이언트 IP(§1.8)당 분당 300회

투자자 웹뷰의 종목 페이지는 공유 링크로 들어오는 홍보 페이지라 로그인 없이 읽는다. `Authorization` 머리를 붙여도 무시한다. 응답 머리 `Cache-Control: no-cache`.

#### `GET /api/v1/public/events?page=1&pageSize=20`

```json
{ "items": [ { "…": "PublicEvent" } ], "page": 1, "pageSize": 20, "total": 2 }
```

순서 · 쪽 나눔은 §4.4 와 같다.

#### `GET /api/v1/public/events/{code}` — 예: `/public/events/WAVE-27`(대소문자 무관)

200 + `PublicEvent`. 없으면 404 `EVENT_NOT_FOUND`.

#### `PublicEvent` 꼴 — 인증된 `Event`(§4.3)에서 내부 칸을 뺀 **허용 목록**

```json
{
  "id": "e0000000-0000-4000-8000-000000000027",
  "code": "WAVE-27",
  "name": "광안리 썸머 웨이브 페스티벌 2027",
  "scene": "FESTIVAL",
  "venueName": "광안리 해변 특설무대",
  "startsOn": "2027-08-07",
  "endsOn": "2027-08-08",
  "liquidationOn": "2027-09-22",
  "summary": "…(가상 데이터).",
  "status": { "code": "registered", "label": "등록" },
  "offering": { "unitPrice": 10000, "units": 40000, "amount": 400000000 },
  "metrics": { "disclosed": false, "notice": "증권신고서와 함께 공시", "reason": "before_approval" },
  "sales": null,
  "settlement": null,
  "disclosure": { "…": "§1.6 — 늘 싣는다" },
  "createdAt": "…",
  "updatedAt": "…"
}
```

같은 칸은 §4.3 과 뜻 · 꼴이 같다. **뺀 칸과 까닭**:

| 뺀 칸 | 까닭 |
|---|---|
| `input` | 채점 입력 전체 — 증권사 · 신탁 협상 상태(`negotiating`), 협찬 LOI, 이해상충 기재 누락 같은 내부 판단 · 미확정 정보 |
| `latestScore` | STAR Score 는 발행 심사용 내부 점수다. 투자자에게 점수 · 판정("조건부추진")을 보이면 등급 · 투자 권유로 읽힐 수 있다 — **투자자 앱에는 점수 · 등급 · 지표가 어디에도 없다(D-25)**. `metrics` 에도 없다 |
| `allowedActions` | 콘솔 업무 흐름(누가 무엇을 할 수 있나) |
| `inputVersion` · `isSeed` | 내부 관리 값 |

- 칸을 더할 때는 허용 목록에 하나씩 더하고 여기 적는다(인증된 `Event` 에 칸이 생겨도 공개 꼴에는 저절로 생기지 않는다).
- 모든 종목을 상태와 함께 보인다(데모 데이터는 가상). `offering`(모집 조건)은 늘 싣고, **위험 숫자 · 수익률은 `metrics` 에 승인 뒤에만**(D-24).

#### `metrics` — 투자 정보(D-24)

승인(`approved`) **전**(등록 · 채점 · 구조 설계 · 신고서 작성 · 광고 심사): 아래 세 칸만. 값 칸은 `null` 이 아니라 **아예 없다**.

```json
"metrics": { "disclosed": false, "notice": "증권신고서와 함께 공시", "reason": "before_approval" }
```

승인 **뒤**(승인 · 발행 · 청약 · 운영 · 정산 · 분배 · 종료): 저장된 M1 채점 기록(구조 설계 확정 판)의 값 그대로. 화면은 다시 계산하지 않는다.

```json
"metrics": {
  "disclosed": true,
  "notice": "승인된 증권신고서의 값입니다 · 가상 데이터 · 원금 비보장",
  "asOf": "2026-12-05T14:25:51.21Z",
  "baseSellThrough": { "bp": 8500, "pct": 85 },
  "baseReturn": { "bp": 1420, "pct": 14.2 },
  "breakEven": { "exists": true, "sellThrough": { "bp": 6528, "pct": 65.3 }, "note": "" },
  "lossStart": { "exists": true, "sellThrough": { "bp": 3750, "pct": 37.5 }, "note": "" },
  "subordinatedAmount": 200000000,
  "investorProfitShare": { "bp": 4000, "pct": 40 },
  "sensitivity": [
    { "sellThrough": { "bp": 10000, "pct": 100 }, "totalRevenue": 1000000000, "operatingProfit": 250000000, "investorReturn": { "bp": 2500, "pct": 25 }, "zone": "profit", "isBase": false },
    { "sellThrough": { "bp": 8500, "pct": 85 }, "…": "기본 판매율 행", "isBase": true },
    { "…": "60%" }, { "…": "30% — zone loss" }
  ]
}
```

| 칸 | 뜻 |
|---|---|
| `disclosed` | `false` 면 `notice` 를 숫자 자리에 그대로 보인다 |
| `reason` | `disclosed: false` 일 때만: `before_approval`(승인 전) · `not_available`(승인 뒤인데 근거 기록을 못 읽음 — 생기면 백엔드 문제) |
| `asOf` | 근거 채점 기록 시각 |
| `baseSellThrough` · `baseReturn` · `breakEven` · `lossStart` | §4.8 `keyFigures` 와 같은 꼴(`Threshold`: `exists` · `sellThrough` · `note`) |
| `subordinatedAmount` | 발행인 후순위 자기투자(원) — WAVE-27 2억 |
| `investorProfitShare` | 이익 중 투자자 몫 |
| `sensitivity` | 덱 05A 민감도 표 4행(§4.12 `sensitivity` 와 같은 값 + `isBase`). `zone`: `profit`(이익 배분) · `absorbed`(후순위가 손실 흡수 — 투자자 0%) · `loss`(원금 손실) |

- 슬라이더(0~100% 격자)는 승인 뒤 투자자 로그인으로 §4.12 를 부른다.

#### `sales` — 판매율 공시(S8, R4.3) — 2026-12-06 더함

승인 뒤 종목이고 매출 원장(§5.6)이 있을 때만 객체, 아니면 `null`. **가상 예매 데이터 · 모의 연동**(`virtual: true`, `notice` 를 숫자 옆에 그대로).

```json
"sales": {
  "virtual": true, "notice": "가상 예매 데이터 · 모의 연동",
  "asOf": "2026-12-06T03:10:00Z",
  "sellThrough": { "bp": 8500, "pct": 85 },
  "ticketsSold": 13600, "ticketCapacity": 16000,
  "breakEven": { "exists": true, "sellThrough": { "bp": 6528, "pct": 65.3 }, "note": "" },
  "sponsor": { "confirmed": 200000000, "target": 200000000 },
  "history": [ { "batchNo": 1, "label": "1차 예매(D-45)", "at": "…", "sellThrough": { "bp": 2975, "pct": 29.8 } }, "…" ]
}
```

- `breakEven` 은 승인된 채점 기록의 값(§4.8 `keyFigures.breakEven` — 화면의 65.3% 선). `history` 는 배치마다 누적 판매율(오름차순).
- 점수 · 등급은 여기에도 없다(D-25).

#### `settlement` — 정산 보고서 공시(S9, R4.5 최소) — 2026-12-06 더함

정산(§5.7) 뒤에만 객체, 아니면 `null`. 값은 §5.7 `settlement` 에서 `revenue` · `projectCost` · `operatingProfit` · `investor`(`principal` · `profit` · `payout` · `return` · `perUnitPayout`) · `zone` · `createdAt` · `notice` 만 싣는다.
- 시드로 보기: 기본 시드는 WAVE-27 등록 · YEONGDO-27 채점 → 둘 다 `disclosed: false`. `POST /admin/demo/reset {"preset":"approved"}`(§7) 이면 WAVE-27 이 승인(72 → 구조 설계 78 판) → `disclosed: true`, YEONGDO-27 은 그대로 `false`. 또는 §5.2 승인을 실제로 거친다.

### 5.2 광고 심사로 · 승인(⑤, T11) — 구현

광고 심사(`ad_review`) 상태에서 홍보 문구 3분류(T10, §5.5)를 끝낸 뒤 승인한다. 응답 머리 없음(일반 JSON).

#### `POST /api/v1/events/{id}/ads/submit` — 발행사 · 운영자(Maker). 본문 없음

신고서 작성(`filing_draft`) → 광고 심사(`ad_review`). 마지막 신고서 판(§6.5)이 지금 구조 설계 확정 기록의 것이고 **필수 점검이 모두 통과**해야 한다.

- 초안 없음 → 404 `FILING_NOT_FOUND`. 누락 · 점검 실패 → 409 `FILING_INCOMPLETE`(`details.failedChecks: ["conflictDisclosure"]`). 구조 설계가 바뀜 → 409 `STATE_CONFLICT`.

```json
{ "event": { "…": "§4.8 event — status ad_review" }, "filing": { "version": 3, "summary": { "…": "§6.5 summary" } }, "disclosure": { "…": "§1.6" } }
```

#### `POST /api/v1/events/{id}/approve` — 증권사 · 운영자(Checker). 본문 없음

광고 심사 → 승인(`approved`). **Maker/Checker**: 마지막으로 광고 심사로 보낸 사람과 같으면 409 `MAKER_CHECKER`(운영자 혼자 둘 다 못 함 — 데모는 발행사가 보내고 증권사가 승인). 승인되면 공개 종목에 `metrics` 가 실리고(§5.1) 발행(§5.4)을 할 수 있다. 승인 전 발행은 409(T11).

- **(2026-12-06) 홍보 문구 심사 먼저**: (Maker/Checker 확인 다음) 그 종목의 홍보 문구(§5.5)가 하나라도 3분류를 받지 않았으면 409 `ADS_NOT_REVIEWED`(`details.pendingCodes: ["PRM-031", …]`). 시드 WAVE-27 은 PRM-031 · 032 · 033 이 있다. 홍보 문구가 없는 종목은 그대로 승인된다.
- 응답에 `ads`(§5.5 `summary` 와 같은 꼴)가 더 실린다: `"ads": { "total": 4, "eventPromo": 1, "investmentAd": 2, "rejected": 1, "pending": 0 }` — 반려 문구는 게시하지 않고, 투자 광고는 준법 심사 · 위험 고지를 붙여 게시한다(모의).

```json
{
  "event": { "…": "§4.8 event — status approved, allowedActions [\"issue\"]" },
  "approval": { "filingVersion": 3, "makerId": "b0000000-…-000000000002", "checkerId": "b0000000-…-000000000003", "approvedAt": "…" },
  "metrics": { "…": "§5.1 metrics — disclosed: true" },
  "ads": { "…": "§5.5 summary" },
  "disclosure": { "…": "§1.6" }
}
```

### 5.3 투자자(M4) — **계약 초안**(12-07~08 구현, 꼴이 바뀔 수 있다)

투자자 웹뷰(`apps/web`)가 쓰는 것. 이 절의 주소는 **아직 없다**(404 `NOT_FOUND`) — 목업으로 먼저 짜고 생기면 붙인다. 바뀌면 §9 에 적는다.

**투자자 역할이 받는 주소는 이것뿐**: `/auth/*` · `/public/*` · `GET /events/{id}/simulation`(승인 뒤 종목만) · `/me/*`. 나머지는 403(K23). 점수 · 등급 · 지표는 어디에도 없다(D-25).

#### 로그인 — 기존 `POST /api/v1/auth/login`(§3)

`investor-a` · `investor-b`(KYC 완료) · `investor-x`(비인가), 비밀번호 §1.4. 응답 `user.role: "investor"` · `kycStatus` · `walletLabel`.

#### `GET /api/v1/me/wallet` — 투자자: 내 지갑 · KYC · 보유

```json
{
  "user": { "id": "b0000000-…-00000000000a", "username": "investor-a", "displayName": "데모 투자자 A",
            "kycStatus": { "code": "verified", "label": "KYC 완료" } },
  "wallet": { "label": "investor-a", "publicKey": "6oMQ6S35NtNLfeYhTt6hXUY8dhwKGV6yB5wsuU8RsPKN", "cluster": "devnet",
              "explorerUrl": "https://explorer.solana.com/address/6oMQ6S35NtNLfeYhTt6hXUY8dhwKGV6yB5wsuU8RsPKN?cluster=devnet" },
  "holdings": [
    {
      "event": { "id": "e0000000-…-000000000027", "code": "WAVE-27", "name": "광안리 썸머 웨이브 페스티벌 2027", "status": { "code": "operating", "label": "운영" } },
      "units": 40, "amount": 400000,
      "mint": "…", "whitelisted": true,
      "lastTransfer": { "signature": "…", "explorerUrl": "https://explorer.solana.com/tx/…?cluster=devnet", "source": "live", "at": "…" },
      "metrics": { "…": "§5.1 metrics(보유 화면의 손익분기 65.3% 선)" }
    }
  ],
  "disclosure": { "…": "§1.6" }
}
```

- `kycStatus.code`: `verified` · `none`. 투자자 X 는 `none` · `holdings: []` · 청약하면 403 `KYC_REQUIRED`.
- `units` 는 백엔드 원장(배정 확정 · 전송 기록)에서 계산한다 — 체인 잔액을 매번 읽지 않는다. `lastTransfer` 는 그 근거 서명(`source: live | replay`). 없으면 `null`.
- `publicKey` 는 chain-api.md §1.1 의 공개키(공개 정보).

#### `POST /api/v1/me/subscriptions` — 투자자(KYC 완료만): 청약

```json
{ "eventCode": "WAVE-27", "units": 40 }
```

- 종목이 청약 · 배정(`subscription`) 상태가 아니면 409 `STATE_CONFLICT`. `units` 는 1 이상 모집 주수 이하(422). 종목당 한 건 — 다시 내면 409 `DUPLICATE`.
- 청약금 = `units` × 1주 가격, 신탁 보관(**모의**). 공유 링크로 들어왔어도 청약에는 보상이 없다.
- 201 + `{ "subscription": Subscription, "disclosure": … }`.

#### `GET /api/v1/me/subscriptions?page=&pageSize=` — 투자자: 내 청약 · 배정 결과

```json
{ "items": [ { "…": "Subscription" } ], "page": 1, "pageSize": 20, "total": 1 }
```

`Subscription` 꼴:

```json
{
  "id": "…",
  "event": { "id": "…", "code": "WAVE-27", "name": "…" },
  "units": 52, "amount": 520000,
  "status": { "code": "allocated", "label": "배정 완료" },
  "custody": { "label": "데모 신탁(모의 연동)", "deposited": 520000 },
  "allocation": { "units": 40, "amount": 400000, "refund": 120000, "ratio": { "bp": 7692, "pct": 76.9 }, "method": "pro_rata", "confirmedAt": "…" },
  "token": { "mint": "…", "signature": "…", "explorerUrl": "…", "source": "live" },
  "createdAt": "…"
}
```

- `status.code`: `applied`(청약 접수) · `allocated`(배정 완료) · `refunded`(전액 반환 — 미달 · 취소).
- `allocation` · `token` 은 배정 확정 전 · 전송 전에는 `null`. 초과청약이면 안분(1주 단위 버림, 덱 04② "1.3배 안분"), `refund` = 청약금 − 배정 금액.
- 배정 확정은 콘솔의 Maker/Checker(증권사 요청 → 운영자 · 신탁 승인, R4.9) — 콘솔 주소는 M4 에서 이 절에 더한다. 데모 반드시 경로는 **배정 결과를 시드**로 둔다(R4.10): 투자자 A 40주 · 40만 원(덱 04②).

#### 예매 링크 · 공유 링크(STAR Stage)

- `PublicEvent` 에 `booking` 칸을 더한다: `{ "url": "…", "label": "예매하기", "mock": true }` — 가상 예매처(모의 연동). 승인 여부와 관계없이 싣는다(행사 홍보).
- `POST /api/v1/me/share-links` — 투자자: `{ "eventCode": "WAVE-27" }` → `{ "code": "s_…", "url": "https://bustar.carl-lee.dev/events/WAVE-27?s=s_…", "reward": { "scope": "ticket_or_visit_only", "note": "공유 보상은 예매 · 방문에만 연결되며 청약 전환에는 보상이 없습니다." } }`.
- `POST /api/v1/public/bookings` — 로그인 없음(가상 예매, T15): `{ "eventCode": "WAVE-27", "quantity": 2, "shareCode": "s_…" }` → `{ "booking": { "id": "…", "quantity": 2, "viaShare": true }, "notice": "가상 예매 데이터 · 모의 연동" }`. 공유 링크 경유 예매 수는 홍보 지표(R4.2 · R4.6)로만 센다.
- 판매율 공시(R4.3) · 정산 보고서(R4.5)의 공개판은 §5.1 `sales` · `settlement`(2026-12-06).

### 5.4 체인(STAR Launch, M3) — 구현 · 운영자 전용 초안

백엔드가 체인 게이트웨이(docs/chain-api.md §3)를 부르고 결과를 DB 에 덧붙인다(`chain_ops`). 화면은 게이트웨이를 직접 부르지 않는다. **devnet 시연 · 모의 연동**.

- 쓰기 주소는 **운영자만**. 업무 규칙은 백엔드: 승인 전 발행 409(T11), KYC 완료가 아닌 지갑의 KYC 승인 422, 원화 투자한도 → 토큰 수량 환산. 체인 규칙(화이트리스트 · 동결)은 프로그램이 판정한다 — 비인가 전송도 막지 않고 보내서 **체인이 거부한 결과**를 싣는다.
- 지갑은 이름으로: `issuer` · `investor-a` · `investor-b` · `investor-x`(chain-api.md §1.1).
- 응답 시간: 게이트웨이 착지 확인까지 수십 초 걸릴 수 있다(시간 제한 150초). 화면은 진행 표시를 둔다.
- 멱등: 같은 작업을 다시 보내도 체인에 두 번 쓰지 않는다 — 발행은 종목 · 데모 회차마다 한 키(리셋하면 새 mint), 나머지는 "결론 난 횟수 + 1" 회차 키. 끊긴 호출(503)은 같은 요청을 다시 보내면 같은 키로 이어 한다.

체인 결과(`chain`) 꼴 — 모든 쓰기 응답 `{ "event": …, "chain": …, "disclosure": … }`:

```json
"chain": {
  "operation": "transfer",
  "ok": false,
  "source": "live",
  "signature": "3qKF…",
  "explorerUrl": "https://explorer.solana.com/tx/3qKF…?cluster=devnet",
  "commitment": "confirmed",
  "slot": 529195984,
  "mint": "GjWb…",
  "error": { "layer": "hook", "code": "RECIPIENT_NOT_WHITELISTED", "message": "받는 지갑이 화이트리스트에 없습니다 …", "customCode": 6001, "hookLog": "BUSTAR_HOOK_REJECT …" },
  "repeated": false,
  "requestKey": "bustar.transfer.GjWb….issuer.investor-x.10.1",
  "notice": "",
  "detail": { "transfer": { "…": "게이트웨이 꼴 그대로" }, "before": { "…": "" }, "after": { "…": "" } }
}
```

| 칸 | 뜻 |
|---|---|
| `ok` | 체인에서 성공. **`false` 여도 HTTP 200** — 체인이 거부한 것도 결과다(거부 서명 · 사유가 남는다) |
| `source` | `live`(이번에 devnet 에 씀) · `replay`(대체 기록 — 화면에 "사전 실행" 배지, `notice` · `recordedAt` 있음) |
| `error.layer` | `token-2022`(동결 등) · `hook`(Transfer Hook 화이트리스트) · `associated-token` · `system` · `runtime` · `gateway` · `rpc` — 화면은 "거부 두 층"을 이것으로 가른다(chain-api.md §3.3) |
| `error.preflight` | `true` 면 착지 전 시뮬레이션에서 거부(서명 없음) |
| `detail` | 게이트웨이 응답의 `security` · `kyc` · `tokenAccount` · `transfer` · `before` · `after` 그대로 |

#### `POST /api/v1/events/{id}/issue` — 운영자: 발행(S7, 승인 → 발행)

본문(선택): `{ "replayScene": "security-create" }` — 데모 모드에서 라이브가 막혔을 때만 대체 기록을 쓴다(장면 이름은 chain-api.md §3.8).

- 승인 전 → 409 `STATE_CONFLICT`(게이트웨이를 부르지 않는다). 공급량 · 메타데이터는 승인된 값(4만 주, decimals 0, 1 token = 1주 = 10,000원).
- 성공하면 상태 → 발행(`issued`), `chain.mint` 가 그 종목의 mint.

#### `POST /api/v1/events/{id}/chain/kyc` — 운영자: KYC 승인(화이트리스트 + 동결 해제) · 철회

```json
{ "wallet": "investor-a", "action": "approve", "limitWon": 5000000 }
{ "wallet": "investor-a", "action": "revoke", "freeze": true }
```

- 발행 전 → 409. `investor-x`(비인가)를 `approve` → 422(게이트웨이를 부르지 않는다). `limitWon`(원화 투자한도, 없거나 0 = 한도 없음) → 토큰 수량(1주 단위 버림)으로 바꿔 넘긴다.

#### `POST /api/v1/events/{id}/chain/token-accounts` — 운영자: 토큰 계정 열기

`{ "wallet": "investor-x", "thaw": true }` — "동결은 풀렸지만 화이트리스트 밖" 장면 준비용(이러면 X 로 보낸 전송은 Hook 이 거부, `layer: hook`). `thaw: false` 로 두면 Token-2022 동결 거부(`layer: token-2022`).

#### `POST /api/v1/events/{id}/chain/transfers` — 운영자: 전송

```json
{ "from": "issuer", "to": "investor-x", "amount": 10, "replayScene": "" }
```

- `amount` 는 토큰 수(= 주), 1 ~ 모집 주수. `replayScene`(선택, 데모 모드): `transfer-authorized` · `transfer-unauthorized` · `transfer-frozen` · `transfer-sender-not-whitelisted`.

#### `GET /api/v1/events/{id}/chain?page=1&pageSize=20` — 콘솔 역할: mint · 호출 기록(최근 것부터)

```json
{
  "event": { "…": "" }, "cluster": "devnet",
  "mint": { "address": "…", "explorerUrl": "https://explorer.solana.com/address/…?cluster=devnet", "signature": "…", "source": "live", "createdAt": "…" },
  "items": [ { "id": "…", "operation": "transfer", "ok": false, "source": "live", "httpStatus": 200, "mint": "…", "wallet": "investor-x",
               "signature": "…", "explorerUrl": "…", "commitment": "confirmed", "slot": 0, "error": { "layer": "hook", "code": "…", "message": "…" },
               "repeated": false, "requestKey": "…", "attempts": 1, "createdAt": "…" } ],
  "page": 1, "pageSize": 20, "total": 5, "disclosure": { "…": "" }
}
```

`mint` 는 발행 전 `null`. 데모 리셋 뒤에는 기록이 종목에서 떨어져 나가 빈 목록이 된다(devnet 에는 남음).

#### `GET /api/v1/admin/chain/status` — 운영자: 게이트웨이 연결 확인

`{ "configured": true, "reachable": true, "health": { … }, "statusHttp": 200, "status": { … } }` — `health` · `status` 는 게이트웨이 `/v1/health` · `/v1/status` 응답 그대로(지갑 공개키 · 잔액 · Hook 프로그램 · RPC 호스트 — 공개 정보).

- 분배 · 소각(T12)은 §5.7(정산 · 분배 · 소각). `chain.operation` 에 `distribution` · `burn` 이 더해지고, `GET /events/{id}/chain` 기록에도 남는다. `error.layer` 에 `distribution`(분배 프로그램 거부)이 더해진다.

### 5.5 홍보 문구 3분류(S4, T10) — 2026-12-06 구현

분류 = **행사 홍보 / 투자 광고 / 반려**, 투자 광고의 처리 상태 = **준법 심사**(D-11 기본값). 상태 신고서 작성 · 광고 심사에서만(그 밖은 409). **분류는 규칙이 바닥을 정하고 STAR Agent(LLM)는 올리기만 한다**: 규칙이 투자 표현(청약 · 투자 · 주주 · 수익 · 원금 · 배당 · 증권 · 토큰 …)을 찾으면 적어도 투자 광고, 수익률 수치를 기대 · 약속처럼 쓰거나 원금 · 수익 보장 표현이면 반려. LLM 이 더 엄한 쪽을 고르면 그쪽(행사 홍보 → 투자 광고 → 반려 순). 사람(증권사 · 운영자)이 승인(§5.2)으로 확정한다.

시드 WAVE-27 문구(가상, 덱 04②) — 정답: PRM-031 "광안리에서 여름 밤을"(라인업 숏폼) → **행사 홍보**, PRM-032 "연 20% 수익 기대"(배너 문구) → **반려**, PRM-033 "관객이 주주가 되는 페스티벌"(청약 안내) → **투자 광고 · 준법 심사**. 새 문구는 PRM-034 부터.

#### `GET /api/v1/events/{id}/promos` — 콘솔 역할 (LLM 없음)

```json
{
  "event": { "…": "§4.8 event" },
  "items": [
    {
      "code": "PRM-033", "format": "청약 안내", "text": "관객이 주주가 되는 페스티벌", "isSeed": true, "createdAt": "…",
      "review": {
        "category": { "code": "investment_ad", "label": "투자 광고" },
        "handling": { "code": "compliance_review", "label": "준법 심사" },
        "reason": "‘주주’ · ‘청약’ 은 증권 취득을 권하는 표현이라 투자 광고입니다. 준법 심사와 위험 고지를 붙여야 게시할 수 있습니다.",
        "matched": ["주주", "청약"],
        "requiredNotice": "원금 비보장 · 판매율 37.5% 미만이면 원금 손실(손익분기 65.3%) · 증권신고서(투자설명서)를 확인하세요 · 가상 데이터",
        "suggestion": "",
        "ruleCategory": "investment_ad", "llmCategory": "investment_ad",
        "reviewedAt": "…", "reviewedBy": "b0000000-…-000000000002",
        "agent": { "…": "§6.1 — source live · cache · fallback" }
      }
    }
  ],
  "summary": { "total": 3, "eventPromo": 1, "investmentAd": 1, "rejected": 1, "pending": 0 },
  "disclosure": { "…": "§1.6" }
}
```

| 칸 | 뜻 |
|---|---|
| `review` | 마지막 심사 결과. 아직이면 `null`(`summary.pending` 에 셈) |
| `category.code` | `event_promo`(행사 홍보) · `investment_ad`(투자 광고) · `rejected`(반려) |
| `handling.code` | `publish`(게시 가능) · `compliance_review`(준법 심사 — 위험 고지 붙여 게시) · `reject`(반려 — 게시 안 함) |
| `reason` | 분류 까닭 한두 문장(LLM, 대체 응답이면 규칙 문장) |
| `matched` | 규칙이 찾은 표현(화면에서 문구 안에 강조해도 된다) |
| `requiredNotice` | 투자 광고에 붙일 위험 고지(규칙 — 숫자는 승인 대상 채점 기록의 값). 그 밖은 `""` |
| `suggestion` | 반려일 때 고쳐 쓸 문구 예(LLM, 없을 수 있음 `""`) |
| `ruleCategory` · `llmCategory` | 규칙 바닥 · LLM 판단(대체 응답이면 `llmCategory: ""`) |

순서: 코드 오름차순. 쪽 나눔 없음(종목당 수십 개 이하).

#### `POST /api/v1/events/{id}/promos/review` — 발행사 · 운영자 (LLM 을 부를 수 있다)

본문(선택): `{ "codes": ["PRM-031", "PRM-032", "PRM-033"] }` — 없으면 **아직 심사하지 않은 문구 모두**(모두 심사했으면 아무것도 하지 않고 지금 목록). STAR Agent 하루 상한에 닿아도 429 가 아니라 규칙 분류(`agent.source: "fallback"`)로 기록하고 200 이다. 문구마다 심사 기록을 하나씩 덧붙이고(다시 부르면 새 기록, 같은 문구 · 같은 입력이면 캐시) 200 + `GET` 과 같은 꼴. 모르는 코드 → 404 `PROMO_NOT_FOUND`. 문구들은 동시에 부르므로 처음(캐시 없음)이어도 한 번의 응답 시간(수 초 ~ 20초)이다.

#### `POST /api/v1/events/{id}/promos` — 발행사 · 운영자 (LLM 을 부를 수 있다): 즉석 문구 더하고 바로 분류

```json
{ "text": "광안리 바다 위 불꽃과 함께하는 이틀, 지금 예매하세요", "format": "SNS 문구" }
```

- `text` 1~200자(필수), `format` 0~40자(선택, 없으면 `"즉석 문구"`). 같은 글이 이미 있으면 새로 만들지 않고 그 문구를 다시 심사한다.
- 201 + `{ "event": …, "item": { "…": "items[] 한 줄(review 포함)" }, "summary": …, "disclosure": … }`.
- 녹화 · 시연에서 LLM 을 실제로 부르지 않으려면 같은 글로 미리 한 번 불러 캐시를 만들어 둔다(§6.1 캐시는 리셋에도 남는다).

### 5.6 매출 연동 · 판매율 공시(S8, T16) — 2026-12-06 구현

**가상 판매 배치**: 예매처 · PG 연동은 모의다 — 운영자가 버튼으로 "가상 판매 배치"를 돌리면 백엔드가 정해진 일정대로 매출 원장(덧붙이기만)에 줄을 넣는다. 판매율은 원장에서 계산한다(`virtual: true`).

배치 일정(입력에서 규칙이 정한다, WAVE-27 값): 누적 판매율 = 기본 판매율 × 35% · 65% · 85% · 100%.

| `batchNo` | `label` | 누적 판매율 | 넣는 줄 |
|---|---|---|---|
| 1 | 1차 예매(D-45) | 29.75%(4,760장) | 티켓 · **협찬 매출 2.0억**(계약 확정) |
| 2 | 2차 예매(D-30) | 55.25%(8,840장) | 티켓 |
| 3 | 3차 예매(D-7) | 72.25%(11,560장) — **손익분기 65.3% 를 넘는다** | 티켓 |
| 4 | 현장 판매 · F&B · MD(D-DAY) | **85%(13,600장)** = 기본 판매율 | 티켓 · **F&B · MD 매출 0.8억** |

4회를 다 돌리면 원장 합계 = 티켓 6.12억 + 협찬 2.0억 + F&B · MD 0.8억 = **8.92억**(§4.12 85% 행과 같음).

#### `POST /api/v1/events/{id}/sales/batch` — 운영자

본문(선택): `{ "batches": 1 }` — 1~4, 남은 배치 수까지(기본 1). 상태 발행 · 청약 · 배정 · 운영에서만. **발행 · 청약 상태에서 부르면 청약 · 배정 → 운영 전이를 같은 트랜잭션에서 기록**한다(배정 결과는 시드 · 모의 — 청약 화면은 1차 범위 밖). 배치가 다 끝났으면 409 `STATE_CONFLICT`. 200 + 아래 `GET` 꼴 + `"added": [ { "batchNo": 3, "label": "…", "entries": [ … ] } ]`.

#### `GET /api/v1/events/{id}/sales` — 콘솔 역할

```json
{
  "event": { "…": "§4.8 event — status operating" },
  "sales": {
    "virtual": true, "notice": "가상 예매 데이터 · 모의 연동",
    "asOf": "…",
    "ticketCapacity": 16000, "ticketsSold": 11560,
    "sellThrough": { "bp": 7225, "pct": 72.3 },
    "baseSellThrough": { "bp": 8500, "pct": 85 },
    "breakEven": { "exists": true, "sellThrough": { "bp": 6528, "pct": 65.3 }, "note": "" },
    "lossStart": { "exists": true, "sellThrough": { "bp": 3750, "pct": 37.5 }, "note": "" },
    "zone": "profit",
    "revenue": { "ticket": 520200000, "sponsor": 200000000, "fnbMd": 0, "total": 720200000 },
    "sponsor": { "confirmed": 200000000, "target": 200000000 },
    "batchesDone": 3, "batchesTotal": 4,
    "nextBatch": { "batchNo": 4, "label": "현장 판매 · F&B · MD(D-DAY)", "sellThrough": { "bp": 8500, "pct": 85 } },
    "complete": false,
    "history": [
      { "batchNo": 1, "label": "1차 예매(D-45)", "at": "…", "ticketsSold": 4760, "sellThrough": { "bp": 2975, "pct": 29.8 }, "revenueTotal": 414200000 },
      "…"
    ]
  },
  "ledger": [
    { "batchNo": 1, "entryNo": 1, "channel": { "code": "ticket", "label": "티켓(예매처 · 가상)" }, "label": "1차 예매(D-45)", "quantity": 4760, "amount": 214200000, "createdAt": "…" },
    { "batchNo": 1, "entryNo": 2, "channel": { "code": "sponsor", "label": "협찬" }, "label": "협찬 계약 매출(확정)", "quantity": 0, "amount": 200000000, "createdAt": "…" }
  ],
  "disclosure": { "…": "§1.6" }
}
```

- 원장이 비어 있으면 `ticketsSold: 0` · `history: []` · `ledger: []`(404 아님). `nextBatch` 는 다 끝났으면 `null`, `complete: true`.
- `breakEven` · `lossStart` · `baseSellThrough` 는 **구조 설계 확정 채점 기록**(승인된 값)에서 읽는다 — 화면의 65.3% 선 · 37.5% 선. `zone` 은 지금 판매율에서의 구간(§4.12 와 같은 규칙, 협찬 · F&B · MD 는 계획값으로 가정).
- 같은 판매율의 공개판은 §5.1 `sales`.

### 5.7 정산 · 분배 · 소각(S9, T17 + 체인) — 2026-12-06 구현

순서: **정산(원장 합계 → 투자자 배분)** → **분배(devnet, 가상 원화 vKRW)** → **소각(공급량 0)**. 모두 덧붙이는 기록. 체인 결과는 `chain_ops` 에 남고 §5.4 `chain` 꼴로 돌려준다.

#### `POST /api/v1/events/{id}/settle` — 운영자 · 신탁. 본문 없음

운영 → 정산. 가상 판매 배치가 모두 끝나야 한다(아니면 409 `STATE_CONFLICT`). 원장 합계로 계산(사업비는 입력값 — 비용 확정, 가상):

```json
{
  "event": { "…": "§4.8 event — status settled" },
  "settlement": {
    "id": "…", "createdAt": "…", "createdBy": "…",
    "virtual": true, "notice": "가상 매출 원장 · 모의 연동 · 원금 비보장",
    "ledger": { "entries": 6, "batches": 4, "ticketsSold": 13600, "ticketCapacity": 16000, "sellThrough": { "bp": 8500, "pct": 85 } },
    "revenue": { "ticket": 612000000, "sponsor": 200000000, "fnbMd": 80000000, "total": 892000000 },
    "projectCost": 750000000,
    "operatingProfit": 142000000,
    "subordinated": { "amount": 200000000, "absorbed": 0 },
    "investor": { "units": 40000, "principal": 400000000, "profitShare": { "bp": 4000, "pct": 40 }, "profit": 56800000, "payout": 456800000,
                  "return": { "bp": 1420, "pct": 14.2 }, "perUnitPayout": 11420, "dust": 0 },
    "zone": "profit",
    "check": { "simulationSellThrough": { "bp": 8500, "pct": 85 }, "simulationInvestorPayout": 456800000, "matchesSimulation": true }
  },
  "disclosure": { "…": "§1.6" }
}
```

- `investor.payout` = 원금 + 이익 배분(손실이면 원금 − 손실) — §4.12 같은 판매율 행의 `investorPayout` 과 같은 계산(`check.matchesSimulation`). WAVE-27 85%: **4억 5,680만 원, +14.2%, 1주당 11,420원**.
- `perUnitPayout` = `payout` ÷ `units`(원 단위 버림), `dust` = 나머지.

#### `GET /api/v1/events/{id}/settlement` — 콘솔 역할

```json
{ "event": …, "settlement": { "…": "위 꼴" }, "distribution": { "…": "아래 distribute 응답의 distribution" }, "preBurn": { "…": "chain 꼴" }, "burn": { "…": "chain 꼴" }, "supply": { "…": "아래 close 응답의 supply" }, "disclosure": … }
```

정산 전이면 404 `SETTLEMENT_NOT_FOUND`. `distribution` · `preBurn` · `burn` · `supply` 는 아직이면 `null`.

#### `POST /api/v1/events/{id}/distribute` — 운영자. 본문(선택): `{ "replayScene": "distribution" }`

정산 → 분배. 백엔드가 순서를 지킨다:

1. 게이트웨이로 지금 보유자를 읽는다(`GET /v1/securities/{mint}/holders`).
2. **발행인 지갑 잔량을 먼저 소각**(`POST /v1/burns`, 부분) — devnet 데모 지갑에 옮기지 않은 배정분이다. 그 몫의 배분은 계좌부 · 신탁 지급(모의)으로 보고 체인 분배 대상에서 뺀다(`offChain`).
3. **분배**(`POST /v1/distributions`): `totalAmount` = 1주당 배분액 × 체인에 남은 투자자 보유 수량. 보유 비율 계산 · 지급은 분배 프로그램이 한다(보유자마다 지급 서명).

```json
{
  "event": { "…": "status distributed" },
  "chain": { "…": "§5.4 chain — operation distribution, signature = 분배 열기 서명" },
  "preBurn": { "…": "§5.4 chain — operation burn(발행인 잔량) 또는 null(잔량 0)" },
  "distribution": {
    "address": "4Pzw…", "explorerUrl": "https://explorer.solana.com/address/4Pzw…?cluster=devnet",
    "payoutToken": { "symbol": "vKRW", "virtual": true, "note": "가상 원화(vKRW) — 실제 원화 아님 · devnet" },
    "perUnitPayout": 11420, "totalAmount": 456800, "onChainUnits": 40,
    "holders": [ { "label": "investor-a", "wallet": "6oMQ…", "units": 40, "amount": 456800, "signature": "WS3W…", "explorerUrl": "https://explorer.solana.com/tx/WS3W…?cluster=devnet" } ],
    "offChain": { "units": 39960, "amount": 456343200, "note": "devnet 데모 지갑 밖 배정분 — 계좌부 · 신탁 지급(모의)" },
    "dust": 0, "source": "live"
  },
  "disclosure": { "…": "§1.6" }
}
```

- 체인에 남은 투자자 보유가 0 이면(S7 인가 전송을 안 함) 409 `STATE_CONFLICT` — 게이트웨이에 쓰지 않는다(보유자 읽기만).
- 체인이 발행인 잔량 소각을 거부하면 200 + `chain`(= 그 소각 결과, `ok: false`) · `preBurn` 같은 값 · `distribution: null`, 상태는 정산 그대로.
- `distribution.complete` = 게이트웨이 분배가 닫힘(`closed`)까지 갔는가(더함).
- 게이트웨이 오류는 §5.4 와 같다(502 · 503 `CHAIN_FAILED`, 503 `CHAIN_UNAVAILABLE`). 끊긴 호출은 같은 요청을 다시 보내면 이어 한다(이미 지급한 보유자는 건너뜀).
- `replayScene: "distribution"`(데모 모드, 라이브가 막혔을 때만) → 미리 실행한 분배 기록(`source: "replay"`, `notice`) — 화면에 "사전 실행" 배지. 이때 `holders` 는 그 기록의 값이다. 보유자 읽기부터 막혔으면 라이브 쓰기 없이(부분 소각도 없이) 대체 기록만 쓴다.
- 체인이 분배를 거부하면(200 + `chain.ok: false`) 상태는 그대로(정산), 다시 누르면 새 키로 다시 한다.

#### `POST /api/v1/events/{id}/close` — 운영자. 본문(선택): `{ "replayScene": "burn" }`

분배 → 소각 · 종료. PermanentDelegate 로 남은 보유자 **전량 소각**(`POST /v1/burns`) → 공급량을 다시 읽어 `"0"` 이면 종료.

```json
{
  "event": { "…": "status closed" },
  "chain": { "…": "§5.4 chain — operation burn, detail.burn.holders[]" },
  "supply": { "mint": "…", "supply": "0", "explorerUrl": "https://explorer.solana.com/address/…?cluster=devnet", "source": "live" },
  "disclosure": { "…": "§1.6" }
}
```

- 소각은 분배 뒤에만(전이 표). 공급량이 0 이 아니면 상태는 분배 그대로 두고 200 + `supply.supply` 에 남은 값.

## 6. STAR Agent (LLM) — 기반 · T07 · T08 구현

### 6.1 공통

- 모델: `claude-sonnet-5-5`(D-20 "최신 Claude 하나로 시작" — 2026-12-04 Anthropic 모델 개요에서 확인, 속도 · 지능 균형). 바꾸면 이 줄과 health `ai.model` 이 바뀐다.
- **LLM 을 부를 수 있는 주소는 로그인 + 발행사 · 운영자 역할만**(K16). 그 앞에 IP 당 분당 30회 제한. `GET` 주소는 LLM 을 부르지 않는다(캐시만 읽는다).
- 같은 입력이면 **캐시**(DB)를 준다 — 다시 부르지 않는다. 같은 입력이 동시에 오면 한 번만 부르고 나머지는 그 결과를 받는다. 캐시는 데모 리셋에도 남는다.
- 실패하면 한 번 다시 부르고, 그래도 안 되면 규칙 기반 **대체 응답**(200).
- **하루 상한 없음(D-20)**: `BUSTAR_AI_USER_DAILY_LIMIT` · `BUSTAR_AI_GLOBAL_DAILY_LIMIT` 의 기본은 **0 = 상한 없음**(개발 · 데모 서버 모두 0). 숫자를 넣으면 다시 걸린다 — 그때는 KST 0시 기준 실제 Anthropic 호출 수(재시도 포함, 캐시 적중 제외)로 세고, 넘으면 부르지 않고 429 `AI_LIMIT_REACHED` + `details.fallback`(대체 응답). 화면은 429 처리를 그대로 두면 된다.
- 남는 보호: 같은 입력 캐시, 로그인 + 역할, IP 당 분당 30회(§1.8).
- 캐시 전용 모드(`BUSTAR_AI_CACHE_ONLY=1`, 데모 당일 고정용): 캐시가 없으면 부르지 않고 대체 응답.
- 점수 · 금액 · 비율은 LLM 이 만들지 않는다(룰 엔진만). LLM 은 문장만 쓴다.

LLM 을 쓰는 응답은 모두 `agent` 를 싣는다:

```json
"agent": {
  "source": "live",
  "fallbackReason": "",
  "task": "probe",
  "model": "claude-sonnet-5-5",
  "promptVersion": "probe-v1",
  "generatedAt": "2026-12-03T23:54:44.33376Z",
  "latencyMs": 3348,
  "usage": { "inputTokens": 914, "outputTokens": 134 }
}
```

| 칸 | 뜻 |
|---|---|
| `source` | `live`(이번에 Claude 를 불렀다) · `cache`(같은 입력의 이전 응답) · `fallback`(규칙 기반 대체 응답). 화면은 `cache` · `fallback` 에 배지를 단다(R0.5) |
| `fallbackReason` | `fallback` 일 때만: `unconfigured`(키 없음) · `cache_only` · `limit_user` · `limit_global` · `timeout` · `upstream_error` · `invalid_output` · `refusal` · `not_generated`(GET 주소 — 아직 만든 적 없음) |
| `model` | 쓴 모델. `fallback` 이면 `"rules"` |
| `generatedAt` | 이 내용이 만들어진 때(캐시면 처음 만든 때) |
| `latencyMs` | 이번 요청의 서버 처리 시간(캐시 ≈ 0) |
| `usage` | 토큰 수 — `live`: 이번 호출(재시도 포함), `cache`: 처음 만든 호출, `fallback`: 0 |

- 응답 머리 `Cache-Control: no-store`. 시간 제한: 시도 한 번 40초(신고서 초안은 60초), 재시도 포함 75초(그 뒤 대체 응답).

### 6.2 `POST /api/v1/admin/ai/probe` — STAR Agent 연결 확인, 운영자만

키 동작 · 캐시 · 응답 시간을 본다. 행사 소개를 한 문장으로 줄인다. 본문(선택): `{ "eventId": "…" }` — 없으면 WAVE-27.

```json
{
  "event": { "id": "e0000000-0000-4000-8000-000000000027", "code": "WAVE-27" },
  "output": { "sentence": "광안리 해변 특설무대에서 이틀간 열리는 해변 음악 페스티벌로, …", "keywords": ["광안리", "음악 페스티벌"] },
  "agent": { "…": "§6.1" },
  "disclosure": { "…": "§1.6" }
}
```

대체 응답의 `output` 은 행사 소개의 첫 문장 + 장면 · 장소.

### 6.3 `GET /api/v1/admin/ai/usage` — 오늘(KST) 사용량, 운영자만

```json
{
  "day": "2026-12-04", "dayStartsAt": "2026-12-03T15:00:00Z", "resetAt": "2026-12-04T15:00:00Z",
  "configured": true, "model": "claude-sonnet-5-5", "cacheOnly": false,
  "limits": { "userDaily": 0, "globalDaily": 0 },
  "totals": { "requests": 2, "attempts": 1, "live": 1, "cache": 1, "fallback": 0, "inputTokens": 914, "outputTokens": 134 },
  "byUser": [ { "userId": "…", "username": "operator", "requests": 2, "attempts": 1, "live": 1, "cache": 1, "fallback": 0, "inputTokens": 914, "outputTokens": 134 } ],
  "cacheEntries": 1
}
```

`attempts` = 실제 Anthropic 호출 수(상한을 걸면 이것으로 센다). `requests` = STAR Agent 요청 수(캐시 · 대체 포함). `limits` 의 0 = 상한 없음(D-20).

### 6.4 지표별 근거 문장(T07) — 구현

#### `POST /api/v1/events/{id}/score/evidence` — 발행사 · 운영자 (LLM 을 부를 수 있다)

본문(선택): `{ "runId": "…" }` — 없으면 마지막 채점 기록. 그 기록의 채점 항목(`items` 의 `label` · `detail`) · 입력(§4.1) · 행사 소개를 LLM 에 주고 지표마다 근거 문장 1~3개를 받는다.

```json
{
  "event": { "…": "§4.8 event" },
  "runId": "…", "kind": "base", "inputVersion": 1, "total": 72,
  "indicators": [
    {
      "key": "cashFlowStability", "name": "현금흐름 안정성", "score": 6, "max": 15,
      "sentences": [
        { "text": "전년 동급 행사 판매율 85.0% 실적이 기본 판매율 가정의 근거입니다.",
          "sources": [ { "field": "prevYearSellThroughBp", "label": "전년 동급 행사 판매율" } ], "origin": "llm" }
      ]
    }
  ],
  "agent": { "…": "§6.1" },
  "disclosure": { "…": "§1.6" }
}
```

- `indicators` 는 10개, 순서는 catalog 와 같다. `score` · `max` · `total` 은 채점 기록 그대로 — **점수는 바뀌지 않는다**.
- 문장 안 숫자는 입력 · 채점 기록에 있는 값만 허용한다(서버가 검사해 맞지 않는 문장은 버린다). `sources[].field` 는 §4.1 칸 이름.
- 대체 응답: 채점 항목의 `label` + `detail` 로 만든 규칙 문장(감점이 큰 항목 1~2개).
- `sentences[].origin`: `llm` · `rules`. LLM 이 쓴 문장이 검사에 걸려 다 버려진 지표는 규칙 문장으로 채운다(그래서 `agent.source: live` 여도 `origin: rules` 문장이 섞일 수 있다). 지표마다 문장 1~3개, 빈 지표는 없다.
- 채점 뒤 입력이 바뀌었으면 입력값은 LLM 에 주지 않고 채점 항목만 근거로 쓴다. 채점 기록이 없으면 404 `SCORE_NOT_FOUND`.

#### `GET /api/v1/events/{id}/score/evidence?runId=` — 콘솔 역할 (LLM 을 부르지 않는다)

캐시에 있으면 그것(`source: "cache"`), 없으면 규칙 문장(`source: "fallback"`, `fallbackReason: "not_generated"`).

### 6.5 증권신고서 목차 · 누락 점검(T08) — 구현

- 상태: 구조 설계(`structured`) 뒤. 행동 `draft_filing`(구조 설계 · 신고서 작성 → 신고서 작성).
- **상태 · 점검 결과는 규칙(서버)이 정하고 LLM 은 문단만 쓴다.** 원금 손실 시작 판매율(37.5%)은 저장된 M1 채점 · 시뮬 결과에서 읽는다(R1.6).
- **S3 기재 사항(`facts`)은 점수 입력이 아니다**(§4.11 규칙): 신고서 판에만 저장되고 점검표에만 반영된다. 점수는 구조 설계 때의 78 그대로.
- 수치 근거는 **구조 설계 확정 채점 기록**(`kind: structured`, 지금 입력 판). 없으면 초안은 409 `STATE_CONFLICT`.

#### `GET /api/v1/events/{id}/filing/checks` — 콘솔 역할 (규칙만, LLM 없음)

필수 기재 점검표 + 목차 상태(문단 없음). 근거는 구조 설계 확정 기록(없으면 마지막 채점 기록), 기재 사항은 마지막 신고서 판.

```json
{
  "event": { "…": "" },
  "basis": { "runId": "…", "kind": "structured", "inputVersion": 2, "stale": false },
  "facts": { "conflictDisclosed": null },
  "checks": [ { "…": "아래 filing.checks" } ],
  "sections": [ { "…": "아래 filing.sections — paragraphs 는 빈 배열, origin \"\"" } ],
  "summary": { "…": "아래 filing.summary" },
  "disclosure": { "…": "" }
}
```

`basis.stale: true` = 근거 기록이 지금 입력 판과 다름(구조 설계 다시 필요). 채점 기록이 없으면 404 `SCORE_NOT_FOUND`.

#### `POST /api/v1/events/{id}/filing/draft` — 발행사 · 운영자 (LLM 을 부를 수 있다)

목차 8개 + 항목별 초안 문단(LLM) + 점검표(규칙)를 만들어 **새 판으로 기록**한다(덧붙이기, 고치지 않음). 상태 → 신고서 작성. 승인 뒤 · 구조 설계 전에는 409(LLM 을 부르기 전에 막는다). 본문(선택) — 빠진 칸은 **이전 판의 값을 이어받는다**:

```json
{ "facts": { "conflictDisclosed": true } }
```

200:

```json
{
  "event": { "…": "§4.8 event" },
  "filing": {
    "version": 2, "scoreRunId": "…", "createdAt": "…", "createdBy": "…",
    "facts": { "conflictDisclosed": false },
    "sections": [
      { "key": "summaryRisk", "no": 1, "title": "요약정보 · 핵심투자위험", "status": { "code": "done", "label": "작성완료" },
        "paragraphs": ["이 증권은 원금이 보장되지 않는 … 판매율 37.5% 미만이면 투자자 원금 손실이 시작됩니다(손익분기 판매율 65.3%). …", "…"],
        "sources": [ { "field": "baseSellThroughBp", "label": "기본 판매율 가정" } ], "origin": "llm" },
      { "key": "conflictSubordination", "no": 7, "title": "이해상충 · 발행인 후순위 투자", "status": { "code": "missing", "label": "누락" },
        "paragraphs": [], "sources": [ { "field": "conflictDisclosed", "label": "이해상충 · 발행인 후순위 투자 기재" } ], "origin": "none" }
    ],
    "checks": [
      { "key": "conflictDisclosure", "label": "이해상충 · 발행인 후순위 투자 기재", "ok": false, "severity": "required",
        "message": "발행인 후순위 자기투자와 이해상충 내용을 기재해야 합니다.", "section": "conflictSubordination", "fix": { "field": "facts.conflictDisclosed" } }
    ],
    "summary": { "sections": 8, "done": 5, "check": 1, "evidence": 1, "missing": 1, "failedChecks": 1 }
  },
  "agent": { "…": "§6.1" },
  "disclosure": { "…": "§1.6" }
}
```

- 목차 `key`(concept.md §3.2 순서): `summaryRisk`(요약정보 · 핵심투자위험) · `offering`(모집 또는 매출에 관한 사항) · `businessDistribution`(공동사업의 내용 · 수익 배분 순서) · `investmentRisk`(투자위험 — 판매 부진 · 우천 · 출연 취소) · `businessReality`(사업 실재성 — 대관 · 출연 계약) · `custody`(청약금 · 매출금 제3자 보관) · `conflictSubordination`(이해상충 · 발행인 후순위 투자) · `disclosureSettlement`(수시공시 사유 · 정산 · 청산 절차).
- `status.code`: `done`(작성완료) · `check`(확인필요) · `evidence`(근거첨부) · `missing`(누락) — R2.1.
- WAVE-27 은 `conflictDisclosure` 하나가 걸린다(`missing`). `facts.conflictDisclosed: true` 로 다시 만들면 풀린다(R2.2) → `done 6 · check 1 · evidence 1 · missing 0 · failedChecks 0`.
- 필수 점검 **8개**(`checks[].key`): `conflictDisclosure` · `lossStartStated` · `salesAssumptionBasis`(2026-12-06 더함 — 신고서의 기본 판매율 가정이 STAR Score 근거 값과 같은가) · `thirdPartyCustody` · `contractReality` · `perksSeparated` · `referralTicketOnly` · `settlementProcedure`. `section` = 그 점검이 걸린 목차 key. `fix` 는 실패일 때만(아니면 `null`). STAR 초안은 `salesAssumptionBasis` 가 늘 통과한다(M1 값을 쓰므로) — 걸리는 것은 발행사 원안(아래).

**(2026-12-06 더함) 판 종류 · 기재 사항 줄 — 정정 diff(§6.6)용**

- `filing.kind`: `draft`(STAR 초안 — `kindLabel` "STAR Agent 초안") · `issuer_original`(발행사 원안 — "발행사 원안"). 원안은 LLM 을 부르지 않은 규칙 문단(`sections[].origin: "issuer"`)이고 `agent.source: "fallback"` · `fallbackReason: "issuer_original"` 이다(화면은 "발행사 원안" 배지로 보이면 된다 — "대체 응답" 배지 아님).
- **시드 WAVE-27 의 첫 초안**(그 종목에 신고서 판이 없을 때 `POST /filing/draft`)은 판 두 개를 한 번에 남긴다: **v1 = 발행사 원안**(가상 — 판매율 가정 95%, 원금 손실 시작 문구 없음, 이해상충 기재 없음: 점검 실패 3) → **v2 = STAR 초안**(M1 저장 값 85% · 37.5% · 65.3%, 이해상충만 누락: 점검 실패 1). 응답은 v2. 이해상충을 기재해 다시 만들면 v3. 시드가 아닌 종목은 원안 없이 v1 부터 STAR 초안(전과 같음).
- `filing.statements`: 정정 diff 가 비교하는 **기재 사항 줄**(규칙 문장 — 숫자는 그 판의 근거 채점 기록 · 입력에서 읽는다):

```json
"statements": [
  { "key": "salesAssumption", "section": "summaryRisk", "label": "기본 판매율 가정",
    "text": "기본 판매율 가정 85%(근거: 전년 동급 행사 판매율 85%)", "value": { "bp": 8500, "pct": 85 }, "source": { "field": "baseSellThroughBp", "label": "기본 판매율 가정", "from": "scoreRun" } },
  { "key": "lossStart", "section": "summaryRisk", "label": "원금 손실 시작 판매율",
    "text": "판매율 37.5% 미만이면 투자자 원금 손실이 시작됩니다(손익분기 판매율 65.3%).", "value": { "bp": 3750, "pct": 37.5 }, "source": { "field": "lossStart", "label": "원금 손실 시작", "from": "scoreRun" } },
  { "key": "conflictSubordination", "section": "conflictSubordination", "label": "이해상충 · 발행인 후순위 투자",
    "text": "발행인 후순위 자기투자 200,000,000원(2억 원)과 이해상충 관리 방법(신탁 보관 · 매출 연동 공시)을 기재합니다.", "value": null, "source": { "field": "conflictDisclosed", "label": "이해상충 · 발행인 후순위 투자 기재", "from": "facts" } }
]
```

  기재하지 않은 줄은 목록에 없다(원안에는 `lossStart` · `conflictSubordination` 이 없다). `source.from`: `scoreRun`(구조 설계 확정 채점 기록) · `facts`(신고서 기재 사항) · `issuer`(발행사 원안 값).
- `facts` 응답에 `salesAssumptionBp` · `lossStartStated` 가 실릴 수 있다(원안 값). **요청 본문의 `facts` 는 전처럼 `conflictDisclosed` 만 받는다**(다른 칸은 400) — STAR 초안은 늘 M1 값을 쓰고 원안 값을 이어받지 않는다.
- `summaryRisk` 의 **첫 문단은 늘 규칙 문장**(원금 비보장 · 손실 시작 37.5% · 손익분기 65.3% · 후순위 2억 — 저장된 M1 값). 나머지 문단은 `origin` 대로: `llm` · `rules`(대체 또는 검사에 걸려 바꾼 것) · `none`(누락 항목 — 문단 없음).
- LLM 문단의 숫자는 입력 · M1 값에 있는 것만 허용(아니면 규칙 문단으로 바뀐다). `facts` 가 같으면 같은 입력이라 캐시를 준다.

#### `GET /api/v1/events/{id}/filing?version=` — 콘솔 역할 (LLM 없음)

마지막(또는 지정한) 판. 꼴은 위와 같다(`kind` · `statements` 포함).

### 6.6 정정 diff(S3, T09) — 2026-12-06 구현

#### `GET /api/v1/events/{id}/filing/diff?from=1&to=2` — 콘솔 역할 (LLM 없음)

두 판의 **기재 사항 줄**(`statements`)과 **목차별 문단**을 비교한다. `to` 생략 = 마지막 판, `from` 생략 = `to − 1`. 판이 하나뿐이거나 없는 판 → 404 `FILING_NOT_FOUND`, `from ≥ to` → 400.

```json
{
  "event": { "…": "§4.8 event" },
  "from": { "version": 1, "kind": "issuer_original", "kindLabel": "발행사 원안", "createdAt": "…", "summary": { "…": "§6.5 summary — failedChecks 3" } },
  "to":   { "version": 2, "kind": "draft", "kindLabel": "STAR Agent 초안", "createdAt": "…", "summary": { "…": "failedChecks 1" } },
  "basis": { "runId": "…", "kind": "structured", "baseSellThrough": { "bp": 8500, "pct": 85 }, "prevYearSellThrough": { "bp": 8500, "pct": 85 },
             "breakEven": { "…": "65.3%" }, "lossStart": { "…": "37.5%" } },
  "changes": [
    { "key": "salesAssumption", "section": "summaryRisk", "label": "기본 판매율 가정", "op": "changed",
      "before": "기본 판매율 가정 95%", "after": "기본 판매율 가정 85%(근거: 전년 동급 행사 판매율 85%)",
      "beforeValue": { "bp": 9500, "pct": 95 }, "afterValue": { "bp": 8500, "pct": 85 }, "source": { "…": "to 쪽 statement.source" } },
    { "key": "lossStart", "section": "summaryRisk", "label": "원금 손실 시작 판매율", "op": "added",
      "before": null, "after": "판매율 37.5% 미만이면 투자자 원금 손실이 시작됩니다(손익분기 판매율 65.3%).", "beforeValue": null, "afterValue": { "bp": 3750, "pct": 37.5 }, "source": { "…": "" } }
  ],
  "sections": [
    { "key": "summaryRisk", "no": 1, "title": "요약정보 · 핵심투자위험",
      "statusBefore": { "code": "check", "label": "확인필요" }, "statusAfter": { "code": "done", "label": "작성완료" },
      "changed": true,
      "lines": [ { "op": "added", "text": "이 증권은 원금이 보장되지 않는 … 37.5% 미만이면 …" }, { "op": "removed", "text": "… 기본 판매율 가정은 95%이며 …" }, { "op": "added", "text": "…" } ] }
  ],
  "summary": { "changed": 1, "added": 1, "removed": 0, "sectionsChanged": 6 },
  "disclosure": { "…": "§1.6" }
}
```

- `changes` 는 **달라진 기재 사항 줄만**(`op`: `changed` · `added` · `removed`), 목차 순서. 덱 04① 의 "판매율 가정 95% → 85%(근거: 전년 동급 행사 판매율) + 37.5% 미만 원금 손실 문구 추가"가 WAVE-27 v1 → v2 의 `changes` 두 줄이다. 85% · 37.5% · 65.3% 는 **저장된 구조 설계 채점 기록에서 읽은 값**(R1.6), 95% 는 발행사 원안 값.
- `sections[].lines`: 문단 단위 비교(`op`: `same` · `removed` · `added`). 문단이 같으면 `changed: false`.
- v2 → v3(이해상충 기재)는 `changes` 에 `conflictSubordination` `added` 한 줄.

## 7. 데모 모드 · 리셋

### `POST /api/v1/admin/demo/reset` — 운영자만, 데모 모드(`BUSTAR_DEMO=1`)에서만(아니면 404)

본문(선택): `{ "preset": "default" }` — 없으면 `default`. 모든 종목과 그 전이 · 채점 · 신고서 · 홍보 문구 · 광고 심사 · 매출 원장 · 정산 기록을 지우고 시드로 되돌린다(시드 홍보 문구 PRM-031~033 은 다시 넣음, 심사 기록 없음). 계정 · 세션 · STAR Agent 캐시는 그대로(로그인이 끊기지 않는다 — 같은 입력이면 리셋 뒤에도 캐시를 준다).

| `preset` | WAVE-27 | YEONGDO-27 |
|---|---|---|
| `default` | 등록(`registered`) — 채점 기록 없음 | 채점(`scored`) 70점 |
| `scored` | **채점**(`scored`) — 채점 72(조건부추진) 기록 하나. **녹화용**: 보강 토글 → 78 · 구조 설계부터 앞으로 찍는다 | 채점 70점 |
| `approved` | **승인**(`approved`) — 채점 72(v1) → 구조 설계 78(v2, 우천 보험 · 협찬 선입금 확정) 기록, 공개 `metrics` 공시(§5.1). 신고서 판 · 홍보 문구 심사 기록은 없음 | 채점 70점 |

- 모르는 `preset` → 422 `VALIDATION_FAILED`.
- **체인 참조는 비워진다**: 리셋 뒤 `GET /events/{id}/chain` 의 `mint` 는 `null`, 다음 발행(§5.4)은 새 멱등 키로 **새 mint** 를 만든다(종목 · 리셋 시각마다 한 키).
- **체인(devnet)은 되돌리지 않는다**: 체인 호출 기록(`chain_ops`)은 남고 종목과의 연결만 끊긴다 → 다음 발행은 새 mint(chain-api.md §3.9).

```json
{ "ok": true, "preset": "approved", "events": ["WAVE-27", "YEONGDO-27"],
  "statuses": [ { "code": "approved", "label": "승인" }, { "code": "scored", "label": "채점" } ],
  "chainReset": false, "note": "… 다음 발행은 새 mint 를 만듭니다." }
```

시드 고정 ID:

| 무엇 | ID |
|---|---|
| WAVE-27 | `e0000000-0000-4000-8000-000000000027` |
| YEONGDO-27(영도 팝업, 오픈 예정) | `e0000000-0000-4000-8000-0000000000d0` |
| 계정 operator · issuer · broker · trustee | `b0000000-0000-4000-8000-00000000000{1,2,3,4}` |
| 계정 investor-a · investor-b · investor-x | `b0000000-0000-4000-8000-00000000000{a,b,f}` |

## 8. 개발 실행

- 띄우기: `docker compose -f deploy/dev/docker-compose.yml up -d --build bustar-api` → `curl http://127.0.0.1:18400/api/v1/health`
- 내리기: `docker compose -f deploy/dev/docker-compose.yml stop bustar-api`
- 기동 직후 몇 초는 DB 준비 중이라 DB 를 쓰는 요청이 503 `DB_UNAVAILABLE` 일 수 있다(health 는 늘 200).

## 9. 변경 기록

| 날짜 | 절 | 무엇 |
|---|---|---|
| 2026-12-03 | 전체 | 최초 작성 — 공통 · 인증(Bearer) · health · M1 · 데모 리셋 |
| 2026-12-04 | §5.1 | **더함** 공개 읽기 `GET /public/events` · `GET /public/events/{code}`(로그인 없음, `PublicEvent` 허용 목록, IP 당 분당 300) |
| 2026-12-04 | §1.8 · §1.5 | **더함** 프록시 뒤 클라이언트 IP 규칙. `RATE_LIMITED` 설명에 공개 · AI 한도. 429 `AI_LIMIT_REACHED` |
| 2026-12-04 | §2 | **더함** health `ai.model` · `ai.cacheOnly` |
| 2026-12-04 | §6 | **더함** STAR Agent 공통(`agent` 꼴 · 상한 · 캐시), `POST /admin/ai/probe` · `GET /admin/ai/usage`(운영자). T07 · T08 계약 **초안** |
| 2026-12-04 | §4.8 · §4.11 | 메모 고침: T07 근거 문장은 채점 응답에 넣지 않고 §6.4 로 따로(채점 응답 꼴은 그대로). 재채점 규칙 한 줄 |
| 2026-12-05 | §1.4 · §4.2 · §4.4 · §4.6 · §4.12 | **바뀜(K23)** 투자자 역할: `GET /score/catalog` · `/events` · `/events/{id}` → 403 `FORBIDDEN`. `GET /events/{id}/simulation` 은 승인 뒤 종목만(승인 전 403 `NOT_DISCLOSED`). 콘솔 역할은 그대로 |
| 2026-12-05 | §5.1 | **더함** `PublicEvent.metrics`(D-24): 승인 전 `{disclosed:false, notice, reason}`, 승인 뒤 손익분기 · 손실 시작 · 기본 판매율 · 수익률 · 후순위 · 투자자 몫 · 민감도 4행. 점수 · 등급은 계속 없음(D-25) |
| 2026-12-05 | §5.2 | **더함(구현)** `POST /events/{id}/ads/submit` · `POST /events/{id}/approve`(Maker/Checker), 409 `FILING_INCOMPLETE` |
| 2026-12-05 | §5.3 | **더함(초안)** 투자자 M4: `GET /me/wallet` · `POST /me/subscriptions` · `GET /me/subscriptions` · `Subscription` · `booking` · `POST /me/share-links` · `POST /public/bookings` — 아직 없음 |
| 2026-12-05 | §5.4 | **더함(구현)** 체인: `POST /events/{id}/issue` · `/chain/kyc` · `/chain/token-accounts` · `/chain/transfers`(운영자), `GET /events/{id}/chain`(콘솔), `GET /admin/chain/status`(운영자). `CHAIN_FAILED` · `CHAIN_UNAVAILABLE` |
| 2026-12-05 | §6.1 · §6.3 | **바뀜(D-20)** 하루 상한 기본 0 = 없음(429 꼴은 그대로, 숫자를 넣으면 다시 걸림). `fallbackReason: not_generated` |
| 2026-12-05 | §6.4 · §6.5 | **구현** 초안 꼴 그대로 + 더함: `kind`, `sentences[].origin`, `sections[].origin`, `checks[].section`, `summary.failedChecks`, `filing.scoreRunId`, `facts` 이어받기, `GET /filing/checks` 의 `basis` · `sections`. 404 `FILING_NOT_FOUND` |
| 2026-12-05 | §7 | **더함** 리셋 본문 `{ "preset": "default" \| "approved" }`, 응답 `preset` · `statuses`. 신고서 기록도 지움, 체인 기록은 남음 |
| 2026-12-06 | §1.5 | **더함** 409 `ADS_NOT_REVIEWED`, 404 `PROMO_NOT_FOUND` · `SETTLEMENT_NOT_FOUND` |
| 2026-12-06 | §1.7 | **바뀜** `open_subscribe` · `start_ops` 는 따로 부르지 않고 첫 가상 판매 배치가 기록. `settle` · `distribute` · `close` 주소 |
| 2026-12-06 | §5.1 | **더함** `PublicEvent.sales`(판매율 공시, 승인 뒤 · 원장 있을 때) · `settlement`(정산 뒤) — 없으면 `null` |
| 2026-12-06 | §5.2 | **바뀜** 승인 전에 모든 홍보 문구 심사 필요(409 `ADS_NOT_REVIEWED`). 승인 응답에 `ads` 더함 |
| 2026-12-06 | §5.5 | **더함(구현)** 홍보 문구 3분류: `GET /events/{id}/promos` · `POST /events/{id}/promos/review` · `POST /events/{id}/promos` |
| 2026-12-06 | §5.6 | **더함(구현)** 매출 원장 · 가상 판매 배치: `POST /events/{id}/sales/batch` · `GET /events/{id}/sales` |
| 2026-12-06 | §5.7 | **더함(구현)** 정산 · 분배 · 소각: `POST /events/{id}/settle` · `GET /events/{id}/settlement` · `POST /events/{id}/distribute` · `POST /events/{id}/close` |
| 2026-12-06 | §6.5 | **더함** `filing.kind` · `statements`, 필수 점검 `salesAssumptionBasis`(8개), 시드 종목 첫 초안 = v1 발행사 원안 + v2 STAR 초안. 요청 `facts` 는 그대로 |
| 2026-12-06 | §6.6 | **더함(구현)** 정정 diff `GET /events/{id}/filing/diff?from=&to=` |
| 2026-12-06 | §7 | **더함** `preset: "scored"`(녹화용 72점 상태). 리셋이 홍보 문구 · 심사 · 원장 · 정산도 지움, 체인 참조 비움 명시 |
