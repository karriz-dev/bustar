# BUSTAR API 계약 (프런트 ↔ 백엔드)

갱신: 2026-12-03 — 최초 작성(공통 · 인증 · health · **M1**: 행사 등록 · 채점 · 보강 재채점 · 구조 설계 · 시뮬레이션 · 데모 리셋). 작성 · 관리: bustar-backend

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
| `investor` | 투자자 | `investor-a` · `investor-b`(KYC 완료) · `investor-x`(비인가) | 종목 · 시뮬 보기(투자자 웹뷰) |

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
| 409 | `MAKER_CHECKER` | 만든 사람과 승인한 사람이 같음(M2 부터) | — |
| 413 | `PAYLOAD_TOO_LARGE` | 본문 1MB 초과 | — |
| 422 | `VALIDATION_FAILED` | 입력값 검사 실패 | `fields: [{ field, message }]` — `field` 는 칸 이름(등록 때는 `input.projectCost` 꼴) |
| 429 | `RATE_LIMITED` | 너무 많은 요청(로그인 분당 20회/IP). 머리 `Retry-After`(초) | — |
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
| `draft_filing` | 구조 설계 · 신고서 작성 → 신고서 작성 | 발행사 · 운영자 | M2 (12-07) |
| `submit_ads` | 신고서 작성 · 광고 심사 → 광고 심사 | 발행사 · 운영자 | M2 |
| `approve` | 광고 심사 → 승인(Maker/Checker) | 증권사 · 운영자 | M2 |
| `issue` | 승인 → 발행 | 운영자 | M3 (12-08) |
| `open_subscribe` · `start_ops` · `settle` · `distribute` · `close` | 순서대로 | — | M3 · M4 |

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
  "ai": { "configured": true },
  "rulesVersion": "deck-repro-2026-12-03"
}
```

- `db.status`: `up` · `down` · `unconfigured`. `down` 이면 `db.lastError` 에 분류(`network` · `timeout` · `auth` · `pg:<SQLSTATE>`)만 싣는다.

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

### 4.2 `GET /api/v1/score/catalog` — 로그인 필요(모든 역할)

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

### 4.4 `GET /api/v1/events?page=1&pageSize=20` — 로그인 필요(모든 역할)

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

### 4.6 `GET /api/v1/events/{id}` — 로그인 필요(모든 역할)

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
- `items`: 지표 안 채점 항목(규칙 기반 근거). 합 = 지표 점수. **LLM 근거 문장(T07)은 아직 없다** — 붙으면 지표에 `evidence` 칸을 더한다(점수는 바뀌지 않는다).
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

### 4.12 `GET /api/v1/events/{id}/simulation?stepBp=100` — 판매율 슬라이더, 로그인 필요(모든 역할)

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

## 5. M2 · M4 · M3 (자리 — 12-07 · 12-08 에 채움)

- M2(12-07): 신고서 목차 · 누락 점검 · 정정 diff · 홍보 문구 3분류 · 승인(Maker/Checker). LLM 을 부르는 주소는 로그인 · 역할 · 횟수 제한 뒤에만, 응답에 `source: "live" | "cache" | "fallback"`.
- M4(12-07): 종목 페이지(투자자 웹뷰) · 공유 링크 → 예매 · 가상 판매 배치 · 판매율 공시 · 정산 원장.
- M3(12-08): 발행 · 화이트리스트 · 전송 · 분배 · 소각(체인 게이트웨이 경유, 응답에 `source: "live" | "replay"`).

## 6. (비움)

## 7. 데모 모드 · 리셋

### `POST /api/v1/admin/demo/reset` — 운영자만, 데모 모드(`BUSTAR_DEMO=1`)에서만(아니면 404)

본문 없음. 모든 종목과 그 전이 · 채점 기록을 지우고 시드(WAVE-27 `registered`, YEONGDO-27 `scored` 70점)로 되돌린다. 계정 · 세션은 그대로(로그인이 끊기지 않는다). **체인(devnet) 상태는 되돌리지 않는다**(M3 에서 chain-api.md 와 방식을 맞춘다).

```json
{ "ok": true, "events": ["WAVE-27", "YEONGDO-27"], "chainReset": false, "note": "종목 · 채점 기록을 시드 상태로 되돌렸습니다. 체인(devnet) 상태는 되돌리지 않습니다." }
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
