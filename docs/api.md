# BUSTAR API 계약 (프런트 ↔ 백엔드)

갱신: 2026-12-07 밤(KST) — **D-49 신탁 · SPC(§0.15 새 절, 구현됨 — 시험 스택)**: `allowedActions` 에 Maker/Checker 단계(§0.15.5), 역할 이름(바뀜 — 글만), `GET /events/{id}/trust` 신탁 원장, 사업비 인출 `POST /drawdowns` · `/drawdowns/{m}/approve`, 정산 요청 `POST /settlement/request`(SPC) + `POST /settle` 은 신탁 확정(바뀜), 가상 청약 몫이 버림 끝수를 받음(§5.3.5 바뀜). 예전 §0.15 규제 표시 → §0.16, §0.16 오류 코드 → §0.17. 이전: 2026-12-07 저녁(KST) — **더함**: `approved` · `subscription` 프리셋에 시드 신고서 3판 · 광고 심사(§0.14, `fallbackReason: "seed"` §6), 청약 남은 날 `festival.recruit.daysLeft` · `dday` · `badge` 등(§0.4), 체인 호출 기록 `items[].error.customCode` · `reason` · `hookLog`(§5.4), 부록 `rows[].type`(§0.12), 축제 종목 "출처" 이름(§0.5). 이전: 2026-12-07 오후(KST) — **§0 구현판**: 상태 "구현됨", 리셋 프리셋별 상태(D-41, §0.14 — `default` = BRF-27 등록 · 투자자 앱 "준비 중"), 승인 전 공개 `festival` 투자 숫자 지움(D-24, §0.4 `investmentInfo`), `festival` 에 `phase` · `intro` · `cardLine` · `zone` · `riskCases` · `media.*Fallback` · `media.past` · `credit` 더함, 원장 갈래 `zone_fnb` · `zone_md`(§0.8), `booking.product`, 가상 주체 이름 · 일정(정산 2027-11-17 · 청산 2027-12-01) 고침. 이전: 2026-12-07 오전(KST) — **덱 v7(D-36 · D-38): §0 "2026-12-07 덱 v7 변경" 절 새로 — BRF-27 · BIFF-27 시드, Baseline/Upside 워터폴 시뮬 · 발행 게이트 · 프리셋(`GET /events/{id}/presets`), 정산 워터폴 · 체인 밖 지급 기록, 신고서 가상 발행인 · 재무제표(`filing.annex`), `Event.festival`. 더하기 위주 — 예전 칸은 남고 축제 종목에서 뜻만 바뀌는 칸은 §0.7 · §0.9 표.** 이전: 2026-12-06 오후(KST) — **내 계좌 `GET /me/portfolio` 더함(§5.9)** · **공개 신고서 `GET /public/events/{code}/filing`(§5.1.1) · 승인 기록 `GET /events/{id}/approval`(§5.2.1) 더함** · **투자자 알림 · 실시간 스트림(SSE) 더함(§5.8)**: `GET /me/notifications` · `POST /me/notifications/read` · `GET /me/stream`(투자자) · `GET /admin/stream`(콘솔 `event: ops`), 429 `STREAM_LIMIT` · 503 `UNAVAILABLE`(§1.5), KYC 반려 · 철회 본문 `reason`(§5.3.3), 리셋이 데모 투자자 알림을 지움(§7). 기존 주소 · 꼴은 그대로(더하기만). 이전: 2026-12-06 새벽(KST) — **투자자 M4 구현판(D-30)**: §5.3 초안을 구현판으로 바꿈 — Google 로그인(`POST /auth/google`, `GET /public/config`) · 수탁형 devnet 지갑(`GET`/`POST /me/wallet`) · 데모 KYC(`POST /me/kyc`, 콘솔 `/admin/kyc*`) · 청약(`/me/subscriptions`) · 배정 Maker/Checker(`/events/{id}/subscription/open` · `/allocation/request` · `/allocation/approve` · `/allocation/deliver`) · 내 지갑 보내기(`POST /me/transfers`) · 예매 · 공유 링크(`PublicEvent.booking`, `/me/share-links`, `POST /public/bookings`, `GET /events/{id}/promotion`). **바뀜**: 상태 순서가 승인 → **청약 · 배정 → 발행** → 운영(§1.7 — 프런트 `STATUS_ORDER` 고칠 것), `user` 에 `authProvider` · `email`, `kycStatus` 에 `pending`(확인 대기) · `revoked`(철회됨), 체인 대기 예산 504 `CHAIN_TIMEOUT`(§1.5), 리셋 프리셋 `subscription` · 리셋이 Google 계정 · 지갑 · KYC 를 남김(§7). 이전: 2026-12-06(KST) — **더함(1차 제출 첫 관통)**: 정정 diff(T09, §6.6 — 신고서 판에 `kind` · `statements`, 시드 종목의 첫 초안은 v1 발행사 원안 + v2 STAR 초안), 홍보 문구 3분류(T10, §5.5 — 승인 전에 모든 홍보 문구 심사 필요, 409 `ADS_NOT_REVIEWED`), 매출 원장 · 가상 판매 배치 · 판매율(S8, §5.6), 정산 · 분배 · 소각(S9, §5.7), 공개 종목 `sales` · `settlement`(§5.1), 리셋 `preset: "scored"`(§7, 녹화용 72점 상태), 필수 점검 8개(`salesAssumptionBasis`, §6.5). 바뀜: 전이 표의 `open_subscribe` · `start_ops` 는 가상 판매 배치가 함께 기록(§1.7). 이전: 2026-12-05(KST) — **K23 로 하나 바뀜**: 투자자 역할은 콘솔 주소(`/events` · `/events/{id}` · `/score/catalog`)에서 403, 시뮬레이션은 승인 뒤 종목만(§4.12, 승인 전 403 `NOT_DISCLOSED`). **더함**: 공개 종목 `metrics`(D-24, §5.1), 광고 심사로 · 승인(T11, §5.2), 투자자 M4 계약 초안(§5.3), 체인 주소(§5.4, 운영자), T07 · T08 구현(§6.4 · §6.5 — 초안에 칸 더함), 하루 상한 0 = 없음(D-20, §6.1), 리셋 `preset`(§7), 오류 코드(§1.5). 이전: 2026-12-04 — **더하기만**: 공개 읽기 `GET /public/events` · `/public/events/{code}`(§5.1), 프록시 뒤 클라이언트 IP(§1.8), STAR Agent 기반(§6 — 연결 확인 · 사용량, `agent` 꼴, 429 `AI_LIMIT_REACHED`), T07 · T08 계약 초안(§6.4 · §6.5), health `ai.model` · `ai.cacheOnly`, 재채점 규칙 한 줄(§4.11). M1 주소 · 응답 꼴은 그대로. 이전: 2026-12-03 최초 작성(공통 · 인증 · health · M1 · 데모 리셋). 작성 · 관리: bustar-backend

- 이 문서는 프런트(`frontend/apps/web` · `apps/admin`)와 백엔드(`backend/`, bustar-api)의 계약이다. 백엔드가 쓰고 관리한다. 프런트는 바꿔 달라고 요청만 한다.
- 계약을 바꾸면 위 "갱신" 줄과 §9 변경 기록에 적는다. 적힌 것만 믿는다 — 응답에 있어도 여기 없는 칸은 바뀔 수 있다.
- 일정: M1 12-05(이 판), M2 · M4 12-07, M3 12-08(plan.md T26).
- **모든 데이터는 가상이다.** 실제 기관(DART · 예탁원 · 증권사 · 신탁 · 예매처 · PG) 연동은 모의다.

## 0. 2026-12-07 덱 v7 변경 — BRF-27 · Baseline / Upside 워터폴

상태: **구현됨**(2026-12-07 — 단위 · PG 시험 + 시험 API `bustar-api-trial` 에서 BRF-27 전 과정을 실제 요청으로 확인). 운영 `bustar-api`(18400)는 아직 예전 판 — 메인 세션이 프런트와 함께 바꾼다.

정본: 덱 v7(`docs/source/pitch_deck_v7.txt` 06~14장) · 시뮬레이터 원문(`docs/source/deck_v7_simulator.js`) · D-36 · D-38. **이 절이 아래 절과 부딪히면 이 절이 앞선다.** 아래 절의 주소 · 꼴은 그대로 두고(지금 빌드본이 깨지지 않게) **칸을 더한다**. 없어지는 칸은 없다 — 뜻이 바뀌는 칸만 아래 "바뀐 뜻" 표에 적는다.

### 0.1 한눈에

| 무엇 | 전(덱 v2) | 지금(덱 v7) |
|---|---|---|
| 데모 종목 | WAVE-27 · YEONGDO-27 | **BRF-27** "부산국제록페스티벌 2027" — 글로벌 스테이지 · 관객 선순위(모집 16억 = 1만 원 × 16만 주, 청산 2027.12) · **BIFF-27** "부산국제영화제 2027" — 해운대 야외 스크린 · 확장 상영(모집 6억, 오픈 예정). WAVE-27 · YEONGDO-27 은 시드에서 빠짐 |
| 증권이 되는 것 | 행사 전체(티켓 · 협찬 · F&B) | **Upside 층만**(업그레이드권 매출 100% + 확장 존 F&B 입점수수료 · MD 마진). Baseline(메인 스테이지 · 무료 프로그램 · 장소 · 안전)은 예산 — 증권과 무관 |
| 판매율 | 티켓 판매율 | **업그레이드권 판매율**(2일 × 일 2.5만 명 = 최대 5만 장, 8만 원 · 부가세 포함) |
| 조달 | 투자자 4억 + 발행인 후순위 2억 + 협찬 선입금 | **관객 선순위 16억**(토큰 — 체인 위) + **금융사 후순위 8.32억**(계좌부 · 신탁 기록, 모의 — 체인 밖). 사업비 24.32억 |
| 배분 | 이익 × 투자자 몫 40% | **워터폴**: 관객 원금 → 금융사 원금 → 운영사 성과보수(잔여 10% · 상한 1억) → 관객 목표수익(원금 15%까지) → 금융사 목표수익(원금 25%까지) → 초과이익 50% 부산 축제기금 / 50% 관객 · 금융사 반분. 로열티 3%(총판매)는 워터폴 앞에서 공제 |
| 기준값(기본) | 손익분기 65.3% · 손실 시작 37.5% | **손익분기 65.1% · 관객 원금 손실 시작 42.8%** |
| 85% 판매 | 투자자 +14.2% | **관객 +18.5% · 금융사 +31.7% · 부산시 환원 2.14억(로열티 1.02 + 기금 1.12)** · 사업 손익 +7.5억 |
| 시연 핵심 | 보강 토글 72 → 78 | **발행 게이트**: 기본 → 손익분기 65.1% **발행 적합** / 보수(개런티↑) → 91.1% **발행하지 않음**(게이트 = 손익분기 ≤ 80%) |
| 투자자 A | 52주 청약 → 40주 | **65주 청약 → 50주**(1.3배 안분) → 85% 정산 **592,400원 · +18.5%**(1주 11,848원) |

**숫자는 모두 백엔드가 계산한다**(덱 11장 모델을 원 단위 정수로 옮김 — 아래 0.3). 화면은 다시 계산하지 않는다.

### 0.2 덱 숫자 대조표(기본 프리셋, 백엔드 값 — 시험이 고정)

| 판매율 | 업그레이드권 | 사업 손익 | 관객 수익률 | 금융사 수익률 | 부산시 환원 |
|---|---|---|---|---|---|
| 100% | 50,000장 | +1,306,409,091 | +26.9% | +47.8% | 499,204,545(4.99억) |
| 90% | 45,000장 | +932,568,182 | +21.1% | +36.8% | 303,655,682(3.04억) |
| **85%(기본)** | 42,500장 | **+745,647,727** | **+18.5%** | **+31.7%** | **213,541,477(2.14억 = 로열티 102,000,000 + 기금 111,541,477)** |
| 70% | 35,000장 | +184,886,364 | +10.4% | 0.0% | 84,000,000 |
| 65.1%(손익분기) | — | 0 근처 | 0.0% | 0.0% | — |
| 60% | 30,000장 | −188,954,546 | 0.0% | −22.7% | 72,000,000 |
| 50% | 25,000장 | −562,795,454 | 0.0% | −67.6% | 60,000,000 |
| 42.8%(관객 손실 시작) | — | −8.3억 근처 | 0.0% | −100.0% | — |
| 40% | 20,000장 | −936,636,364 | −6.5% | −100.0% | 48,000,000 |
| 30% | 15,000장 | −1,310,477,273 | −29.9% | −100.0% | 36,000,000 |

프리셋: **기본**(덱 BASE) 사업비 2,432,000,000 · 손익분기 65.1% · 손실 시작 42.8% → 발행 적합 / **보수**(헤드라이너 7억 · 서브 2.5억 · 가격 7만 원 · 관객 20억) 사업비 3,022,000,000 · 손익분기 **91.1%** · 손실 시작 60.3% → **발행하지 않음** / **낙관**(일 수용 3만 명 · 가격 9만 원) 손익분기 48.7% · 손실 시작 32.1% → 발행 적합.

85% 정산: 관객 선순위 지급 1,895,770,739원 ÷ 160,000주 = **1주 11,848원**(원 단위 버림, 남는 90,739원은 `dust` 로 기록) → 투자자 A 50주 = **592,400원**(+18.5%). 덱 10장의 592,500원은 덱이 반올림해 적은 값이다(모델값 592,428원).

### 0.3 계산 규칙(덱 11장 `costs` · `calc` · `solve` 를 원 단위 정수로)

- 사업비 8줄(`costs`): 헤드라이너(팀당 × 팀 수) · 서브헤드라이너 · 항공 · 숙박 · 기술 라이더(섭외비 × 15%) · 글로벌 스테이지 제작 · 존 운영(보안 · 인력 · 동선) · 해외 마케팅 · 공연 취소보험(섭외비 × 3%) · 발행 · 신탁 · 공시. 섭외비 = 헤드라이너 + 서브헤드라이너. 장소 · 안전 · 교통은 부산시 비금전 보강이라 사업비에 없다.
- 관객 선순위 = min(모집액, 사업비), 금융사 후순위 = 사업비 − 관객 선순위.
- 판매율 s 에서: 매수 n = ⌊최대 매수 × s⌋, 총판매 = n × 가격(부가세 포함), 순매출 = ⌊총판매 ÷ 1.1⌋, 부가세 = 총판매 − 순매출, 예매처 수수료 = ⌊순매출 × 4%⌋, 로열티 = ⌊총판매 × 3%⌋, F&B 입점수수료 = ⌊n × 1인 소비 1.5만 × 25%⌋, MD 마진 = ⌊n × 1.2만 × 30%⌋, **회수재원 = 순매출 − 예매처 수수료 − 로열티 + F&B + MD**, 사업 손익 = 회수재원 − 사업비.
- 워터폴(회수재원을 차례로): 관객 원금(≤ 선순위) → 금융사 원금(≤ 후순위) → 운영사 성과보수 = min(⌊잔여 × 10%⌋, 1억) → 관객 목표수익(≤ ⌊선순위 × 15%⌋) → 금융사 목표수익(≤ ⌊후순위 × 25%⌋) → 부산 축제기금 = ⌊잔여 × 50%⌋ → 나머지 반분(관객 ⌊½⌋, 금융사가 남는 1원). 미회수 손실 = max(사업비 − 회수재원, 0).
- 손익분기 · 관객 손실 시작은 **정확한 분수**로 구한다(덱의 이분법 40회와 같은 값, 표시 0.1%). 손익분기 = 회수재원 = 사업비, 손실 시작 = 회수재원 = 관객 선순위.
- 수익률은 반올림 전 금액으로(D-18). 부산시 환원 = 로열티 + 기금(Baseline 예산은 별도).

### 0.4 종목 꼴에 더하는 것 — `Event.festival` · `PublicEvent.festival`(§4.3 · §5.1)

축제(v7) 종목에만 객체, 예전 종목은 `null`. 공개 허용 목록에도 더한다(점수 · 등급 없음). 숫자 칸은 **지금 입력에서 계산**한 값이다(예: 프리셋을 바꿔 구조 설계를 확정하면 바뀐다). 텍스트 · 이미지 · 가상 주체 이름은 `docs/research/brf/demo-data.md` §0 · §3 · §4 · §7 · §8 · §9 · §11 값(시드 `backend/seed/brf27.go`).

**승인 전 공개 응답(D-24)**: `PublicEvent.festival` 은 승인(⑤) 전이면 투자 숫자를 지운다 — `investmentInfo: { "disclosed": false, "notice": "증권신고서와 함께 공시" }`, `capex` · `tranches[].share` · `tranches[].targetReturn` · 금융사 후순위 `tranches[1].amount` 가 `null`, `upside.fundedBy` 의 금융사 줄이 "금융사 후순위(증권신고서와 함께 공시)", `waterfall[].detail`(관객 원금 · 반분 줄 빼고)이 "증권신고서와 함께 공시". 관객 선순위 모집액 · 1주 가격 · 주수(= `offering`)와 업그레이드권 가격 · 수용 인원(상품 정보)은 남는다. 콘솔 `Event.festival`(콘솔 역할만)과 승인 뒤 공개는 `investmentInfo.disclosed: true` 로 다 싣는다.

```json
"festival": {
  "model": "baseline_upside_v7",
  "shortName": "부락페",
  "area": "삼락",
  "subtitle": "글로벌 스테이지 · 관객 선순위",
  "example": { "isExample": true, "notice": "예시 · 주최 측과 협의된 상품 아님", "realEventName": "부산국제록페스티벌" },
  "media": {
    "card": "/media/events/brf-27/card.webp", "hero": "/media/events/brf-27/hero.webp",
    "cardFallback": "/media/events/brf-27/card.jpg", "heroFallback": "/media/events/brf-27/hero.jpg",
    "alt": "강변 야외 무대와 관객을 그린 예시 이미지", "credit": "예시 이미지 · AI 생성", "aiGenerated": true,
    "past": { "label": "지난 축제", "src": "/media/events/brf-27/photo-2016-crowd-card.webp", "fallback": "/media/events/brf-27/photo-2016-crowd-card.jpg",
              "alt": "삼락생태공원 록페스티벌 무대 앞 관객", "caption": "2016 부산국제록페스티벌 · 삼락생태공원",
              "credit": "사진: 부산광역시 · Wikimedia Commons · CC BY-SA 4.0 (잘라 씀)", "aiGenerated": false }
  },
  "openingSoon": false,
  "phase": { "code": "preparing", "label": "준비 중" },
  "investmentInfo": { "disclosed": true, "notice": "" },
  "intro": "2000년 광안리에서 시작해 2011년부터 낙동강변 삼락생태공원에서 열리는, 국내에서 가장 오래 이어진 국제 록페스티벌입니다. …",
  "cardLine": "낙동강변 삼락생태공원 · 사흘간의 록페스티벌",
  "baseline": {
    "label": "Baseline · 예산", "summary": "모두의 축제로 지키는 층",
    "what": ["메인 스테이지 · 기존 무대", "무료 무대 · 시민 행사", "장소 · 안전 · 교통"],
    "fundedBy": ["시비 · 국비 예산", "주류 · 식음료 · 통신 협찬", "기본 입장권 매출"],
    "note": "투자가 부진해도 축제는 열립니다. 메인 스테이지 · 기존 무대와 무료 무대는 예산으로 지키며 증권과 무관합니다."
  },
  "upside": {
    "label": "Upside · 투자", "summary": "세계적 무대를 키우는 층",
    "what": ["글로벌 스테이지(가상) — 토 · 일 2일, 헤드라이너 2팀 · 서브 2팀(출연진 미정 · 가상)",
             "확장 존(가상) — 강변 로컬 키친 · 글로벌 스테이지 한정 MD · 쉼터", "해외 마케팅 · 공연 취소보험"],
    "fundedBy": ["관객 선순위 16억 원 (1만 원 × 16만 주)", "금융사 후순위 8.32억 원"],
    "revenue": ["글로벌 스테이지 업그레이드권 매출 100%", "확장 존 F&B 입점수수료 25% · MD 마진 30%"],
    "note": "초과이익 50% 가 다음 해 Baseline(부산 축제기금)으로 내려옵니다."
  },
  "capex": 2432000000,
  "tranches": [
    { "key": "senior", "label": "관객 선순위", "holder": "관객(일반 투자자)", "amount": 1600000000, "share": { "bp": 6579, "pct": 65.8 },
      "unitPrice": 10000, "units": 160000, "targetReturn": { "bp": 1500, "pct": 15 }, "rank": 1, "absorbsLossFirst": false,
      "onChain": true, "record": "토큰(Solana devnet) · 권리 정본은 전자등록 계좌부(모의)",
      "note": "글로벌 스테이지 업그레이드권 매출에서 가장 먼저 원금을 돌려받습니다. 원금은 보장되지 않습니다." },
    { "key": "junior", "label": "금융사 후순위", "holder": "금융사 A (가상)", "amount": 832000000, "share": { "bp": 3421, "pct": 34.2 },
      "unitPrice": null, "units": null, "targetReturn": { "bp": 2500, "pct": 25 }, "rank": 2, "absorbsLossFirst": true,
      "onChain": false, "record": "계좌부 · 신탁 기록(모의)", "note": "손실을 먼저 흡수합니다. 보증이 아닙니다." }
  ],
  "upgradePass": { "name": "글로벌 스테이지 업그레이드권", "price": 80000, "vatIncluded": true, "days": 2, "dailyCapacity": 25000, "maxTickets": 50000,
                   "includes": "기본 입장권 + 글로벌 스테이지(토 · 일) · 확장 존 입장",
                   "baseTicketNote": "기본 입장권(약 12만 원 · 1일권)은 지금처럼 판매하는 Baseline 매출로 SPC 와 무관합니다. …" },
  "revenueSources": [ { "key": "upgrade", "label": "글로벌 스테이지 업그레이드권 매출 100%" }, { "key": "fnb", "label": "확장 존 F&B 입점수수료 25%" }, { "key": "md", "label": "확장 존 MD 마진 30%" } ],
  "deductions": ["부가세", "예매처 수수료 4%", "부산시 브랜드 로열티 3%(총판매)"],
  "waterfall": [
    { "no": 1, "key": "seniorPrincipal", "label": "관객 원금", "detail": "16억 원" },
    { "no": 2, "key": "juniorPrincipal", "label": "금융사 원금", "detail": "8.32억 원" },
    { "no": 3, "key": "operatorBonus", "label": "운영사 성과보수", "detail": "잔여 10% · 상한 1억 원" },
    { "no": 4, "key": "seniorTarget", "label": "관객 목표수익", "detail": "원금의 15%까지" },
    { "no": 5, "key": "juniorTarget", "label": "금융사 목표수익", "detail": "원금의 25%까지" },
    { "no": 6, "key": "cityFund", "label": "초과이익 50% 부산 축제기금", "detail": "다음 해 Baseline" },
    { "no": 7, "key": "excessSplit", "label": "초과이익 나머지 관객 · 금융사 반분", "detail": "" }
  ],
  "schedule": [
    { "key": "subscription", "dday": "D-120", "date": "2027-06-03", "label": "증권신고서 효력 · 관객 선순위 청약", "kind": "offering" },
    { "key": "headliner", "dday": "D-45", "date": "2027-08-17", "label": "헤드라이너 2팀 출연 계약 · 공연 취소보험 가입", "kind": "disclosure" },
    { "key": "salesStart", "dday": "D-30", "date": "2027-09-01", "label": "업그레이드권 판매 시작 · 일 1회 판매율 공시", "kind": "disclosure" },
    { "key": "festival", "dday": "D-DAY", "date": "2027-10-01", "label": "축제 · 업그레이드권 · 확장 존 매출 신탁 집계", "kind": "event" },
    { "key": "settlement", "dday": "D+45", "date": "2027-11-17", "label": "정산 · 워터폴 분배 · 토큰 소각", "kind": "settlement" }
  ],
  "zone": { "label": "확장 존(가상)", "parts": [
      { "key": "fnb", "label": "강변 로컬 키친", "items": ["부산 로컬 먹거리(어묵 · 돼지국밥 · 밀면 · 씨앗호떡)", "로스터리 커피 · 베이커리", "무알코올 음료"], "rule": "입점수수료 = 매출의 25%" },
      { "key": "md", "label": "글로벌 스테이지 한정 MD", "items": ["한정 티셔츠", "페스티벌 타월", "우비(판초)", "반다나", "재사용 컵"], "rule": "MD 마진 30%" },
      { "key": "rest", "label": "쉼터", "items": ["그늘막", "휴대폰 충전", "물품 보관"], "rule": "" } ],
    "note": "입점 10곳 안팎 · 업체 이름은 모두 가상. 주류 판매권은 Baseline 협찬으로 남아 SPC 에 들어오지 않습니다. …" },
  "riskCases": [
    { "key": "headlinerCancel", "title": "헤드라이너 출연 취소", "kind": "fact", "source": "주최 측 공식 공지(2026-10-01)",
      "text": "2026년 개막 전날 1일차 해외 헤드라이너가 건강 사유로 불참을 알려 2일차 헤드라이너가 이틀 연속 무대에 섰습니다. 이 종목은 공연 취소보험(섭외비의 3%)과 동급 대체 출연 조항을 둡니다." },
    { "key": "pandemic", "title": "감염병 · 행정 취소", "kind": "fact", "source": "언론 보도(2020) · 부산시 보도자료(2021)", "text": "감염병 등으로 축제가 취소 · 축소된 해가 있습니다(2020 취소)." },
    { "key": "weather", "title": "야외 강변 기상", "kind": "general", "source": "", "text": "야외 강변 행사라 기상에 따라 운영이 바뀔 수 있습니다." },
    { "key": "capacity", "…": "" }, { "key": "publicBudget", "…": "" }
  ],
  "perks": { "outsideSecurity": true, "items": ["업그레이드권 선예매", "한정 굿즈"], "note": "증권 밖 별도 혜택입니다 — 수익과 무관합니다." },
  "publicSupport": { "label": "부산시 비금전 보강", "items": ["장소 · 안전 · 교통 인프라", "다년 개최 협약", "시 채널 홍보 · 감독"], "note": "금전 보증 · 손실보전은 하지 않습니다(가정 시나리오 · 부산시와 협의된 것 아님)." },
  "nextRound": { "code": "BRF-28", "label": "BRF-28 우선 청약권", "eligibility": "보유자", "displayOnly": true, "note": "표시만 — 실제 청약 기능이 아닙니다." },
  "recruit": null
}
```

| 칸 | 뜻 |
|---|---|
| `example` | 실제 행사 이름을 빌린 **예시**. `notice` 를 종목 이름 가까이에 늘 보인다 |
| `media` | 이미지 경로(같은 출처 정적 파일, `frontend/apps/web/public/media/events/<code>/`). `card` · `hero` 는 WebP, `cardFallback` · `heroFallback` 은 같은 이름 JPG. `credit` 은 card · hero 의 출처 문구(`aiGenerated: true` → "예시 이미지 · AI 생성"). `past` 는 종목 페이지 보조 자리 "지난 축제" 사진(실제 사진 · CC BY-SA — `credit` 을 사진 바로 아래에), 없으면 `null`(BIFF-27). 파일은 bustar-busan-research 가 넣는다 — 파일이 없을 수 있으니 화면은 대체 그림을 둔다. 부락페 AI 이미지는 다시 만드는 중이고 파일 이름은 그대로 |
| `openingSoon` | BIFF-27 처럼 아직 채점 전인 "오픈 예정" 카드 |
| `phase` | 카드 · 종목 머리의 단계 이름(서버가 상태로 정함): `opening_soon` 오픈 예정(BIFF-27, 승인 전) · `preparing` 준비 중(승인 전 — D-41 제출 순간의 BRF-27) · `subscription_soon` 청약 예정(승인) · `recruiting` 모집 중(청약 · 배정) · `operating` 운영 중(발행 · 운영) · `settled` 정산(정산 · 분배) · `closed` 종료 |
| `investmentInfo` | 위 "승인 전 공개 응답" — `disclosed:false` 면 null 칸은 `notice` 로 그린다 |
| `intro` · `cardLine` | 화면용 소개(홍보 문구 — 투자 권유 · 수익 언급 없음, demo-data.md §8). BIFF-27 도 있음 |
| `zone` | 확장 존 구성(가상, demo-data.md §4). BIFF-27 은 `null` |
| `riskCases` | 투자 위험 요인. `kind: "fact"` 는 실제 있었던 일(아티스트 이름 없이, `source` 에 출처), `"general"` 은 일반 위험(실제 사례 아님 — 기상 취소 실제 사례는 없다). 신고서 투자위험 문단에도 `fact` 만 둘째 문단으로 붙는다(§0.12). BIFF-27 은 `[]` |
| `tranches[].share` | 사업비 중 비중 |
| `tranches[].onChain` | 관객 선순위만 `true`(토큰), 금융사 후순위는 `false`(계좌부 · 신탁 기록, 모의) |
| `schedule[].date` | 덱 일정(D-120 · D-45 · D-30 · D-DAY)은 축제 시작일(2027-10-01)에서, D+45 는 **끝난 날(10-03)에서** 계산 → 정산 2027-11-17. 청산(`liquidationOn`)은 2027-12-01(카드 "청산 2027.12") |
| `recruit` | 청약 · 배정 상태에서만, 그 밖은 `null`. `{ "rate": Rate, "virtual": true, "label": "모집률 가상", "opensOn": "2027-06-03", "closesOn": "2027-06-16", "asOf": "2027-06-04", "daysLeft": 12, "dday": "D-12", "badge": "모집중 D-12", "clockNote": "데모 시계 기준(가상)" }` — 덱 10장 카드 "모집중 D-12 · 모집률 가상 62%". **모두 고정 표시값(데모 시계 기준, 계산 아님)**: 청약 기간 = 일정 `subscription` 날(D-120)부터 14일, `asOf`(가상 오늘) = `closesOn` − `daysLeft`. 실제 달력과 무관하다. 카드 머리는 `badge` 를 그대로 쓴다(남은 날을 모르면 `daysLeft` · `closesOn` · `asOf` 가 `null`, `dday` "", `badge` "모집중"). 마감일은 `dday` "D-DAY"(2026-12-07 더함) |

BIFF-27: `venueName` "해운대해수욕장 야외 특설 스크린(가상)", `scene` `STAGE`, 2027-10-07~16(예시 — 화면에 날짜를 꼭 쓰지 않아도 됨), 청산 2027-12-20, 관객 선순위 6억 = 1만 원 × 6만 주, 금융사 후순위 "금융사 B (가상)", `upgradePass.name` "야외 스크린 프리미엄석", `media` 는 AI 예시(`past: null`).

### 0.5 채점 입력 — `input.festival`(§4.1 에 더함)

축제(v7) 종목은 `input.festival` 에 덱 11장의 가정값을 원 · bp · 명 단위로 둔다. **`input.festival` 이 있으면 예전 칸 일부는 서버가 덮어쓴다**(보내지 않아도 된다): `projectCost` = 사업비, `ticketCapacity` = 최대 매수, `ticketPrice` = 업그레이드권 가격, `units` = 관객 선순위 ÷ `unitPrice`, `subordinatedAmount` = 금융사 후순위, `sponsorRevenue` · `fnbMdRevenue` · `sponsorPrepayAmount` · `investorProfitShareBp` = 0.

| 칸 | 덱 | 단위 | BRF-27 기본 |
|---|---|---|---|
| `headlinerFee` · `headlinerCount` | hl · hlN | 원/팀 · 팀 | 500000000 · 2 |
| `subHeadlinerFee` · `subHeadlinerCount` | sub · subN | 원/팀 · 팀 | 200000000 · 2 |
| `upgradePrice` | price | 원(부가세 포함) | 80000 |
| `dailyCapacity` · `days` | capDay · days | 명 · 일 | 25000 · 2 |
| `seniorAmount` | senior | 원(`unitPrice` 의 배수) | 1600000000 |
| `seniorTargetBp` · `juniorTargetBp` | sH · jH | bp | 1500 · 2500 |
| `cityFundBp` · `royaltyBp` | fund · roy | bp | 5000 · 300 |
| `fnbSpendPerHead` · `fnbCommissionBp` | fnb · fnbR | 원 · bp | 15000 · 2500 |
| `mdSpendPerHead` · `mdMarginBp` | md · mdR | 원 · bp | 12000 · 3000 |
| `travelRiderBp` · `insuranceBp` | trv · ins | bp(섭외비 대비) | 1500 · 300 |
| `stageCost` · `zoneOpsCost` · `marketingCost` · `issuanceCost` | stage · ops · mkt · iss | 원 | 400000000 · 150000000 · 150000000 · 80000000 |
| `platformFeeBp` | plat | bp | 400 |
| `operatorShareBp` · `operatorCap` | opR · opCap | bp · 원 | 1000 · 100000000 |

- 검사 실패는 422 `fields[].field` = `input.festival.headlinerFee` 꼴. 예전 종목(`festival` 없음)은 전과 같다.
- **"출처" 이름(2026-12-07)**: 근거 문장(§6.4 `sentences[].sources[].label`) · 신고서 점검 · 기재 사항의 출처 이름은 축제 종목에서 축제 이름으로 나온다 — `subordinatedAmount` "금융사 후순위 출자" · `ticketCapacity` "업그레이드권 판매 가능 수량" · `ticketPrice` "업그레이드권 단가" · `projectCost` "Upside 사업비(글로벌 스테이지 · 확장 존)" · `baseSellThroughBp` "업그레이드권 기본 판매율" · `units` "관객 선순위 발행 주수" · `rainInsurance` "공연 취소보험" · `headlinerConfirmed` "헤드라이너 출연 계약(D-45 수시공시)" · `issuerPriorEditions` "운영사(위탁 기획사) 동급 축제 운영 실적" · `artistContractSigned` "서브헤드라이너 · 무대 제작 계약" · `venueContractSigned` "장소 사용 · 다년 개최 협약" · `conflictDisclosed` "이해상충 3원칙 · 금융사 후순위 기재" 등(정본 `backend/internal/score/fields.go` `FestivalFieldLabels`). `field`(칸 이름)는 그대로.

### 0.6 STAR Score · 발행 게이트 · 프리셋(§4.8 ~ §4.12)

- 10지표 100점은 그대로(묶음 · 지표 `key` 같음). 축제 종목은 규칙 판 `rulesVersion: "v7-festival-2026-12-07"` — 지표 안 항목(`items`)이 v7 구조(Upside 사업비 · 공연 취소보험 · 후순위 비중 · 관객 손실 시작 · 워터폴 · 부산 기금 환원 …)를 본다. 예전 종목은 `deck-repro-2026-12-03` 그대로.
- **`result.gate` 더함**(모든 채점 결과 · 기록):

```json
"gate": { "passed": true, "code": "issue", "label": "발행 적합",
          "breakEven": { "exists": true, "sellThrough": { "bp": 6505, "pct": 65.1 }, "note": "" },
          "limit": { "bp": 8000, "pct": 80 },
          "rule": "손익분기 판매율이 80% 이하일 때만 발행합니다.",
          "reason": "손익분기 65.1% ≤ 80% — 이 라인업이면 증권이 됩니다." }
```

  `code`: `issue`(발행 적합) · `no_issue`(발행하지 않음 — 보수 91.1%: "손익분기 91.1% > 80% — 이 라인업으로는 발행하지 않습니다."). 손익분기가 0~100% 안에 없으면(100% 에서도 손실) `no_issue`.
- `result.keyFigures` 에 더함: `juniorReturn`(기본 판매율의 금융사 수익률 Rate) · `cityReturn`(기본 판매율의 부산시 환원 원) · `businessProfit`(기본 판매율의 사업 손익 원) · `capex` · `senior` · `junior`. 예전 칸 `baseReturn` = **관객 선순위 수익률**, `lossStart` = **관객 원금 손실 시작**. 예전 종목은 새 칸이 `null`.
- `result.model`: `festival_v7` · `legacy`.
- **게이트가 상태를 막는다**: `POST /events/{id}/structure` 에서 적용할 입력의 게이트가 `no_issue` 면 **409 `ISSUE_GATE_FAILED`**(`details: { gate, preset }`) — 구조 설계 · 신고서 · 발행으로 가지 않는다. `POST /events/{id}/issue` 도 같은 검사(방어).
- **보강 토글(72 → 78)은 축제 종목에서 쓰지 않는다** — 프리셋 전환이 그 자리를 잇는다. 주소는 남긴다(예전 종목 · 지금 빌드본).

#### `GET /api/v1/events/{id}/presets` — 콘솔 역할(투자자 403) — 새 주소

덱 11 · 12장 "기본 → 발행 적합 / 보수 → 발행하지 않음" 을 한 번에. 저장하지 않는 계산(상태 무관). 축제 종목이 아니면 409 `STATE_CONFLICT`(`details.reason: "not_festival"`).

```json
{ "event": { "…": "§4.8 event" },
  "current": "base",
  "presets": [
    { "code": "base", "label": "기본", "description": "개런티 5억 / 2억 · 가격 8만 원 · 관객 16억",
      "overrides": {},
      "capex": 2432000000, "senior": 1600000000, "junior": 832000000,
      "breakEven": { "exists": true, "sellThrough": { "bp": 6505, "pct": 65.1 }, "note": "" },
      "lossStart": { "exists": true, "sellThrough": { "bp": 4280, "pct": 42.8 }, "note": "" },
      "gate": { "…": "위 gate — issue" },
      "score": { "total": 0, "verdict": { "…": "§4.8 verdict" } },
      "base": { "…": "Row(§0.7) — 기본 판매율 85%" } },
    { "code": "conservative", "label": "보수 (개런티↑)", "description": "개런티 7억 / 2.5억 · 가격 7만 원 · 관객 20억",
      "overrides": { "headlinerFee": 700000000, "subHeadlinerFee": 250000000, "upgradePrice": 70000, "seniorAmount": 2000000000 },
      "capex": 3022000000, "…": "breakEven 91.1% · lossStart 60.3% · gate no_issue" },
    { "code": "optimistic", "label": "낙관 (수용↑)", "description": "일 수용 3만 명 · 가격 9만 원",
      "overrides": { "dailyCapacity": 30000, "upgradePrice": 90000 }, "…": "breakEven 48.7% · gate issue" }
  ],
  "source": "rules", "disclosure": { "…": "§1.6" } }
```

- 프리셋은 **저장된 입력에 거는 배율**이다(BRF-27 기본 입력에 걸면 덱 PRE 값이 그대로 나온다). 그래서 `current` 는 늘 `"base"`(= 저장된 입력), `base.overrides` 는 `{}`. `overrides` 는 칸 → 바뀐 값(원 · 명).
- `score.total` · `verdict` 는 그 프리셋 입력을 룰 엔진으로 채점한 값(저장 안 함). BRF-27: **기본 83 조건부추진 · 보수 69 구조보완 · 낙관 87 적극추진**(규칙 판 `v7-festival-2026-12-07`). 채점(`POST /score`) 결과도 83.
- `capex`: 기본 · 낙관 2,432,000,000 · 보수 3,022,000,000. `base` 는 그 프리셋의 기본 판매율(85%) 행(`markers: ["base"]`).

#### 프리셋을 받는 주소(본문 칸 `preset` 더함)

- `POST /events/{id}/score/reinforce` 본문 `{ "preset": "conservative" }` → `comparison.before` = 저장된 입력, `after` = 그 프리셋(둘 다 `gate` 포함), `comparison.preset` = 코드. **축제 종목에서 본문이 비면 `{ "preset": "conservative" }`**(덱 12장 시연). 예전 토글 칸과 함께 보내면 422.
- `POST /events/{id}/structure` 본문 `{ "preset": "base" }` → 그 프리셋을 입력에 저장하고(`inputVersion` +1) 구조 설계 채점 기록. 게이트 실패면 409 `ISSUE_GATE_FAILED`. 축제 종목에서 본문이 비면 `{ "preset": "base" }`(= 저장된 입력 그대로 확정).
- `GET /events/{id}/simulation?preset=conservative` · `&at=7250`(아래).

### 0.7 판매율 시뮬레이션(§4.12) — 축제 종목

쿼리 더함: `preset`(`base` · `conservative` · `optimistic`, 없으면 저장된 입력) · `at`(bp 0~10000, 있으면 그 판매율 행을 `rows` · `sensitivity` 에 `markers: ["current"]` 로 끼움 — "현재" 행). 투자자 역할은 `preset` 을 쓸 수 없다(400) — 승인된 입력만.

**예전 칸은 남기고 뜻만 바뀐다(축제 종목)**:

| 칸 | 축제 종목에서의 뜻 |
|---|---|
| `offering` | 관객 선순위(16억) |
| `subordinated` | 금융사 후순위(8.32억) |
| `sponsorPrepay` · `investorProfitShare` | 0 |
| `fundingTotal` · `projectCost` · `fundingGap` | 선순위 + 후순위 · 사업비(24.32억) · 0 |
| `breakEven` · `lossStart` | 손익분기 · **관객 원금 손실 시작** |
| `sensitivity` | **덱 표: 100 · 90 · 85 · 70 · 60 · 50 · 40 · 30% + 기본 판매율 + 손익분기 + 손실 시작(+ `at`)**, 내림차순. 같은 판매율은 한 행(`markers` 를 합침) |
| `Row.ticketsSold` · `ticketRevenue` | 업그레이드권 매수 · 총판매(부가세 포함) |
| `Row.sponsorRevenue` | 0 |
| `Row.fnbMdRevenue` | 확장 존 수익(F&B 입점수수료 + MD 마진) |
| `Row.totalRevenue` | **회수재원**(워터폴에 들어가는 돈) |
| `Row.projectCost` · `operatingProfit` | 사업비 · 사업 손익 |
| `Row.subordinatedAbsorbed` | 금융사 후순위가 흡수한 손실(= 후순위 원금 − 돌려받은 원금) |
| `Row.investorProfit` · `investorPayout` · `investorReturn` | **관객 선순위** 손익 · 지급액 · 수익률 |
| `Row.zone` | `profit`(사업 손익 ≥ 0) · `absorbed`(금융사가 손실 흡수 — 관객 0%) · `loss`(관객 원금 손실) |

**더하는 칸**: `Row.festival`(축제 종목만, 예전 종목 `null`)과 `simulation.festival`.

```json
"festival": {
  "upgradeSold": 42500, "grossSales": 3400000000, "vat": 309090910, "netSales": 3090909090,
  "platformFee": 123636363, "royalty": 102000000, "fnbIncome": 159375000, "mdIncome": 153000000,
  "recoveryPool": 3177647727, "capex": 2432000000, "businessProfit": 745647727,
  "waterfall": { "seniorPrincipal": 1600000000, "juniorPrincipal": 832000000, "operatorBonus": 74564772,
                 "seniorTarget": 240000000, "juniorTarget": 208000000, "cityFund": 111541477,
                 "seniorExcess": 55770739, "juniorExcess": 55770739, "unrecovered": 0 },
  "senior": { "principal": 1600000000, "payout": 1895770739, "profit": 295770739, "return": { "bp": 1849, "pct": 18.5 }, "perUnitPayout": 11848 },
  "junior": { "principal": 832000000, "payout": 1095770739, "profit": 263770739, "return": { "bp": 3170, "pct": 31.7 } },
  "operator": { "bonus": 74564772 },
  "city": { "royalty": 102000000, "fund": 111541477, "total": 213541477 }
}
```

`simulation.festival`:

```json
"festival": {
  "model": "festival_v7",
  "preset": { "code": "base", "label": "기본" },
  "costs": [
    { "key": "headliner", "label": "헤드라이너 2팀 (팀당 5억)", "amount": 1000000000 },
    { "key": "subHeadliner", "label": "서브헤드라이너 2팀 (팀당 2억)", "amount": 400000000 },
    { "key": "travelRider", "label": "항공 · 숙박 · 기술 라이더 (섭외비 15%)", "amount": 210000000 },
    { "key": "stage", "label": "글로벌 스테이지 제작", "amount": 400000000 },
    { "key": "zoneOps", "label": "존 운영 (보안 · 인력 · 동선)", "amount": 150000000 },
    { "key": "marketing", "label": "해외 마케팅", "amount": 150000000 },
    { "key": "insurance", "label": "공연 취소보험 (섭외비 3%)", "amount": 42000000 },
    { "key": "issuance", "label": "발행 · 신탁 · 공시", "amount": 80000000 }
  ],
  "capex": 2432000000, "senior": 1600000000, "junior": 832000000, "seniorUnits": 160000, "unitPrice": 10000,
  "upgradePrice": 80000, "maxTickets": 50000,
  "terms": { "seniorTarget": { "bp": 1500, "pct": 15 }, "juniorTarget": { "bp": 2500, "pct": 25 }, "cityFund": { "bp": 5000, "pct": 50 },
             "royalty": { "bp": 300, "pct": 3 }, "platformFee": { "bp": 400, "pct": 4 }, "operatorShare": { "bp": 1000, "pct": 10 }, "operatorCap": 100000000 },
  "gate": { "…": "§0.6 gate" },
  "presets": [ { "code": "base", "label": "기본", "breakEven": { "…": "" }, "lossStart": { "…": "" }, "gate": { "…": "" }, "capex": 2432000000 }, "… conservative · optimistic" ],
  "waterfallOrder": "관객 원금 → 금융사 원금 → 운영사 성과보수 → 관객 목표수익 → 금융사 목표수익 → 초과이익(부산 기금 / 나머지는 관객 · 금융사 반분)",
  "notes": ["장소 · 안전 · 교통 인프라는 부산시의 비금전적 보강으로 사업비에서 제외했습니다.", "모든 수치는 설명용 가정 · 개런티는 비공개 추정치 · 수익률은 1회차 정산 기준(연환산 아님)", "부산시 환원 = 로열티 3% + 초과이익 50% 기금 · Baseline 예산은 별도"]
}
```

- 공개 `metrics.sensitivity`(§5.1)는 축제 종목에서 **10행**(덱 표 8행 + 손익분기 + 관객 손실 시작, 85% 는 `isBase: true`). `investorReturn` = 관객 선순위 수익률.
- `simulation.festival.presets[]` 는 프리셋 전환 단추에 바로 쓸 요약(점수 없음 — 점수는 콘솔 `GET /presets`). 투자자 역할 응답에서는 `presets` 가 빈 배열이다(승인된 입력만 보인다).

### 0.8 매출 · 판매율 공시(§5.6 · §5.1 `sales`) — 축제 종목

- 판매율 = **업그레이드권 판매율**. 원장 갈래(`ledger[].channel.code`) **더함**: 축제 종목은 `ticket`(업그레이드권 총판매, 부가세 포함, `quantity` = 매수, 이름 "업그레이드권(예매처 · 가상)") · **`zone_fnb`**("확장 존 F&B 입점수수료(25%)" — 갈래 이름표 "확장 존 F&B 입점수수료(POS · 가상)") · **`zone_md`**("확장 존 MD 마진(30%)" — "확장 존 MD 마진(POS · 가상)"). 확장 존 두 줄은 SPC 몫(이미 수수료 · 마진)이고 4차 배치에만 생긴다. `sponsor` · `fnb_md` 는 축제 종목에 없다(예전 종목은 그대로). 마이그레이션 0008 이 원장 갈래 검사를 넓힘(더하기만).
- 배치 일정(누적 = 기본 판매율 × 35 · 65 · 85 · 100%): 1 "1차 판매(D-30)" 29.75%(14,875장) · 2 "2차 판매(D-14)" 55.25%(27,625장) · 3 "3차 판매(D-7)" 72.25%(36,125장 — 손익분기 65.1% 넘음) · 4 "현장 판매 · 확장 존 F&B · MD(D-DAY)" 85%(42,500장).
- `ticketCapacity` = 최대 매수(50,000), `ticketsSold` = 판 매수. `revenue.ticket` = 총판매, `revenue.sponsor` = 0, `revenue.fnbMd` = 확장 존 수익(`zone_fnb` + `zone_md`), `revenue.total` = 셋의 합(총판매 기준 — 전과 같은 덧셈). 85%: ticket 3,400,000,000 · fnbMd 312,375,000 · total 3,712,375,000.
- **더함**: `sales.product` = `{ "code": "upgrade_pass", "label": "업그레이드권" }`(예전 종목 `{ "code": "ticket", "label": "티켓" }`) · `sales.festival` = `{ "grossSales", "vat", "netSales", "platformFee", "royalty", "zoneIncome", "recoveryPool", "capex", "seniorCovered": Rate(회수재원 ÷ 관객 선순위, 최대 100%) }` — **원장에 들어온 것 기준**(확장 존 수익은 4차 배치 전 0) · 공개 `sales.lossStart`(관객 손실 시작 — 막대 위 두 번째 기준선) · 공개 `sales.product`. 85%: recoveryPool 3,177,647,727.
- `sales.zone` · 내 계좌 예상 분배금 · 예상 부산시 환원은 **지금 판매율을 시뮬에 넣은 행**(확장 존 수익도 그 판매율만큼)으로 계산한다 — 종목 화면 구간 · 슬라이더와 같은 값. 그래서 4차 배치 전에는 `sales.festival.recoveryPool`(원장)이 시뮬 행보다 작다.
- 예매(§5.3.7) `booking` 에 **더함** `product`(`{code, label}` — 축제 종목 `upgrade_pass` · 이름표는 `festival.upgradePass.name`, 예: "글로벌 스테이지 업그레이드권"). 축제 종목 `provider` = "예매처 A (모의 연동)", `ticketPrice` = 업그레이드권 가격.

### 0.9 정산 · 분배 · 소각(§5.7) — 축제 종목

- `settlement` 의 예전 칸: `revenue` = §0.8 과 같음, `projectCost` = 사업비, `operatingProfit` = 사업 손익, `subordinated` = `{ amount: 금융사 후순위, absorbed: 흡수한 손실 }`, `investor` = **관객 선순위**(`units` 160,000 · `principal` 16억 · `profitShare` 0 · `profit` · `payout` · `return` · `perUnitPayout` · `dust`), `zone`, `check`(같은 판매율 시뮬 행과 같은가).
- **더함 `settlement.waterfall`**:

```json
"waterfall": {
  "model": "festival_v7",
  "grossSales": 3400000000, "vat": 309090910, "netSales": 3090909090, "platformFee": 123636363, "royalty": 102000000,
  "fnbIncome": 159375000, "mdIncome": 153000000, "recoveryPool": 3177647727, "capex": 2432000000, "businessProfit": 745647727,
  "steps": [
    { "no": 1, "key": "seniorPrincipal", "label": "관객 원금", "to": "senior", "cap": 1600000000, "amount": 1600000000 },
    { "no": 2, "key": "juniorPrincipal", "label": "금융사 원금", "to": "junior", "cap": 832000000, "amount": 832000000 },
    { "no": 3, "key": "operatorBonus", "label": "운영사 성과보수(잔여 10% · 상한 1억)", "to": "operator", "cap": 100000000, "amount": 74564772 },
    { "no": 4, "key": "seniorTarget", "label": "관객 목표수익(원금의 15%까지)", "to": "senior", "cap": 240000000, "amount": 240000000 },
    { "no": 5, "key": "juniorTarget", "label": "금융사 목표수익(원금의 25%까지)", "to": "junior", "cap": 208000000, "amount": 208000000 },
    { "no": 6, "key": "cityFund", "label": "초과이익 50% → 부산 축제기금", "to": "city", "cap": null, "amount": 111541477 },
    { "no": 7, "key": "seniorExcess", "label": "초과이익 나머지 반분 — 관객", "to": "senior", "cap": null, "amount": 55770739 },
    { "no": 8, "key": "juniorExcess", "label": "초과이익 나머지 반분 — 금융사", "to": "junior", "cap": null, "amount": 55770739 }
  ],
  "unrecovered": 0,
  "senior": { "label": "관객 선순위", "units": 160000, "principal": 1600000000, "payout": 1895770739, "profit": 295770739,
              "return": { "bp": 1849, "pct": 18.5 }, "perUnitPayout": 11848, "dust": 90739,
              "channel": { "code": "chain", "label": "토큰 보유분 × 1주당 지급(vKRW · devnet)" } },
  "junior": { "label": "금융사 후순위", "holder": "금융사 A (가상)", "principal": 832000000, "payout": 1095770739, "profit": 263770739,
              "return": { "bp": 3170, "pct": 31.7 }, "channel": { "code": "ledger", "label": "계좌부 · 신탁 지급(모의)" } },
  "operator": { "label": "운영사 성과보수", "holder": "기획사 A (가상)", "amount": 74564772, "channel": { "code": "ledger", "label": "신탁 지급(모의)" } },
  "city": { "label": "부산시 환원", "holder": "부산 축제기금 (가상)", "royalty": 102000000, "fund": 111541477, "total": 213541477,
            "note": "로열티 1.02억 + 초과이익 기금 1.12억 → 2028 Baseline 재원", "channel": { "code": "ledger", "label": "신탁 지급(모의)" } },
  "nextRound": { "code": "BRF-28", "label": "BRF-28 우선 청약권", "eligibility": "보유자", "displayOnly": true, "note": "표시만 — 실제 청약 기능이 아닙니다." }
}
```

- `city.note` 는 서버가 만든 글(억 단위 둘째 자리, 다음 해 = 축제 연도 + 1). 화면은 그대로 쓴다.
- 손실이면 `steps` 의 뒤 칸 `amount` 가 0, `unrecovered` = 사업비 − 회수재원. 예: 30% → 관객 원금 1,121,522,727(−29.9%), 금융사 0(−100%).
- **분배(§5.7 `/distribute`)**: 체인 분배 = 관객 선순위만 — `perUnitPayout`(1주당 지급액, 원 단위 버림) × 체인 위 보유 수량. 남는 원은 `dust` 로 기록. **더함** `distribution.ledgerPayments`(체인 밖 지급 기록 — 정산에서 읽음, 모의):

```json
"ledgerPayments": [
  { "key": "junior", "label": "금융사 후순위", "holder": "금융사 A (가상)", "amount": 1095770739, "status": { "code": "recorded", "label": "계좌부 · 신탁 지급 기록(모의)" } },
  { "key": "operator", "label": "운영사 성과보수", "holder": "기획사 A (가상)", "amount": 74564772, "status": { "…": "" } },
  { "key": "city", "label": "부산 축제기금 환원", "holder": "부산 축제기금 (가상)", "amount": 213541477, "status": { "…": "" } }
]
```

  순서는 지금처럼 **발행인 잔량 부분 소각 → 분배 → 전량 소각**. 시험 API 에서 확인한 값(시드 A 50주 + B 20주가 체인 위): `distribution.perUnitPayout` 11,848 · `onChainUnits` 70 · `totalAmount` 829,360(A 592,400 · B 236,960) — 부분 소각 = 160,000 − 체인 위 배정분(이 시험 70주 → 159,930주, A 만이면 159,950주). `offChain`(가상 청약 몫 — 계좌부 · 신탁 지급)도 그대로.
- 공개 `settlement`(§5.1)에 더함: `waterfall` 중 `senior` · `junior`(`holder` · `return` · `channel`) · `city` · `businessProfit` · `recoveryPool` · `nextRound`. 운영사 금액도 싣는다(가상).

### 0.10 청약 · 배정(§5.3.5) — BRF-27

- 시드 청약 **투자자 A 65주**(`isSeed: true`) → 배정 요청 때 가상 청약이 합계를 160,000 × 1.3 = 208,000주로 맞춤 → 비율 76.9% → **A 50주 · 50만 원**(환급 15만 원). 새 투자자는 `floor(청약 × 10/13)`.
- 가상 청약자 수(표시용) 12,480명(실제 청약자와 합쳐 `book.total.subscribers`, 예: A · B 가 들어오면 12,482).
- 공개 `festival.recruit` = "모집률 가상 62%"(청약 · 배정 상태에서만), `festival.phase` = `recruiting` 모집 중.

### 0.11 내 계좌(§5.9) — 축제 종목

- `valuation`(`basis: "projected"`) = 지금 업그레이드권 판매율(원장)을 시뮬에 넣은 행(§0.8 끝)의 **관객 선순위** 1주당 지급 × 주수(원 단위 버림). 예: 판매 85% → 1주 11,848 · A 50주 592,400(+18.5%), 첫 배치 29.75% → 1주 6,951 · 347,550(−30.5%, 관객 원금 손실 구간). 정산 뒤 `basis: "settled"`(정산 원장 값).
- `risk` 에 더함: `juniorAmount`(금융사 후순위 원 — "먼저 손실 흡수") · `tranche: "관객 선순위"`. `risk.lossStart` = 관객 원금 손실 시작.
- **더함 `holdings[].festival`**(축제 종목만, 아니면 `null`):

```json
"festival": {
  "tranche": { "key": "senior", "label": "관객 선순위" },
  "cityReturn": { "royalty": 102000000, "fund": 111541477, "total": 213541477, "basis": "settled", "note": "로열티 1.02억 + 초과이익 기금 1.12억 → 2028 Baseline 재원" },
  "nextRound": { "code": "BRF-28", "label": "BRF-28 우선 청약권", "eligibility": "보유자", "displayOnly": true, "note": "표시만 — 실제 청약 기능이 아닙니다." }
}
```

  `cityReturn.basis`: 정산 전 `projected`(지금 판매율로 계산 — 예: 29.75% → 로열티 3,570만 원 + 기금 0원, `note` "로열티 3,570만 원 + 초과이익 기금 0원 → 2028 Baseline 재원"), 정산 뒤 `settled`(정산 원장 값). 판매 원장이 없으면 `cityReturn: null`. `nextRound` 는 정산 · 종료 뒤(`settled` · `closed`)에만, 그 전 `null`.

### 0.12 증권신고서 가상 발행인 정보 · 재무제표(§6.5 · §5.1.1, D-38)

`filing.annex` 를 더한다 — 콘솔 `GET`/`POST /events/{id}/filing*` · 공개 `GET /public/events/{code}/filing` · 인쇄 화면이 같은 값을 쓴다. **모든 숫자는 서버가 그 판의 근거 입력(구조 설계 확정 기록)과 고정 가상 데이터에서 계산**한다(LLM 없음). 회사 이름은 모두 가상(`금융사 A (가상)` 꼴), 식별번호는 `000-00-00000(가상)` 꼴. 예전 종목은 `annex: null`.

```json
"annex": {
  "virtual": true,
  "notice": "가상 발행인 · 가상 재무 정보 — 실존 회사가 아닙니다 · 금액은 STAR Score 모델 계산값",
  "asOf": "2027-06-03",
  "tables": [
    { "key": "issuerOverview", "no": "부록 1", "title": "발행인(SPC) 개요", "kind": "keyValue",
      "items": [ { "label": "상호", "value": "삼락글로벌스테이지 유한회사 (가상)" }, { "label": "법인등록번호", "value": "000000-0000000(가상)" }, "…" ],
      "notes": [] },
    { "key": "balanceSheet", "no": "부록 3", "title": "재무상태표", "kind": "table", "unit": "원",
      "columns": [ { "key": "item", "label": "과목", "type": "text" }, { "key": "atIncorporation", "label": "설립 시점(2027-05-03)", "type": "won" }, { "key": "afterSubscription", "label": "청약 완료 뒤(예상, 2027-06-03)", "type": "won" } ],
      "rows": [ { "key": "cash", "cells": { "item": "현금 및 신탁예치금", "atIncorporation": 10000000, "afterSubscription": 2432000000 }, "emphasis": false }, "…" ],
      "notes": ["…"] }
  ]
}
```

| 칸 | 뜻 |
|---|---|
| `tables[].kind` | `keyValue`(`items: [{label, value}]`) · `table`(`columns` · `rows`) |
| `columns[].type` | `text`(문자열) · `won`(원 정수, 음수 가능) · `rate`(Rate) · `count`(정수) · `date`. 칸 값이 `null` 이면 빈 칸("—") |
| `rows[].emphasis` | 합계 · 소계 줄(굵게) |
| `rows[].type` | (선택, 없으면 칸이 빠짐) 그 줄의 **숫자 칸 꼴이 열 꼴과 다를 때** 줄 꼴이 앞선다 — `count`(정수, 예: 업그레이드권 판매 매수(장)) · `rate`(Rate, 예: 관객 · 금융사 수익률). 첫 열(`item` 같은 `text` 열)에는 걸지 않는다. 지금은 `incomeProjection` 의 `upgradeSold`(count) · `seniorReturn` · `juniorReturn`(rate)만 — 그 밖 줄은 열 꼴(`won`) 그대로 |
| `unit` | 표 머리 단위 표시(`원`) — 화면이 억 단위로 줄여 적어도 된다(design.md 표 안 금액) |

표 `key`(순서 고정):

| `key` | 제목 | 무엇 |
|---|---|---|
| `issuerOverview` | 발행인(SPC) 개요 | 상호("삼락글로벌스테이지 유한회사 (가상)" · BIFF-27 "해운대야외상영 유한회사 (가상)") · 법인등록번호 · 사업자등록번호 · 설립일 · 소재지 · 대표이사 · 자본금 · 사업 목적 · 존속 기간(2027.12 청산) · 결산일 · 출자자 — 전부 "(가상)" |
| `capitalStructure` | 출자 · 조달 구조 | 관객 선순위 16억(투자계약증권 · 1만 원 × 16만 주 · 목표 15% · 손실 흡수 2순위) · 금융사 A (가상) 후순위 8.32억(출자 · 목표 25% · 손실 먼저 흡수) · 합계 = 사업비 |
| `balanceSheet` | 재무상태표 | 설립 시점 · 청약 완료 뒤(예상) — 현금 및 신탁예치금 · 자산 총계 · 관객 선순위 출자금(투자계약증권) · 금융사 후순위 출자금(자본금 포함) · 부채와 출자 총계 |
| `incomeProjection` | 추정 손익계산서 | 열 `key`: `item` · `s100` "판매율 100%" · `base` "85%(기본)" · `breakEven` "65.1%(손익분기)" · `lossStart` "42.8%(관객 손실 시작)" · `s30` "판매율 30%". 줄: 업그레이드권 매수 · 총판매 · 부가세 · 예매처 수수료 · 부산시 로열티 · 확장 존 F&B · MD · 회수재원 · Upside 사업비 · 사업 손익 · 관객 지급 · 관객 수익률 · 금융사 지급 · 금융사 수익률 · 운영사 성과보수 · 부산 축제기금 · 부산시 환원 합계 · 미회수 손실 |
| `budgetPlan` | 사업비 집행 계획 | 덱 09장 8줄(§0.7 `costs`) · 비중 · 인출 마일스톤 · 합계 24.32억 |
| `drawdownPlan` | 마일스톤별 사업비 인출 | M1 발행 · 청약 완료(D-120) · M2 헤드라이너 출연 계약 · 공연 취소보험(D-45) · M3 판매 시작(D-30) · M4 행사(D-7 ~ D-DAY) — 인출액 · 누적 · 확인 주체(신탁 · 금융사 Maker/Checker) |
| `fundFlow` | 자금 흐름(독립 신탁) | 청약금 → 신탁 → 마일스톤 인출 → 매출금 신탁 집계 · 일 1회 공시 → D+45 워터폴 정산 → 토큰 소각 · 청산(단계 표) |
| `operatorOverview` | 운영사(위탁 기획사) 개요 | 기획사 A (가상) — 역할 · 계약 형태(정액 용역 + 성과보수 잔여 10% · 상한 1억) · 이해상충 배제(SPC 주체 아님) |
| `operatorFinancials` | 운영사 최근 3년 요약 재무(가상) | 2024 · 2025 · 2026 — 매출 · 영업이익 · 당기순이익 · 자산 · 부채 · 자본(고정 가상 값, 감사 받지 않음) |
| `trustOverview` | 신탁 개요 | 신탁사 A (가상) — 신탁 종류 · 보관 대상 · 인출 방식 · 보수 |
| `audit` | 외부감사 | "해당 없음 — 설립 첫 회계연도 · 가상 SPC" · 정산보고서 신탁 확인 |

- 신고서 v1(발행사 원안) → 누락 점검 → v2(STAR 초안) → 정정 diff 흐름은 그대로, 숫자 · 문장만 BRF-27: 원안은 업그레이드권 판매율 가정 95% · 손실 시작 문구 없음 · 이해상충 3원칙 기재 없음 → STAR 초안은 85%(근거: 전년 유료 관객 실적) · "업그레이드권 판매율 42.8% 미만이면 관객 원금 손실이 시작됩니다(손익분기 65.1%, 금융사 후순위 8.32억 원 소진 뒤)" · 이해상충만 누락.
- `annex` 는 그 판의 근거 채점 기록 입력 판이 지금 종목 입력 판과 같으면 지금 입력으로 읽을 때 계산한다(시드 SPC · 운영사 · 신탁 고정 값은 `Event.festival` 과 같은 출처). BIFF-27 은 아직 채점 전이라 신고서가 없다.
- 투자위험(`investmentRisk`) 문단: 첫 문단(업그레이드권 판매 부진 · 헤드라이너 불참 · 공연 취소, 보험 · 출연 계약 상태) 뒤에 **`festival.riskCases` 중 `kind: "fact"` 를 "지난 사례: …" 둘째 문단**으로 붙인다(2026 1일차 해외 헤드라이너 불참 → 2일차 헤드라이너 이틀 연속, 2020 감염병 취소 — 아티스트 이름 없음). 기상 취소 실제 사례는 없어 넣지 않는다.
- 첫 문단(핵심투자위험 `keyRisk`)은 서버 고정 문장: "이 증권은 원금이 보장되지 않는 사업형 투자계약증권(관객 선순위)입니다. 업그레이드권 판매율 42.8% 미만이면 관객 원금 손실이 시작됩니다(손익분기 65.1%, 금융사 후순위 8.32억 원 소진 뒤)."
- 목차 `key` 8개 그대로. 축제 종목은 `conflictSubordination` 제목이 "이해상충 3원칙 · 금융사 후순위 출자", `investmentRisk` 는 "투자위험 — 업그레이드권 판매 부진 · 헤드라이너 불참 · 공연 취소".

### 0.13 홍보 문구 3분류 예시(§5.5) — BRF-27

PRM-031 "삼락 강변 사흘, 글로벌 스테이지 라인업 공개"(라인업 숏폼) → **행사 홍보** · PRM-032 "부락페 투자하면 연 18.5% 수익 확정"(배너 문구) → **반려** · PRM-033 "관객이 투자자가 되는 록페스티벌 — 1만 원부터 청약"(청약 안내) → **투자 광고 · 준법 심사**. `requiredNotice`(투자 광고) = "원금 비보장 · 업그레이드권 판매율 42.8% 미만이면 관객 원금 손실(손익분기 65.1%) · 증권신고서(투자설명서)를 확인하세요 · 가상 데이터" — 숫자는 승인 대상 채점 기록.

### 0.14 데모 리셋(§7) — BRF-27 · 프리셋별 상태(D-41)

**제출 순간의 데모 상태는 `default`**(D-41 — "등록 전부터": 콘솔에서 BRF-27 을 등록하는 단계, 예전 WAVE-27 자리). 다른 프리셋은 시연 · 녹화용으로 남긴다. 시험 API 에서 넷 다 리셋해 아래 상태를 확인했다.

| `preset` | BRF-27(콘솔 상태 · 기록) | BRF-27 투자자 앱(공개) | BIFF-27 | 쓰임 |
|---|---|---|---|---|
| `default` | **등록**(`registered`) — 채점 · 신고서 · 홍보 심사 기록 없음(시드 홍보 문구 PRM-031~033 은 있음) | `phase` **준비 중** · `investmentInfo.disclosed: false` · `metrics.disclosed: false` — 투자 숫자 없이 소개 · 이미지 · 일정 · Baseline/Upside 글(D-24) | 등록 · **오픈 예정** | **제출 상태** — 콘솔 등록 → 채점부터 |
| `scored` | **채점**(`scored`) — 기본 프리셋 채점 기록 하나(83 조건부추진 · 발행 적합) | 준비 중(숫자 없음) | 등록 · 오픈 예정 | 녹화: 프리셋 전환(기본 발행 적합 / 보수 발행하지 않음) → 구조 설계부터 |
| `approved` | **승인**(`approved`) — 채점(판 1) → 구조 설계(기본, 판 2) 기록 + **시드 신고서 3판**(v1 발행사 원안 → v2 STAR 초안(이해상충 누락 1) → **v3 누락 0 = 승인된 판**) + **시드 광고 심사**(PRM-031 행사 홍보 · 032 반려 · 033 투자 광고). 승인 기록 `source: "seed"`(Maker/Checker `null`, `filingVersion: 3`) | **청약 예정** · 숫자 공시(`metrics` 10행) · 공개 신고서 v3 | 등록 · 오픈 예정 | 승인 뒤 화면 · 발행부터 |
| `subscription` | **청약 · 배정**(`subscription`) — `approved` 와 같은 기록(신고서 3판 · 광고 심사 포함) + 청약 열기 + **시드 청약 투자자 A 65주**. 배정 요청 전 | **모집 중** · `recruit.badge` "모집중 D-12" · "모집률 가상 62%" | 등록 · 오픈 예정 | 덱 10장 첫 화면 · A 65주 → 50주 배정 → 발행 → 매출 → 정산 |

시드 고정 ID: **BRF-27 = `e0000000-0000-4000-8000-000000000027`**(WAVE-27 의 ID 를 이어 씀) · **BIFF-27 = `e0000000-0000-4000-8000-000000000b27`**. 응답 `events: ["BRF-27", "BIFF-27"]`.

- **시드 신고서 · 광고 심사는 AI 를 부르지 않는다** — 규칙 문단(대체 응답과 같은 고정 본문, `sections[].origin: "rules"` · 원안은 `"issuer"`)과 규칙 분류. `agent: { "source": "fallback", "fallbackReason": "seed", "model": "rules" }`(원안 판은 전처럼 `issuer_original`). 판 번호 · 근거 채점 기록(`scoreRunId` = 구조 설계 기록) · 부록 · 정정 diff(`?from=1&to=2`)는 콘솔에서 처음부터 돌린 흐름과 같은 꼴이다. 시각 순서: 채점 기록 → 신고서 판 → 광고 심사 → 승인(시작 상태 기록).
- 프리셋 사이 이음새(2026-12-07 시험 API 에서 확인): `approved` 에서 발행(`POST /issue`)은 바로 된다(§1.7 승인 → 발행 허용 — 이때는 청약 없이 발행인이 16만 주 전부를 가짐) · 청약 열기도 된다. `subscription` 에서는 배정 요청 → 승인 → 발행 → 배정분 전송.
- 체인 쪽은 되돌리지 않는다 — 리셋 뒤 다시 발행하면 게이트웨이가 **새 mint**(공급 160,000)를 만든다(지금 `chain-api.md` 의 발행 계약 그대로). 리셋이 체인 기록(`chain_ops`)은 남긴다(§7).
- 운영 DB(public 스키마)는 새 판으로 처음 띄우면 예전 WAVE-27 행이 남는다(같은 ID — 시드는 없는 것만 넣음). **새 판으로 바꾼 뒤 운영자가 `default` 리셋을 한 번** 불러야 BRF-27 · BIFF-27 만 남는다.

### 0.15 신탁 · SPC(D-49) — 역할 이름 · 신탁 계좌(모의) · 사업비 인출 · 정산 Maker/Checker

상태: **구현됨**(시험 스택 18401 · v7trial, 2026-12-07 밤) — 계약은 같은 날 저녁 먼저 씀. 정본: `pmo/d49-trust-spc.md` · 덱 v7 07~08장 · 신고서 부록 `drawdownPlan` · `fundFlow` · `trustOverview`(§0.12). **숫자는 모두 지금 모델 · 부록에서 계산**(새로 지은 숫자 없음). 신탁 · 계좌부는 모의, 체인은 devnet, 주체는 모두 가상.

#### 0.15.1 역할 이름(바뀜 — 글만) · 누가 무엇을

계정 이름(`username`)은 그대로다. 바뀌는 것은 표시 글뿐(`user.roleLabel` · `user.displayName` — 로그인 · `/auth/me` · `/auth/demo-accounts`, 승인 기록 `maker` · `checker` 의 `roleLabel`, 아래 신탁 화면의 `by`).

| `role` | `username` | `roleLabel`(전 → 지금) | `displayName`(전 → 지금) | Maker | Checker | 체인 |
|---|---|---|---|---|---|---|
| `issuer` | `issuer` | 발행사 → **발행인(SPC)** | 데모 발행사(기획사) → **발행인(SPC) · 삼락글로벌스테이지(가상)** | 등록 · 구조 · 신고서 · 광고 심사로 보내기 · **사업비 인출 요청** · **정산 요청** | — | — |
| `broker` | `broker` | 증권사 → **증권사 A (가상)** | 데모 증권사 → **증권사 A (가상)** | 청약 열기 · 배정 요청 | 광고 · 신고서 승인 | — |
| `trustee` | `trustee` | 신탁 → **신탁사 A (가상)** | 데모 신탁 → **신탁사 A (가상)** | — | **배정 승인**(데모 흐름) · **사업비 인출 승인** · **정산 확정** | — |
| `operator` | `operator` | 운영자 → **플랫폼 운영자(BUSTAR)** | 데모 운영자 → **플랫폼 운영자(BUSTAR)** | KYC · 데모 리셋 | 배정 승인도 허용(그대로) | 발행 · 배정분 전송 · 분배 · 소각 |

- **기획사 A (가상)는 계정이 없는 위탁 운영사**(SPC 주체 아님 — 이해상충 1원칙). 사업비 인출금을 받는 곳 · 운영사 성과보수를 받는 곳으로만 나온다. 금융사 A (가상) · 부산 축제기금 (가상)도 계정 없음.
- 신고서 판 `kindLabel` "발행사 원안" → **"발행인(SPC) 원안"**(`kind: "issuer_original"` 그대로). 청약 `custody.label` "데모 신탁(모의 연동)" → **"신탁사 A (가상)"**(모의 표시는 `custody.mock: true`). 프런트의 예전 이름 → 새 이름 바꿈표는 이제 필요 없다(서버가 새 이름만 준다 — 이름 바꿈 뒤 기동하면 데모 계정 `displayName` 도 시드가 덮어쓴다).
- 수탁형 지갑(투자자 키 보관, §5.3.2)은 그대로 — 신탁과 다른 것이다.

#### 0.15.2 `GET /api/v1/events/{id}/trust` — 신탁 계좌(모의) — 콘솔 역할(투자자 403) — 새 주소

축제(v7) 종목만(아니면 409 `STATE_CONFLICT`, `details.reason: "not_festival"`). 상태 무관(승인 전이면 빈 원장). **원장은 서버가 기록(청약 · 배정 · 인출 · 판매 원장 · 정산 · 분배)에서 만든다** — 지금 값은 기록에서 계산하고, 줄마다 `balance`(그 줄 뒤 잔액)가 있다.

```json
{
  "event": { "…": "§4.8 event" },
  "account": { "trustee": "신탁사 A (가상)", "name": "BRF-27 관리신탁 계좌(모의)", "kind": "관리형 금전신탁(모의)", "mock": true,
               "note": "청약금 · 출자금 · 매출금을 발행인(SPC)과 분리해 보관합니다. 실제 신탁 계좌가 아닙니다(모의)." },
  "balance": 2432000000,
  "summary": { "deposits": 2080000000, "refunds": 480000000, "juniorIn": 832000000, "drawn": 0, "collections": 0, "payouts": 0, "balance": 2432000000,
               "totalIn": 2912000000, "totalOut": 480000000 },
  "stage": { "code": "funded", "label": "청약 · 출자 확정 — 사업비 인출 대기" },
  "entries": [
    { "seq": 1, "at": "2026-12-07T09:00:00Z", "kind": { "code": "subscription_deposit", "label": "청약금 입금" }, "direction": "in",
      "amount": 650000, "balance": 650000, "counterparty": "투자자 청약 65주", "memo": "", "milestone": null, "link": null },
    { "seq": 2, "…": "virtual_deposit 2,079,350,000(가상 청약 몫 207,935주 — 다른 채널 · 모의)" },
    { "seq": 3, "…": "subscription_refund −150,000(투자자 청약 65주 → 배정 50주)" },
    { "seq": 4, "…": "subscription_refund −479,850,000(가상 청약 몫 환급)" },
    { "seq": 5, "kind": { "code": "junior_capital", "label": "금융사 후순위 출자금 입금" }, "direction": "in", "amount": 832000000,
      "balance": 2432000000, "counterparty": "금융사 A (가상)", "memo": "배정 확정 = M1 · 모의", "milestone": "m1", "link": { "type": "allocation" } }
  ],
  "drawdowns": [ "Drawdown × 4(아래)" ],
  "settlementRequest": null,
  "settlementPreview": null,
  "checks": [
    { "key": "fundedEqualsCapex", "label": "관객 선순위 청약 확정액 + 금융사 후순위 출자 = 사업비", "ok": true, "expected": 2432000000, "actual": 2432000000 },
    { "key": "drawdownsEqualCapex", "label": "사업비 인출 합계 = 사업비", "ok": null, "expected": 2432000000, "actual": 0 },
    { "key": "collectionsEqualSales", "label": "매출금 집계 = 판매 원장(회수재원 + 로열티)", "ok": null, "expected": 0, "actual": 0 },
    { "key": "payoutsEqualWaterfall", "label": "정산 지급 = 정산 워터폴(로열티 · 관객 · 금융사 · 운영사 · 부산 기금)", "ok": null, "expected": 0, "actual": 0 },
    { "key": "closingBalance", "label": "청산 뒤 잔액 = 끝전(dust)", "ok": null, "expected": 0, "actual": 0 }
  ],
  "disclosure": { "…": "§1.6" }
}
```

원장 줄 `kind`(시각 순 — 같은 시각이면 아래 순서):

| `code` | `label` | 방향 | 언제 · 금액 |
|---|---|---|---|
| `subscription_deposit` | 청약금 입금 | in | 청약마다(`POST /me/subscriptions` · 시드 청약) — 주수 × 1주 가격 |
| `virtual_deposit` | 가상 청약 청약금 입금 | in | 배정 요청 때 — 가상 청약 몫(다른 채널 · 모의, §5.3.5) × 1주 가격 |
| `subscription_refund` | 초과 청약 환급 | out | 배정 승인 때 — 청약마다 (청약 − 배정) × 1주 가격, 가상 몫은 한 줄 |
| `junior_capital` | 금융사 후순위 출자금 입금 | in | 배정 승인 때(= M1) — 8.32억(모의) |
| `drawdown` | 사업비 인출 M1 ~ M4 | out | 인출 승인 때 — 부록 `drawdownPlan` 금액. `counterparty` "기획사 A (가상) · 공급사(모의)", `milestone` |
| `sales_collection` | 매출금 집계 | in | 가상 판매 배치마다 — 그 배치로 늘어난 **회수재원 + 로열티**(= 업그레이드권 순매출 − 예매처 수수료 + 확장 존 수익). `link: { "type": "sales_batch", "batchNo": 1 }` |
| `royalty_payment` | 부산시 브랜드 로열티 지급 | out | 정산 확정 때 — 1.02억 |
| `junior_payout` | 금융사 후순위 지급 | out | 정산 확정 때 — 원금 + 수익(10.96억) |
| `operator_bonus` | 운영사 성과보수 지급 | out | 정산 확정 때 — 기획사 A (가상) |
| `city_fund` | 부산 축제기금 지급(초과이익) | out | 정산 확정 때 — 1.12억 |
| `senior_distribution` | 관객 선순위 분배 | out | 분배 때(플랫폼 운영자) — 1주 지급액 × 160,000주(체인 vKRW + 계좌부). `link: { "type": "chain", "operation": "distribution", "signature", "explorerUrl" }` |

BRF-27 기본 흐름의 잔액: 배정 승인 뒤 **24.32억(= 사업비)** → M1 ~ M4 인출 뒤 **0** → 판매 85% 뒤 **32.80억**(3,279,647,727 = 회수재원 3,177,647,727 + 로열티 102,000,000) → 정산 확정 뒤 **18.96억**(관객 몫 1,895,770,739 — 분배 대기) → 분배 뒤 **90,739원(끝전 · dust)**. 잔액은 어느 줄에서도 음수가 아니다.

`summary`: 일곱 칸(`deposits` · `refunds` · `juniorIn` · `drawn` · `collections` · `payouts` · `balance`)에 **더함(12-07 밤)** `totalIn`(들어온 줄 합 = deposits + juniorIn + collections) · `totalOut`(나간 줄 합 = refunds + drawn + payouts) — 늘 `balance = totalIn − totalOut`. `settlementPreview`: §0.15.4.

`stage.code`: `empty`(기록 없음) · `subscribing`(청약금 보관 중) · `funded`(청약 · 출자 확정 — 인출 대기) · `drawing`(인출 중) · `drawn`(인출 끝) · `collecting`(매출금 집계 중) · `settled`(정산 확정 — 관객 분배 대기) · `closed`(분배 끝 — 끝전만). `checks[].ok`: `true` · `false` · `null`(아직 그 단계 전).

#### 0.15.3 사업비 인출(마일스톤) — `Drawdown`

```json
{ "milestone": "m2", "no": 2, "label": "M2 헤드라이너 출연 계약 · 공연 취소보험", "dday": "D-45", "date": "2027-08-17",
  "amount": 817000000, "cumulative": 897000000, "items": "섭외 계약금 50% · 공연 취소보험 · 해외 마케팅 50%",
  "payee": "기획사 A (가상) · 공급사(모의)",
  "evidence": [ { "key": "headlinerContract", "label": "헤드라이너 2팀 출연 계약서" }, { "key": "insurancePolicy", "label": "공연 취소보험 증권" },
                { "key": "disclosureFiled", "label": "D-45 수시공시" } ],
  "status": { "code": "requested", "label": "신탁 승인 대기" },
  "request": { "at": "…", "by": { "role": "issuer", "roleLabel": "발행인(SPC)" }, "evidence": ["headlinerContract", "insurancePolicy", "disclosureFiled"] },
  "approval": null,
  "coSign": { "label": "금융사 A 확인(모의)", "holder": "금융사 A (가상)", "confirmed": false } }
```

- 금액 = 부록 `drawdownPlan`(BRF-27: **M1 80,000,000 · M2 817,000,000 · M3 275,000,000 · M4 1,260,000,000 = 2,432,000,000**). `drawdowns` 는 늘 4개(M1 → M4).
- `status.code`: `locked` · `ready`(요청 가능 — "인출 요청 가능") · `requested`(신탁 승인 대기) · `approved`(인출 완료). `locked` 의 `label` 은 까닭(12-07 밤 바뀜): 발행 전 "대기(발행 전)" · 발행 뒤 앞 단계 미승인 "대기(M{n−1} 승인 대기)" · 정산 뒤 "인출 기간 끝(정산 뒤)". `coSign.confirmed` 는 `approved` 일 때 `true`(표시만 — 금융사 계정 없음).
- 근거(`evidence`) 키: M1 `allocationConfirmed` 청약 · 배정 확정(신탁) · `juniorDeposited` 금융사 A 후순위 출자금 입금(모의) · `issuanceContract` 발행 · 신탁 · 공시 용역 계약서 / M2 위 예시 / M3 `salesOpen` 업그레이드권 판매 시작 · 예매처 연동(모의) · `stageContract` 글로벌 스테이지 제작 계약서 / M4 `artistArrival` 출연 확인(항공 · 숙박) · `siteInspection` 현장 점검(무대 · 존 운영).

`POST /api/v1/events/{id}/drawdowns` — **발행인(SPC) = Maker** — 본문 `{ "milestone": "m1", "evidence": ["allocationConfirmed", "juniorDeposited", "issuanceContract"] }`
- 상태 `issued` · `operating` 만(발행 뒤). 아니면 409 `STATE_CONFLICT`.
- `evidence` 는 그 마일스톤의 키를 **모두** 담아야 한다(빠지면 422 `VALIDATION_FAILED`, `fields[].field: "evidence"`). 모르는 키도 422.
- 앞 마일스톤이 승인되지 않았거나 이 마일스톤을 이미 요청 · 승인했으면 409 **`MILESTONE_ORDER`**(`details: { "milestone", "next" }`).
- 금액이 지금 신탁 잔액보다 크면 409 **`TRUST_BALANCE_INSUFFICIENT`**(`details: { "amount", "balance" }`).
- 201 `{ "event", "drawdown": Drawdown, "trust": { "balance", "summary", "stage" }, "disclosure" }`.

`POST /api/v1/events/{id}/drawdowns/{milestone}/approve` — **신탁 = Checker** — 본문 없음
- 요청이 없으면 409 **`DRAWDOWN_NOT_REQUESTED`**. 요청한 사람과 같으면 409 `MAKER_CHECKER`. 잔액보다 크면 409 `TRUST_BALANCE_INSUFFICIENT`. 이미 승인 → 409 `MILESTONE_ORDER`.
- 200 `{ "event", "drawdown", "trust": { "balance", "summary", "stage" }, "disclosure" }` — 원장에 `drawdown` 줄이 생긴다.

#### 0.15.4 정산 Maker/Checker(바뀜)

| 단계 | 주소 | 누가 |
|---|---|---|
| ① 정산 요청 | `POST /api/v1/events/{id}/settlement/request` — **새 주소** | **발행인(SPC) = Maker** |
| ② 정산 확정 | `POST /api/v1/events/{id}/settle` — **주소 그대로, 뜻이 바뀜** | **신탁 = Checker**(플랫폼 운영자는 더 이상 못 함 → 403) |
| ③ 분배 · 소각 | `POST /distribute` · `POST /close` — 그대로 | 플랫폼 운영자 |

- **① 요청**: 상태 `operating`, 가상 판매 배치를 모두 돌렸어야 함(아니면 409 `STATE_CONFLICT` — 지금 정산과 같은 글), **신탁이 출자된(배정 확정) 축제 종목은 사업비 인출 M1 ~ M4 가 모두 승인**돼 있어야 함(아니면 409 **`DRAWDOWNS_INCOMPLETE`**, `details: { "approved": 2, "total": 4 }`). 청약 없이 승인에서 바로 발행한 종목(이전 흐름)은 신탁 원장이 비어(인출하면 409 `TRUST_BALANCE_INSUFFICIENT`) 인출 단계 없이 요청한다 — 근거에 `drawdownsDone` · `trustReconciled` 가 없다. 이미 요청함 → 409 `STATE_CONFLICT`(`details.reason: "already_requested"`). 본문 없음. 근거는 서버가 확인한 것을 싣는다(`salesClosed` 판매 마감 · 배치 4/4 · `drawdownsDone` 인출 M1 ~ M4 완료 · `trustReconciled` 매출금 집계 = 판매 원장). 201 `{ "event", "settlementRequest": SettlementRequest, "preview": Settlement(§5.7 — 확정 전 계산, 저장 안 함), "disclosure" }`. 상태는 바뀌지 않는다(`operating`).
- **② 확정**: 요청이 없으면 409 **`SETTLEMENT_NOT_REQUESTED`**, 요청한 사람과 같으면 409 `MAKER_CHECKER`. 응답 꼴은 지금과 같고(§5.7) `settlement` 에 `request`(SettlementRequest) · `confirmedBy`(`{ role, roleLabel }`) 를 더한다. 원장에 로열티 · 금융사 · 운영사 · 부산 기금 지급 줄이 생긴다.
- **확정 전 미리보기 조회(더함, 12-07 밤)**: 요청 뒤 · 확정 전에는 `GET /events/{id}/trust` 의 **`settlementPreview`** 에 요청 응답의 `preview` 와 같은 꼴(§5.7 Settlement — `waterfall` · `investor` 포함, 저장 안 함, `request` = 지금 SettlementRequest)이 실린다. 신탁이 배분을 보고 `POST /settle` 로 확정한다. 요청 전 · 확정 뒤에는 `null`(확정 뒤에는 `GET /events/{id}/settlement`).
- `SettlementRequest` = `{ "requestedAt", "requestedBy": { "role", "roleLabel" }, "evidence": [ { "key", "label", "ok": true } ], "confirmed": false, "confirmedAt": null, "confirmedBy": null }`. `GET /events/{id}/trust` 의 `settlementRequest` · `GET /events/{id}/settlement` 의 `settlement.request` 에 같은 꼴.
- 분배(`/distribute`) 응답의 `ledgerPayments[].status` 는 정산 확정 때 지급한 것 — `{ "code": "paid", "label": "신탁 지급(모의)" }`(전 `recorded`).

#### 0.15.5 `allowedActions` 에 더함 — 상태를 바꾸지 않는 Maker/Checker 단계

`event.allowedActions`(§4.8 · 모든 응답의 `event`)에 전이(§1.7)와 함께 **그 상태에서 할 수 있는 단계**를 싣는다. 역할은 따로 거른다(아래 역할 칸). 기록에 따른 조건(앞 마일스톤 승인 · 요청 있음)은 `GET /trust` 의 `drawdowns[].status` · `settlementRequest` 로 본다.

| 값 | 상태 | 역할 | 주소 | 화면(프런트) |
|---|---|---|---|---|
| `allocation_request` | 청약 · 배정 | 증권사 · 플랫폼 운영자 | `POST /allocation/request` | 청약 · 배정 |
| `allocation_approve` | 청약 · 배정 | **신탁**(데모 흐름) · 플랫폼 운영자 | `POST /allocation/approve` | 청약 · 배정 |
| `drawdown_request` | 발행 · 운영(축제 종목만) | 발행인(SPC) | `POST /drawdowns` | `/trust/drawdown` |
| `drawdown_approve` | 발행 · 운영(축제 종목만) | 신탁 | `POST /drawdowns/{milestone}/approve` | `/trust/drawdown` |
| `settlement_request` | 운영 | 발행인(SPC) | `POST /settlement/request` | `/trust/settlement` |
| `settle`(그대로 — **정산 확정**) | 운영 | **신탁** | `POST /settle` | `/trust/settlement` |

예: 청약 · 배정 `["issue", "allocation_request", "allocation_approve"]` · 발행 `["start_ops", "drawdown_request", "drawdown_approve"]` · 운영 `["settle", "drawdown_request", "drawdown_approve", "settlement_request"]`.

#### 0.15.6 배정 · 청약에 더하는 것

- 배정 승인(`POST /allocation/approve`): 역할은 그대로(신탁 · 플랫폼 운영자), **데모 흐름은 신탁**. 축제 종목은 승인 때 원장에 환급 줄 · 금융사 후순위 출자금 입금 줄(M1)이 생긴다.
- **바뀜(§5.3.5)**: 가상 청약 몫이 있는 종목(시드)은 **버림 끝수를 가상 청약 몫이 받는다** — `unallocatedUnits` 0, 관객 선순위 16억이 늘 다 모인다(신탁 잔액 = 사업비). 가상 청약이 없는 종목은 전과 같다(끝수 미배정).

#### 0.15.7 리셋 프리셋(§0.14 에 더함)

| `preset` | 신탁 원장 |
|---|---|
| `default` · `scored` | 빈 원장(`stage: empty`) |
| `approved` | 빈 원장(청약 전) — 인출은 발행 뒤라 `locked` |
| `subscription` | 투자자 A 청약금 650,000 한 줄(`subscribing`) |

발행 뒤 상태(인출 · 판매 장면)의 프리셋은 두지 않는다 — 발행은 devnet mint 가 있어야 해서 DB 시드로 만들 수 없다. 다시 찍기는 `subscription` → 배정 요청 · 승인(2번) → 발행 → 전송 → 인출 M1 ~ M4(8번)로 간다.

#### 0.15.8 오류 코드 더함(§1.5)

| HTTP | `code` | 언제 |
|---|---|---|
| 409 | `MILESTONE_ORDER` | 앞 마일스톤 승인 전 · 이미 요청 · 승인한 마일스톤 |
| 409 | `TRUST_BALANCE_INSUFFICIENT` | 인출액 > 신탁 잔액 |
| 409 | `DRAWDOWN_NOT_REQUESTED` | 요청 없는 인출 승인 |
| 409 | `DRAWDOWNS_INCOMPLETE` | 인출 M1 ~ M4 전 정산 요청 |
| 409 | `SETTLEMENT_NOT_REQUESTED` | 정산 요청 전 정산 확정 |
| 409 | `MAKER_CHECKER` | (그대로) 인출 · 정산도 요청한 사람 ≠ 승인한 사람(역할이 달라 데모 계정으로는 안 나오는 방어 — 시험은 DB 에 직접 넣어 확인) |

### 0.16 규제 표시(§1.6)

`disclosure.lines` 에 넷째 줄 더함: "행사 이름은 예시이며 주최 측과 협의된 상품이 아닙니다." 알림(§5.8) 문구의 꼴은 그대로(종목명만 BRF-27). 이미지 출처는 `festival.media.credit` · `past.credit`(§0.4) — AI 이미지는 "예시 이미지 · AI 생성", 2016 실제 사진은 CC BY-SA 출처를 사진 바로 아래에. 가상 주체 이름은 모두 "(가상)"(금융사 A · 기획사 A · 신탁사 A · 예매처 A · 삼락글로벌스테이지 유한회사), 식별번호는 `000-00-00000(가상)` 꼴.

### 0.17 오류 코드 더함(§1.5)

| HTTP | `code` | 언제 | `details` |
|---|---|---|---|
| 409 | `ISSUE_GATE_FAILED` | 발행 게이트(손익분기 ≤ 80%) 통과 못 함 — 구조 설계 · 발행 못 함 | `gate`(§0.6) · `preset` |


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
| `investor` | 투자자 | `investor-a` · `investor-b`(KYC 완료) · `investor-x`(비인가) + **Google 로그인 투자자**(§5.3.1) | 공개 종목(§5.1) · 승인 뒤 종목의 시뮬(§4.12) · 내 지갑 · KYC · 청약 · 보내기 · 공유 링크(§5.3). **콘솔 주소(§4 · §6 · §5.4)는 403**(K23, D-25) |

- 데모 계정 비밀번호(모두 같음, **공개 값**): `bustar-demo-2026`. 운영자가 `BUSTAR_DEMO_PASSWORD` 로 바꿀 수 있다 — 바꾸면 이 줄이 틀린다.
- `kycStatus`: `verified`(KYC 완료) · `pending`(확인 대기 — 2026-12-06 더함) · `rejected`(반려됨 — 승인 전 거절, 다시 신청 가능 — 2026-12-06 더함) · `revoked`(철회됨 — 승인 뒤 철회, 다시 신청 가능 — 2026-12-06 더함) · `none`(비인가 · 미신청) · `n/a`(투자자 아님). 화면 이름은 응답의 `label` 을 그대로 쓴다('심사'는 신고서 · 광고 심사 말이라 KYC 에 쓰지 않는다). `walletLabel` 은 `docs/chain-api.md` §1.1 의 지갑 이름(`issuer` · `investor-a` …) — Google 투자자는 `""`(지갑은 §5.3.2 공개키).
- (2026-12-06 더함) `user` 꼴에 `authProvider`(`password` · `google`) · `email`(데모 계정은 `""`). 운영자 · 발행사 · 증권사 · 신탁은 데모 계정뿐이다(Google 로그인은 늘 투자자).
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
| 403 | `KYC_REQUIRED` | KYC 완료가 아닌 투자자의 청약 · 보내기(§5.3.4 · §5.3.6) | — |
| 409 | `KYC_LOCKED` | 데모 비인가 계정 `investor-x` 의 KYC 신청(§5.3.3) | — |
| 409 | `WALLET_PENDING` | 지갑이 아직 없음(생성 대기) — 청약 · 보내기 못 함(§5.3.2) | `retryPath` |
| 409 | `SUBSCRIPTION_CLOSED` | 배정 요청 뒤 청약(§5.3.5) | — |
| 409 | `ALLOCATION_NOT_CONFIRMED` | 청약 · 배정 상태에서 배정 확정 전 발행(§5.3.5) | — |
| 404 | `USER_NOT_FOUND` | 없는 계정(콘솔 KYC, §5.3.3) | — |
| 401 | `GOOGLE_TOKEN_INVALID` | Google ID 토큰 검증 실패(§5.3.1) | — |
| 403 | `GOOGLE_EMAIL_UNVERIFIED` | Google 이 이메일을 확인하지 않은 계정(§5.3.1) | — |
| 503 | `GOOGLE_NOT_CONFIGURED` | 서버에 Google 클라이언트 ID 가 없음(§5.3.1) | — |
| 503 | `GOOGLE_UNAVAILABLE` | Google 공개키(JWKS)를 받지 못함 — 잠시 뒤 다시(§5.3.1) | — |
| 429 | `SIGNUP_LIMIT_REACHED` | 오늘(KST) 새 계정 상한(§5.3.1) | `limit` · `resetAt` |
| 429 | `WALLET_LIMIT_REACHED` | 오늘(KST) 지갑 생성 상한(§5.3.2) | `limit` · `resetAt` |
| 429 | `TRANSFER_LIMIT_REACHED` | 오늘(KST) 내 지갑 보내기 상한(§5.3.6) | `scope`(`user` · `global`) · `limit` · `resetAt` |
| 429 | `STREAM_LIMIT` | (2026-12-06) 실시간 스트림 동시 연결 상한 — 공개 데모 계정 50 · Google 계정 5 · 전체 500(§5.8). 머리 `Retry-After: 60` | `scope`(`user` · `global`) · `limit` |
| 503 | `UNAVAILABLE` | (2026-12-06) 서버 재시작 중이라 스트림을 열지 못함(§5.8) — 잠시 뒤 다시 | — |
| 404 | `FILING_NOT_FOUND` | 아직 신고서 초안 없음(§6.5) | — |
| 502 | `CHAIN_FAILED` | 체인 게이트웨이가 요청을 거절(4xx). **체인 거부(Hook 등)는 오류가 아니라 200 + `chain.ok: false`**(§5.4) | `layer` · `code` · `message` · `gatewayStatus` · `requestKey` |
| 503 | `CHAIN_FAILED` | 게이트웨이 5xx(RPC 장애 · 착지 확인 실패) — 같은 요청을 다시 보내면 같은 키로 이어 한다 | 위와 같음 |
| 503 | `CHAIN_UNAVAILABLE` | 게이트웨이에 닿지 못함 · 토큰 미설정 | — |
| 504 | `CHAIN_TIMEOUT` | (2026-12-06) **한 요청 안의 체인 대기 총합(재시도 포함)이 예산(약 100초 — Cloudflare 엣지 125초 아래)을 넘음**. 체인 쓰기 주소 모두(발행 · KYC · 전송 · 분배 · 소각 · `/allocation/deliver` · `/me/transfers` · 지갑 만들기). 멱등 키가 같아 다시 눌러도 두 번 실행되지 않는다 — 화면은 "응답을 받지 못했습니다 · 상태를 다시 읽기" | `requestKey`(쓰기일 때) |
| 413 | `PAYLOAD_TOO_LARGE` | 본문 1MB 초과 | — |
| 422 | `VALIDATION_FAILED` | 입력값 검사 실패 | `fields: [{ field, message }]` — `field` 는 칸 이름(등록 때는 `input.projectCost` 꼴) |
| 429 | `RATE_LIMITED` | 너무 많은 요청 — 클라이언트 IP(§1.8)당 분당: 로그인 20 · Google 로그인 10 · 공개 읽기 300 · 가상 예매 20 · STAR Agent 주소 30. 머리 `Retry-After`(초) | — |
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

**(2026-12-06 바뀜) 순서: 승인 → 청약 · 배정 → 발행 → 운영**(concept.md D-60 "배정 후 발행"). 이전 판의 7 · 8 이 바뀌었다 — 순서로 비교하는 화면(`STATUS_ORDER` · `statusRank`)은 고쳐야 한다. 승인에서 바로 발행하는 이전 흐름(청약을 건너뜀)도 남아 있다.

행사 1건 = 증권 1종목. 상태는 `{ "code": "scored", "label": "채점" }` 꼴로 준다. 응답의 `allowedActions` 는 **지금 상태에서** 할 수 있는 일이다(역할은 따로 거른다). 표에 없는 전이는 `409 STATE_CONFLICT`.

| 순서 | `status.code` | `label` |
|---|---|---|
| 1 | `registered` | 등록 |
| 2 | `scored` | 채점 |
| 3 | `structured` | 구조 설계 |
| 4 | `filing_draft` | 신고서 작성 |
| 5 | `ad_review` | 광고 심사 |
| 6 | `approved` | 승인 |
| 7 | `subscription` | 청약 · 배정 |
| 8 | `issued` | 발행 |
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
| `open_subscribe` | 승인 → 청약 · 배정 | 운영자 · 증권사 | `POST /events/{id}/subscription/open`(§5.3.5) — 그 안의 배정 요청(Maker) · 승인(Checker)은 상태를 바꾸지 않는다 |
| `issue` | 승인 · 청약 · 배정 → 발행(체인 mint) | 운영자 | `POST /events/{id}/issue`(§5.4). 청약 · 배정에서는 배정 확정 뒤에만(409 `ALLOCATION_NOT_CONFIRMED`). 승인에서 바로 = 청약 없이 발행(이전 흐름) |
| `start_ops` | 발행 → 운영 | 운영자 | **따로 부르지 않는다** — 첫 가상 판매 배치(`POST /events/{id}/sales/batch`, §5.6)가 같은 트랜잭션에서 기록 |
| `settle` | 운영 → 정산 | **신탁**(D-49 — 정산 확정 Checker, 발행인(SPC)의 정산 요청 뒤) | `POST /events/{id}/settle`(§5.7 · §0.15.4) |
| `distribute` | 정산 → 분배(체인) | 운영자 | `POST /events/{id}/distribute`(§5.7) |
| `close` | 분배 → 소각 · 종료(체인) | 운영자 | `POST /events/{id}/close`(§5.7) |
| `allocation_request` · `allocation_approve` · `drawdown_request` · `drawdown_approve` · `settlement_request` | 상태 그대로(단계) | §0.15.5 | §0.15.5 — `allowedActions` 에 함께 실린다(D-49) |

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
  "booking": { "…": "§5.3.7 — 가상 예매처, 늘 싣는다" },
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

#### 5.1.1 `GET /api/v1/public/events/{code}/filing` — 공개 증권신고서(로그인 없음) — 2026-12-06 더함

투자자 공시 화면 · 신고서 PDF 용. **승인 뒤에만**, **승인된 판 하나**(승인 시각 이전의 마지막 판 — 승인 뒤에는 새 판을 만들 수 없다). 허용 칸만 싣는다: 목차 문단 · 필수 점검 결과 · 기재 사항 줄 · 판 종류. `createdBy` · `scoreRunId` · `facts` · `agent`(모델 · 토큰) · 목차 `sources` · `origin` · `status` · 점검 `fix` 는 없다. 점수 · 등급도 없다(D-25). 횟수 제한은 §5.1 과 같다. `Cache-Control: no-cache`.

```json
{ "event": { "code": "WAVE-27", "name": "광안리 썸머 웨이브 페스티벌 2027", "status": { "code": "approved", "label": "승인" } },
  "filing": { "version": 4, "kind": "draft", "kindLabel": "STAR Agent 초안", "approvedAt": "2026-12-06T09:00:00Z",
    "sections": [ { "key": "summaryRisk", "no": 1, "title": "요약정보 · 핵심투자위험", "paragraphs": ["…"] } ],
    "checks": [ { "key": "conflictDisclosure", "label": "이해상충 · 발행인 후순위 투자 기재", "ok": true, "message": "…" } ],
    "statements": [ { "key": "…", "section": "…", "label": "…", "text": "…", "value": { "bp": 8500, "pct": 85 } } ] },
  "disclosure": { "…": "§1.6" } }
```

- `approvedAt` 은 §5.2.1 의 `approval.approvedAt` 과 같다. `statements[].value` 는 `Rate` 또는 `null`.
- 승인 전 → 403 `NOT_DISCLOSED`(§4.12 와 같은 오류). 없는 종목 → 404 `EVENT_NOT_FOUND`. 승인됐지만 신고서 판이 없음(데모 리셋 `approved` · `subscription` 프리셋처럼 시작 상태로 승인된 종목) → 404 `FILING_NOT_FOUND`.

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

#### 5.2.1 `GET /api/v1/events/{id}/approval` — 승인 기록(신고서 PDF 표지) — 콘솔 역할 — 2026-12-06 더함

**사람 이름 · 계정 id 없이 역할만.** 승인 전이면 `"approval": null`(200).

```json
{ "event": { "…": "§4.8 event" },
  "approval": { "filingVersion": 4, "approvedAt": "2026-12-06T09:00:00Z",
                "maker": { "role": "operator", "roleLabel": "운영자" }, "checker": { "role": "broker", "roleLabel": "증권사" },
                "source": "workflow" },
  "disclosure": { "…": "§1.6" } }
```

- `maker` = 승인 바로 전에 광고 심사로 보낸 쪽, `checker` = 승인한 쪽. `filingVersion` = 승인된 신고서 판(없으면 `null`).
- `source`: `workflow`(콘솔에서 보냄 · 승인) · `seed`(데모 리셋 프리셋으로 처음부터 승인 상태 — `maker` · `checker` 는 `null`, `approvedAt` 은 리셋 시각, 신고서 판이 없으면 `filingVersion: null`).
- 투자자 403.

### 5.3 투자자(M4) — 2026-12-06 구현판(초안을 대체)

투자자 웹뷰(`apps/web`)와 콘솔(`apps/admin`)의 청약 · 배정 · KYC 화면이 쓰는 것. **모든 데이터는 가상, KYC 는 데모(실제 신원 확인 아님), 신탁 · 계좌부는 모의, 체인은 devnet.**

**투자자 역할이 받는 주소**: `/auth/*` · `/public/*` · `GET /events/{id}/simulation`(승인 뒤 종목만) · `/me/*`. 나머지는 403(K23). 점수 · 등급 · 지표는 어디에도 없다(D-25). 승인 전 종목의 위험 숫자 · 수익률도 없다(D-24 — `holdings[].metrics` 는 §5.1 `metrics` 와 같은 규칙).

흐름(데모): Google 로그인(첫 로그인 = 가입 + devnet 수탁 지갑) → `POST /me/kyc`(신청) → 콘솔 KYC 승인 → 종목 청약 열기(콘솔) → `POST /me/subscriptions` → 배정 요청(증권사, Maker) → 배정 승인(운영자 · 신탁, Checker) → 발행(mint) → 배정분 전송(devnet) → `GET /me/wallet` 에 수량 → 판매 · 정산 → 분배 vKRW 가 내 지갑에 → 소각 → 0.

#### 5.3.1 로그인 · 가입

계정은 두 종류다.

| 종류 | 로그인 | 지갑 | 쓰임 |
|---|---|---|---|
| 데모 투자자 `investor-a` · `investor-b`(KYC 완료) · `investor-x`(비인가) | `POST /auth/login`(비밀번호 §1.4, D-26) | 게이트웨이 이름 지갑(`walletLabel`, chain-api.md §1.1) | 심사위원 · 녹화용("데모 투자자로 둘러보기") |
| Google 투자자 | `POST /auth/google` | **수탁형 개인 지갑**(첫 로그인 때 devnet 에 새로 만든다) | 새 투자자 가입 |

##### `GET /api/v1/public/config` — 로그인 없음

```json
{ "demo": true, "google": { "enabled": true, "clientId": "1234-abc.apps.googleusercontent.com" } }
```

- `google.enabled: false` 면 `clientId` 칸이 없다 — 화면은 Google 버튼을 숨기고 "데모 투자자로 둘러보기"만 보인다. 클라이언트 ID 는 공개 값이다.

##### `POST /api/v1/auth/google` — 로그인 없음, IP 당 분당 10회

프런트는 Google Identity Services 의 공식 "Google 로 로그인" 버튼으로 받은 **ID 토큰(credential)** 을 그대로 보낸다.

```json
{ "idToken": "eyJhbGciOiJSUzI1NiIs…" }
```

- 백엔드가 Google 공개키(JWKS, 캐시)로 서명을 검증하고 `aud` = 클라이언트 ID, `iss` = `accounts.google.com` · `https://accounts.google.com`, `exp`, `email_verified: true` 를 본다. Google `sub` 로 투자자 계정을 찾거나 만든다(이메일 · 이름만 저장, Google 토큰은 저장하지 않음).
- **첫 로그인 = 가입**: 역할 `investor`, `kycStatus: "none"`, 그리고 게이트웨이로 devnet 수탁 지갑을 만든다. 지갑 생성이 실패하거나 하루 상한이면 **계정은 만들고** 지갑은 `pending`(대기) — `POST /me/wallet` 으로 다시 시도한다(로그인할 때마다 대기면 한 번 더 시도).
- 200(`Cache-Control: no-store`) — §3 로그인 응답 + `created` · `wallet`:

```json
{
  "accessToken": "<JWT>", "tokenType": "Bearer", "expiresAt": "…",
  "user": { "id": "…", "username": "g-3f9a1c2b7d10", "displayName": "홍길동", "role": "investor", "roleLabel": "투자자",
            "kycStatus": "none", "walletLabel": "", "authProvider": "google", "email": "gildong@gmail.com" },
  "created": true,
  "wallet": { "…": "§5.3.2 wallet 꼴" }
}
```

| HTTP | `code` | 언제 |
|---|---|---|
| 503 | `GOOGLE_NOT_CONFIGURED` | 서버에 `GOOGLE_CLIENT_ID` 가 없음(`/public/config` 의 `google.enabled: false`) |
| 401 | `GOOGLE_TOKEN_INVALID` | 서명 · `aud` · `iss` · 만료가 맞지 않음(어느 것인지 알리지 않음) |
| 403 | `GOOGLE_EMAIL_UNVERIFIED` | Google 이 이메일을 확인하지 않은 계정 |
| 503 | `GOOGLE_UNAVAILABLE` | Google 공개키를 받지 못함(잠시 뒤 다시) |
| 429 | `SIGNUP_LIMIT_REACHED` | 오늘(KST) 새 계정 상한(기본 200) — 이미 가입한 계정의 로그인은 막지 않는다. `details: { limit, resetAt }` |
| 429 | `RATE_LIMITED` | IP 당 분당 10회 |

- `user` 꼴(§3)에 **더한 칸**(모든 로그인 · `/auth/me` · `/auth/demo-accounts` 에): `authProvider`(`password` · `google`) · `email`(데모 계정은 `""`). `kycStatus` 에 **`pending`(확인 대기)** · **`rejected`(반려됨)** · **`revoked`(철회됨)** 이 더해진다(`verified` · `pending` · `rejected` · `revoked` · `none` · `n/a`).
- Google 계정의 `walletLabel` 은 `""` 이다(지갑은 §5.3.2 의 공개키로 가리킨다).

#### 5.3.2 내 지갑

##### `GET /api/v1/me/wallet` — 투자자

```json
{
  "user": { "id": "…", "username": "g-3f9a1c2b7d10", "displayName": "홍길동", "email": "gildong@gmail.com", "authProvider": "google",
            "kycStatus": { "code": "verified", "label": "KYC 완료" } },
  "kyc": { "status": { "code": "verified", "label": "KYC 완료" }, "appliedAt": "…", "decidedAt": "…",
           "notice": "데모 KYC — 실제 신원 확인이 아닙니다(가상)" },
  "wallet": {
    "status": { "code": "ready", "label": "사용 가능" },
    "custody": "custodial", "custodyNote": "수탁형 지갑 — 서명 키는 암호화해 보관하고 화면 · 응답에 나오지 않습니다(devnet 시연)",
    "label": "", "publicKey": "9xQe…", "cluster": "devnet",
    "explorerUrl": "https://explorer.solana.com/address/9xQe…?cluster=devnet", "createdAt": "…", "retryPath": null
  },
  "balances": {
    "source": "chain", "asOf": "…", "stale": false, "error": null,
    "vkrw": { "amount": 456800, "source": "chain", "symbol": "vKRW", "virtual": true, "note": "가상 원화(vKRW) — 실제 원화 아님 · devnet" }
  },
  "holdings": [
    {
      "event": { "id": "e0000000-…-000000000027", "code": "WAVE-27", "name": "…", "status": { "code": "operating", "label": "운영" } },
      "units": 40, "amount": 400000, "source": "chain", "chainUnits": 40, "ledgerUnits": 40,
      "mint": "…", "mintExplorerUrl": "https://explorer.solana.com/address/…?cluster=devnet", "whitelisted": true, "frozen": false,
      "subscriptionId": "…",
      "lastTransfer": { "signature": "…", "explorerUrl": "https://explorer.solana.com/tx/…?cluster=devnet", "source": "live", "at": "…" },
      "metrics": { "…": "§5.1 metrics(승인 뒤 — 손익분기 65.3% 선)" }
    }
  ],
  "distributions": [
    { "event": { "…": "" }, "units": 40, "perUnitPayout": 11420, "amount": 456800, "signature": "…", "explorerUrl": "…", "source": "live", "at": "…",
      "payoutToken": { "symbol": "vKRW", "virtual": true, "note": "가상 원화(vKRW) — 실제 원화 아님 · devnet" } }
  ],
  "disclosure": { "…": "§1.6" }
}
```

| 칸 | 뜻 |
|---|---|
| `wallet.status.code` | `ready`(사용 가능) · `pending`(생성 대기 — `publicKey` · `explorerUrl` 은 `null`, `retryPath: "/api/v1/me/wallet"`) |
| `wallet.custody` | `custodial`(Google 투자자의 수탁형 지갑) · `demo`(데모 투자자 — 게이트웨이 이름 지갑, `label` 에 이름) |
| `balances.source` | `chain`(게이트웨이로 devnet 에서 방금 읽음) · `ledger`(체인 읽기 실패 — 백엔드 원장 값, `error` 에 `{ code, message }`) |
| `balances.stale` | `true` 면 공용 RPC 가 막혀 게이트웨이가 2분 안의 마지막 값을 준 것("잠시 전 값" 표시). `asOf` 는 읽은 시각(원장이면 `null`) |
| `balances.vkrw` | 이 지갑의 vKRW **잔고 전체** — vKRW 는 소각되지 않아 **지난 시연 회차의 분배가 쌓인다**(체인이면 devnet 값, 원장이면 지금 종목 분배 합). "이번 분배"는 `distributions[]` 를 쓴다 |
| `holdings[]` | 지금 종목 중 청약했거나 받은 기록이 있는 것. `units` = 화면에 쓸 값(`source` 가 `chain` 이면 체인 잔고, 아니면 원장). `chainUnits` 는 못 읽으면 `null`. 원장 = 받은 전송 − 보낸 전송(소각 · 종료 뒤 0) |
| `holdings[].whitelisted` · `holdings[].frozen` | 그 종목 토큰 계정의 화이트리스트 · 동결 여부(게이트웨이 잔고 읽기 값). `balances.source` 가 `ledger` 이거나 토큰 계정이 없으면 `null`. `frozen: true` = KYC 전(기본 동결) 또는 철회 + 동결 |
| `holdings[].lastTransfer` | 그 근거 서명(`source: live · replay`). 없으면 `null` |
| `distributions[]` | 이 지갑이 받은 분배(vKRW) — **지금 종목마다 이번 분배 한 줄**: `event` · `units`(분배 때 보유) · `perUnitPayout` · `amount`(= 이 지갑이 이번에 받은 vKRW) · `signature` · `explorerUrl` · `source` · `at`. 리셋하면 비고, 체인 잔고(`balances.vkrw`)는 남는다 |

- 지갑 대기 · 체인 실패여도 200 이다(화면은 `status` · `source` 배지만 바꾼다). 데모 리셋 뒤에는 지난 종목이 사라져 `holdings` · `distributions` 가 비고, vKRW 체인 잔고는 devnet 에 남은 값 그대로다(되돌리지 않음).

##### `POST /api/v1/me/wallet` — 투자자(Google 계정): 지갑 만들기 · 다시 시도. 본문 없음

- 이미 있으면 그대로 200 + `{ "wallet": … }`(새로 만들지 않는다). 새로 만들면 201.
- 데모 투자자(이름 지갑) → 409 `STATE_CONFLICT`. 하루 생성 상한(백엔드 기본 30 = 게이트웨이 `WALLET_DAILY_LIMIT` 과 같은 값, KST 0시 기준. 어느 쪽 상한이든) → 429 `WALLET_LIMIT_REACHED`(`details: { limit, resetAt }`). 게이트웨이 장애 → 503 `CHAIN_UNAVAILABLE` · `CHAIN_FAILED`(계정은 그대로, 다시 시도 가능).

#### 5.3.3 KYC(데모)

##### `POST /api/v1/me/kyc` — 투자자: KYC 신청. 본문 없음

- `none` · `rejected` · `revoked` → `pending`(확인 대기). 이미 `pending` · `verified` 면 바꾸지 않고 200. 데모 비인가 계정 `investor-x` 는 409 `KYC_LOCKED`(Transfer Hook 거부 시연용으로 고정).
- 200: `{ "kyc": { "status": { "code": "pending", "label": "확인 대기" }, "appliedAt": "…", "decidedAt": null, "notice": "데모 KYC — 실제 신원 확인이 아닙니다(가상)" } }`

##### `GET /api/v1/admin/kyc?status=pending&page=1&pageSize=20` — 운영자 · 증권사

`status`: `pending`(기본) · `verified` · `rejected` · `revoked` · `none` · `all`. 최근 신청 순.

```json
{
  "items": [
    { "user": { "id": "…", "displayName": "홍**", "username": "g-3f9a1c2b7d10", "email": "gi***@gmail.com", "authProvider": "google", "isDemo": false },
      "kycStatus": { "code": "pending", "label": "확인 대기" }, "appliedAt": "…", "decidedAt": null,
      "wallet": { "status": { "code": "ready", "label": "사용 가능" }, "publicKey": "9xQe…", "explorerUrl": "…" } }
  ],
  "page": 1, "pageSize": 20, "total": 1
}
```

- 콘솔은 데모 비밀번호가 공개(D-26)라 **Google 계정의 이름 · 이메일은 가려서** 준다(`홍**` · `gi***@gmail.com`). 데모 계정은 그대로.
- (2026-12-06 더함) 줄마다 `locked`(bool) · `lockedReason`(문자열 또는 `null`). `investor-x` 는 `locked: true`, `lockedReason: "비인가 시연 계정"` — 승인 · 철회하면 422 이니 화면은 단추를 숨긴다.

##### `POST /api/v1/admin/kyc/{userId}/approve` — 운영자 · 증권사. 본문(선택) `{ "limitWon": 5000000 }`

- `pending` · `rejected` · `revoked` · `none` → `verified`(기록을 덧붙인다). `investor-x` 는 승인 · 철회 모두 422(비인가 고정).
- **체인**: 지금 mint 가 있는 종목(발행 · 운영 · 정산 · 분배)마다 그 지갑을 화이트리스트 + 동결 해제(게이트웨이 `kyc/approve`). 청약 중(발행 전) 종목은 **발행 뒤 배정분 전송 때** 화이트리스트에 넣는다(§5.3.5). 지갑이 대기면 체인 작업은 건너뛴다.
- 200: `{ "user": { …목록의 user }, "kycStatus": …, "chain": [ { "event": { "id", "code" }, "chain": §5.4 chain 꼴 } ], "note": "…" }` — `chain` 은 비어 있을 수 있다.

##### `POST /api/v1/admin/kyc/{userId}/revoke` — 운영자 · 증권사. 본문(선택) `{ "freeze": false, "reason": "서류 사진이 흐립니다." }`

- **지금 상태로 가른다(2026-12-06)**: `verified` → `revoked`(철회됨 — 아래 체인 작업). 승인 전(`pending` · `none`) → **`rejected`(반려됨)** — 허가 목록에 들어간 적이 없어 체인 작업 없음(`chain: []`). 이미 `rejected` · `revoked` 면 그대로 200. 둘 다 투자자가 다시 신청할 수 있다.
- 철회(`revoked`)일 때만: 지금 mint 가 있는 종목마다 화이트리스트 제거(+ `freeze: true` 면 동결). 응답 꼴은 approve 와 같다.
- 없는 계정 → 404 `USER_NOT_FOUND`. 투자자가 아닌 계정 → 422.
- (2026-12-06 더함) `reason`(선택, 80자까지, 줄바꿈 등 제어 문자는 공백으로): 반려 · 철회의 사유 — 투자자 알림 `kyc.rejected` 본문 · `data.reason` 에 실린다(§5.8). approve 에 `reason` → 422.
- (2026-12-06) 승인 · 반려 · 철회로 상태가 **바뀌면** 투자자에게 알림(§5.8 `kyc.*`), 콘솔 스트림에 `ops`(`kyc/approved` · `rejected` · `revoked`). 투자자 신청(`POST /me/kyc`)은 콘솔에 `kyc/applied`.

#### 5.3.4 청약(투자자)

##### `POST /api/v1/me/subscriptions` — 투자자(KYC 완료만)

```json
{ "eventCode": "WAVE-27", "units": 52 }
```

- KYC 완료가 아니면 403 `KYC_REQUIRED`. 지갑이 대기면 409 `WALLET_PENDING`(`details.retryPath`). 종목이 청약 · 배정(`subscription`) 상태가 아니면 409 `STATE_CONFLICT`. 배정 요청(§5.3.5) 뒤면 409 `SUBSCRIPTION_CLOSED`. 종목당 한 건 — 다시 내면 409 `DUPLICATE`. `units` 1 ~ 모집 주수(422).
- 청약금 = `units` × 1주 가격, 신탁 보관(**모의**). 공유 링크로 들어왔어도 청약에는 보상이 없다.
- 201 + `{ "subscription": Subscription, "disclosure": … }`.

##### `GET /api/v1/me/subscriptions?page=&pageSize=` — 투자자: 내 청약 · 배정 결과(최근 것부터)

```json
{ "items": [ { "…": "Subscription" } ], "page": 1, "pageSize": 20, "total": 1 }
```

`Subscription` 꼴:

```json
{
  "id": "…",
  "event": { "id": "…", "code": "WAVE-27", "name": "…", "status": { "code": "issued", "label": "발행" } },
  "units": 52, "amount": 520000,
  "status": { "code": "allocated", "label": "배정 완료" },
  "custody": { "label": "데모 신탁(모의 연동)", "deposited": 520000, "refund": 120000, "refundStatus": { "code": "refunded", "label": "환급 완료(모의)" }, "mock": true },
  "allocation": { "units": 40, "amount": 400000, "refund": 120000, "ratio": { "bp": 7692, "pct": 76.9 }, "method": "pro_rata", "confirmedAt": "…" },
  "token": { "mint": "…", "units": 40, "signature": "…", "explorerUrl": "…", "source": "live", "at": "…" },
  "isSeed": false,
  "createdAt": "…"
}
```

- `status.code`: `applied`(청약 접수 — 배정 확정 전) · `allocated`(배정 완료) · `refunded`(배정 0주 — 전액 환급). `allocation` 은 배정 **확정(Checker 승인)** 전에는 `null`, `token` 은 배정분 전송 전에는 `null`.
- `custody.refundStatus`: 배정 확정 전 `{ "code": "none", "label": "" }`, 뒤 `refund > 0` 이면 `refunded`(모의 — 실제 송금 없음).
- 안분: 청약 합계가 모집 주수를 넘으면 `배정 = floor(청약 × 모집 주수 ÷ 청약 합계)`(1주 단위 버림), `ratio` = 모집 주수 ÷ 청약 합계. 넘지 않으면 청약대로.

#### 5.3.5 청약 · 배정(콘솔, Maker/Checker R4.9)

**시드 종목 WAVE-27 의 모의 청약**: 덱 04②("초과청약 1.3배 안분")를 재현하려고, 청약을 열면 ① **투자자 A 52주**(시드 청약 — 데모 반드시 경로, `isSeed: true`)가 들어가고 ② 배정 요청 때 **가상 청약(다른 채널 · 모의)** 이 청약 합계를 모집 주수 × 1.3 = 52,000주로 맞춘다(실제 청약 합계가 그보다 크면 가상 청약 0). 그래서 배정 비율은 늘 76.9%, **A 는 52주 → 40주 · 40만 원**(환급 12만 원), 새 투자자는 `floor(청약 × 10/13)`. 가상 청약 몫의 배정분은 체인 밖(계좌부 · 신탁 모의)이라 발행인 지갑에 남고 분배 전 부분 소각된다(§5.7 그대로). 시드가 아닌 종목은 가상 청약이 없다.

##### `POST /api/v1/events/{id}/subscription/open` — 운영자 · 증권사. 본문 없음

승인(`approved`) → 청약 · 배정(`subscription`), 전이 `open_subscribe`. 시드 종목이면 시드 청약(A 52주)을 함께 넣는다. 200 + 아래 `GET` 꼴.

##### `GET /api/v1/events/{id}/subscriptions?page=&pageSize=` — 콘솔 역할: 청약 장부

```json
{
  "event": { "…": "§4.8 event" },
  "book": {
    "status": { "code": "open", "label": "청약 접수 중" },
    "offering": { "unitPrice": 10000, "units": 40000, "amount": 400000000 },
    "applied": { "subscribers": 2, "units": 65, "amount": 650000 },
    "virtual": { "subscribers": 3420, "units": 51935, "amount": 519350000, "note": "가상 청약(다른 채널 · 모의) — 경쟁률 1.3:1 재현" },
    "total": { "subscribers": 3422, "units": 52000, "amount": 520000000 },
    "demand": { "bp": 13000, "pct": 130 },
    "custody": { "label": "데모 신탁(모의 연동)", "deposited": 520000000, "refund": 120000000, "mock": true },
    "request": null,
    "approval": null,
    "delivery": { "lines": 2, "delivered": 0, "failed": 0, "pending": 2 }
  },
  "items": [ { "…": "Subscription + investor" } ],
  "page": 1, "pageSize": 20, "total": 2,
  "disclosure": { "…": "§1.6" }
}
```

| 칸 | 뜻 |
|---|---|
| `book.status.code` | `not_open`(청약 전 — 승인 이전 · 청약 없이 발행한 종목) · `open`(청약 접수 중) · `requested`(배정 요청 — Checker 승인 대기, 새 청약 막힘) · `confirmed`(배정 확정) |
| `applied` | 실제 청약(시드 A 포함). `virtual` 은 시드 종목만(아니면 `null`) — 배정 요청 전에는 지금 값으로 미리 계산한 것 |
| `demand` | 청약 합계 ÷ 모집 주수(경쟁률) |
| `custody.refund` | 배정 뒤 환급 예정(확정 전에는 지금 값으로 미리 계산) |
| `request` | `{ "id", "version", "requestedBy": { "id", "displayName", "role" }, "requestedAt", "ratio": Rate, "method": "pro_rata", "allocatedUnits"(실제 청약 줄), "virtualAllocatedUnits"(가상 청약 몫 — 체인 밖, D-49: 버림 끝수까지 받음), "unallocatedUnits"(가상 청약이 있으면 0 — §0.15.6) }` 또는 `null` |
| `approval` | `{ "approvedBy": { … }, "approvedAt", "requestId" }` 또는 `null` |
| `delivery` | 배정분 전송 진행(실제 투자자 줄만 — 가상 청약은 체인 밖) |
| `items[]` | `Subscription`(§5.3.4) + `investor: { id, displayName, username, email, authProvider, isDemo, kycStatus, wallet: { status, publicKey } }` — Google 계정의 이름 · 이메일은 가림. 순서: 청약 시각 오름차순 |

##### `POST /api/v1/events/{id}/allocation/request` — 증권사 · 운영자(Maker). 본문 없음

청약을 마감하고 안분 배정을 계산해 **요청 기록**을 남긴다. 상태는 청약 · 배정 그대로. 확정 전이면 다시 불러 새 판(`version` +1)으로 바꿀 수 있다. 확정 뒤 → 409 `STATE_CONFLICT`. 청약이 하나도 없으면 422. 200 + `GET` 꼴.

##### `POST /api/v1/events/{id}/allocation/approve` — 운영자 · 신탁(Checker). 본문 없음

마지막 요청을 확정한다. **요청한 사람과 같으면 409 `MAKER_CHECKER`**(데모: 증권사가 요청 → 운영자 또는 신탁이 승인). 요청이 없으면 409 `STATE_CONFLICT`. 확정되면 각 청약의 `allocation` · 환급(모의)이 생기고 발행(§5.4 `issue`)을 할 수 있다. 200 + `GET` 꼴.

##### 발행 — 기존 `POST /api/v1/events/{id}/issue`(§5.4)

- 청약 · 배정 상태에서는 **배정 확정 뒤에만**(아니면 409 `ALLOCATION_NOT_CONFIRMED`). 승인 상태에서 바로 발행하는 이전 흐름(청약 없이 — S7 수동 전송)도 그대로 된다.

##### `POST /api/v1/events/{id}/allocation/deliver` — 운영자: 배정분 전송(devnet). 본문(선택) `{ "replayScene": "" }`

발행 뒤(발행 · 운영). 배정 확정된 **실제 투자자 줄마다** 순서대로: ① 그 종목 mint 에 KYC 승인(화이트리스트 + 동결 해제) ② 발행인 → 투자자 지갑 배정 수량 전송. 이미 전송한 줄은 건너뛴다(같은 요청을 다시 보내면 남은 줄만 — 끊겨도 이어 한다). KYC 완료가 아니거나 지갑이 대기인 줄은 `skipped`.

```json
{
  "event": { "…": "" },
  "lines": [
    { "subscriptionId": "…", "investor": { "id": "…", "displayName": "데모 투자자 A", "isDemo": true }, "units": 40,
      "result": { "code": "delivered", "label": "전송 완료" }, "kyc": { "…": "§5.4 chain 꼴 또는 null(이미 승인)" }, "transfer": { "…": "§5.4 chain 꼴" } }
  ],
  "summary": { "lines": 2, "delivered": 2, "failed": 0, "skipped": 0, "pending": 0 },
  "disclosure": { "…": "" }
}
```

- `result.code`: `delivered`(전송 완료) · `already`(이미 전송됨) · `failed`(체인 거부 — `transfer.ok: false`, 다시 부르면 새 키로 다시) · `skipped`(KYC · 지갑 문제, `reason`) · `pending`(이번 요청의 체인 시간 예산(§1.5 `CHAIN_TIMEOUT`)이 모자라 시작하지 않은 줄 — **200 이고 `summary.pending > 0` 이면 다시 눌러 남은 줄을 보낸다**). 게이트웨이 장애는 그 자리에서 멈추고 503(§5.4 오류), 예산을 넘기면 504 `CHAIN_TIMEOUT` — 다시 부르면 이어 한다.
- 한 줄에 devnet 트랜잭션 두 개(3~8초) — 줄이 많으면 오래 걸린다(진행 표시). 청약 없이 발행한 종목은 409.

#### 5.3.6 내 지갑 보내기 — "투자자 쪽에서도 체인이 막는다"

##### `POST /api/v1/me/transfers` — 투자자(KYC 완료만), 하루 상한(계정 20 · 전체 300, KST)

```json
{ "eventCode": "WAVE-27", "to": "investor-x", "units": 5, "replayScene": "" }
```

- `replayScene`(선택, 데모 모드 · 라이브가 막혔을 때만): `wallet-transfer-authorized` · `wallet-transfer-unauthorized`(chain-api.md §3.8) — `source: "replay"` 배지.

- `to`: 받는 지갑 — 데모 지갑 이름(`investor-a` · `investor-b` · `investor-x`) 또는 devnet 공개키(base58). 자기 자신은 422. `units` 1 ~ 모집 주수.
- 백엔드는 막지 않고 보낸다 — **받는 지갑이 그 종목 화이트리스트 밖이면 Transfer Hook 이 거부**(`chain.ok: false`, `error.layer: "hook"`, `RECIPIENT_NOT_WHITELISTED`), 토큰 계정이 동결이면 Token-2022 가 거부(`layer: "token-2022"`). 거부도 200 + 서명.
- 종목에 mint 가 없으면 409 `STATE_CONFLICT`. KYC 완료가 아니면 403 `KYC_REQUIRED`, 지갑 대기면 409 `WALLET_PENDING`, 상한 → 429 `TRANSFER_LIMIT_REACHED`.
- 200 + `{ "event": { "id", "code", "name", "status" }, "chain": §5.4 chain 꼴, "disclosure": … }` — 수탁 지갑의 서명 키는 게이트웨이 안에서만 풀리고 응답 · 로그에 없다.

#### 5.3.7 예매 · 공유 링크(STAR Stage, T15)

- `PublicEvent.booking`(§5.1 — 늘 싣는다, 승인 여부 무관):

```json
"booking": { "mock": true, "provider": "BUSTAR 가상 예매처(모의)", "label": "예매하기", "ticketPrice": 45000, "maxQuantity": 4,
             "open": true, "notice": "가상 예매 · 모의 연동 — 실제 결제 · 발권 없음" }
```

  `open: false` 면(소각 · 종료 종목) 예매 단추를 잠근다. 예매는 아래 `POST /public/bookings` 로 한다(외부 주소 없음).

##### `POST /api/v1/me/share-links` — 투자자

```json
{ "eventCode": "WAVE-27" }
```

- 계정 · 종목마다 링크 하나 — 처음이면 201, 이미 있으면 200(같은 링크).

```json
{
  "shareLink": { "code": "s_7Hq2KxPa4m", "url": "https://bustar.carl-lee.dev/events/WAVE-27?s=s_7Hq2KxPa4m", "event": { "id": "…", "code": "WAVE-27", "name": "…" },
                 "stats": { "bookings": 3, "tickets": 5 }, "createdAt": "…" },
  "reward": { "scope": "ticket_or_visit_only", "note": "공유 보상은 예매 · 방문에만 연결되며 청약 전환에는 보상이 없습니다." }
}
```

##### `GET /api/v1/me/share-links` — 투자자: 내 링크와 집계(최근 것부터, 쪽 나눔 없음 — 종목 수만큼)

`{ "items": [ shareLink ], "reward": { … } }`

##### `POST /api/v1/public/bookings` — 로그인 없음, IP 당 분당 20회(가상 예매)

```json
{ "eventCode": "WAVE-27", "quantity": 2, "shareCode": "s_7Hq2KxPa4m" }
```

- `quantity` 1~4(422). `shareCode` 는 선택 — 모르는 코드 · 다른 종목의 코드면 그냥 공유 경유가 아닌 예매로 센다. 소각 · 종료 종목 → 409.
- 201: `{ "booking": { "id": "…", "eventCode": "WAVE-27", "quantity": 2, "amount": 90000, "viaShare": true, "createdAt": "…" }, "notice": "가상 예매 데이터 · 모의 연동 — 실제 결제 없음", "reward": { …위와 같음 } }`
- 공유 경유 예매 수는 **홍보 지표(R4.2 · R4.6)로만** 센다 — 매출 원장 · 판매율(§5.6)과 섞지 않고, 청약과도 잇지 않는다.

##### `GET /api/v1/events/{id}/promotion` — 콘솔 역할: 홍보 지표(R4.6)

```json
{ "event": { "…": "" },
  "promotion": { "shareLinks": 3, "bookings": { "total": 7, "tickets": 12, "viaShare": 4, "viaShareTickets": 7 },
                 "subscribers": 2, "virtual": true, "notice": "가상 예매 · 모의 연동 — 공유 보상은 예매 · 방문에만, 청약 전환 보상 없음" },
  "disclosure": { "…": "" } }
```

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
- (2026-12-06 더함) **발행 뒤 시연 준비를 자동으로**: live 발행이면 같은 요청에서 `investor-x` 의 토큰 계정을 열고 **동결만 푼다**(화이트리스트에는 넣지 않음 — 아래 `chain/token-accounts { wallet: "investor-x", thaw: true }` 와 같은 작업 · 같은 멱등 키, 약 0.0013 SOL). 그래서 "보내기 → investor-x" 가 첫 시도부터 Token-2022(동결)가 아니라 **Transfer Hook 6001** 에서 거부된다. 기록은 `token-account.open` · `wallet: "investor-x"` 로 남아 STAR Launch "시연 준비" 단계가 됨으로 보인다. 응답에 `prepare` 를 더한다:

```json
"prepare": { "wallet": "investor-x", "status": { "code": "done", "label": "준비됨" }, "note": "…", "chain": { "…": "§5.4 chain 꼴 또는 null" } }
```

  `status.code`: `done` · `already`(이미 열림 — 건너뜀) · `failed`(발행은 그대로 — 그 단계를 수동으로 다시) · `skipped`(요청 시간 예산 부족). 대체 기록(replay) 발행이면 `prepare: null`.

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
               "signature": "…", "explorerUrl": "…", "commitment": "confirmed", "slot": 0,
               "error": { "layer": "hook", "code": "RECIPIENT_NOT_WHITELISTED", "message": "…", "reason": "…", "customCode": 6001, "hookLog": "BUSTAR_HOOK_REJECT …" },
               "repeated": false, "requestKey": "…", "attempts": 1, "createdAt": "…" } ],
  "page": 1, "pageSize": 20, "total": 5, "disclosure": { "…": "" }
}
```

`mint` 는 발행 전 `null`. 데모 리셋 뒤에는 기록이 종목에서 떨어져 나가 빈 목록이 된다(devnet 에는 남음).

- **`items[].error`(2026-12-07 더함)**: 호출 응답(위 `chain.error`)과 같은 칸 — `layer` · `code` · `message` 에 더해 기록에 남긴 게이트웨이 응답에서 `reason` · **`customCode`**(프로그램 오류 번호 — Hook 화이트리스트 거부 6001, Token-2022 동결 17 …, chain-api.md §3.3) · `hookLog` · `preflight` 를 채운다(없으면 칸이 빠짐). 화면을 새로 열어도 6001 이 보인다. 게이트웨이에 닿지 못했거나 시간이 다 된 기록(`UNREACHABLE` · `TIMEOUT`)은 세 칸만.
- 502 `CHAIN_FAILED` 의 `details` 에도 `customCode` 를 더한다(있을 때만).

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

본문(선택): `{ "batches": 1 }` — 1~4, 남은 배치 수까지(기본 1). 상태 발행 · 운영에서만(2026-12-06 바뀜 — 청약 · 배정은 발행 전이라 409). **발행 상태에서 부르면 발행 → 운영 전이(`start_ops`)를 같은 트랜잭션에서 기록**한다. 배치가 다 끝났으면 409 `STATE_CONFLICT`. 200 + 아래 `GET` 꼴 + `"added": [ { "batchNo": 3, "label": "…", "entries": [ … ] } ]`.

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
- `replayScene: "distribution"`(데모 모드, 라이브가 막혔을 때만) → 미리 실행한 분배 기록(`source: "replay"`, `notice`) — 화면에 "사전 실행" 배지. 이때 `holders` 는 그 기록의 값이다(사용자 지갑 보유자는 `label: ""` — `wallet` 공개키로 가른다). 발행인 잔량 부분 소각이 라이브로 막히면 대체 기록 `burn-issuer-remainder` 를 함께 쓴다(2026-12-06). 보유자 읽기부터 막혔으면 라이브 쓰기 없이 부분 소각 · 분배 모두 대체 기록만 쓴다.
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

### 5.8 투자자 알림 · 실시간 스트림(SSE) — 2026-12-06 구현

투자자 앱은 알림을 **저장된 목록**(`GET /me/notifications`)과 **실시간 스트림**(`GET /me/stream`)으로 받는다. 콘솔은 저장 없는 실시간 줄(`GET /admin/stream`, `event: ops`)만 받는다. **알림은 업무 기록이 DB 에 커밋된 뒤에** 저장 · 발송한다(롤백된 일을 알리지 않음). 체인 결과가 있는 것은 그 체인 성공이 기록(`chain_ops`)된 뒤, 그리고 **`source: "live"` 일 때만**(대체 기록 — 사전 실행 — 은 이번에 지급 · 전송한 것이 아니라 알리지 않는다).

#### `Notification` 꼴

```json
{ "id": "123", "type": "allocation.delivered", "title": "토큰 도착 · 광안리 웨이브 페스티벌 2027", "body": "40주가 내 지갑에 들어왔습니다.",
  "eventCode": "WAVE-27", "link": "/wallet",
  "data": { "subscriptionId": "…", "units": 40, "mint": "…", "signature": "…", "explorerUrl": "https://explorer.solana.com/tx/…?cluster=devnet", "source": "live" },
  "createdAt": "2026-12-06T09:12:03.123Z", "readAt": null }
```

- `id` 는 **문자열**(속은 늘어나는 정수 — SSE `id:` 줄 · `Last-Event-ID` 와 같은 값). `eventCode` · `link` 는 없으면 `null`. `readAt` 은 읽기 전 `null`.
- `data` 는 화면이 쓸 숫자 · 서명 · 탐색기 링크뿐이다. **개인키 · 암호문 · 점수 · 다른 사람 이메일은 없다.** 보낸 사람은 가린 이름 · 줄인 공개키만.
- 문구(합니다체, 숫자는 천 단위 쉼표)는 백엔드 한 곳(`backend/internal/notify/notify.go` 의 `catalog`)에 있고 design.md 8.6 과 같다 — 화면은 `title` · `body` 를 그대로 쓴다. 문구를 고치려면 그 표를 고친다(디자이너 요청 → bustar-backend).

| `type` | `title` | `body` | `link` | 언제 · `data` |
|---|---|---|---|---|
| `kyc.verified` | KYC 승인 | 이제 청약하고 토큰을 받을 수 있습니다. | `/wallet` | 콘솔 승인(§5.3.3)으로 상태가 바뀌었을 때(이미 승인이면 없음). 지금 mint 가 있는 종목의 화이트리스트 체인 작업 뒤. `kycStatus` · `chain: [{ eventCode, operation, signature, explorerUrl, source }]`(체인에 성공한 것만, 트랜잭션 없이 끝났으면 `signature` · `explorerUrl` 은 `null`) |
| `kyc.rejected` | KYC 반려 | 사유: {사유}. 내 지갑에서 다시 신청할 수 있습니다. — 사유가 없으면 "신청이 반려되었습니다. 내 지갑에서 다시 신청할 수 있습니다." | `/wallet` | 승인 전 반려. 사유는 콘솔이 적은 `reason`(§5.3.3, 끝 마침표는 뺌). `kycStatus` · `reason`(적었을 때) |
| `kyc.revoked` | KYC 철회 | 허가 목록에서 빠져 다시 승인될 때까지 토큰을 보내거나 받을 수 없습니다. | `/wallet` | 승인 뒤 철회(체인 작업 뒤). `kycStatus` · `chain` · `reason`(적었을 때) |
| `subscription.allocated` | 배정 확정 · {종목명} | {n}주가 배정되었습니다. 토큰은 발행 뒤 내 지갑으로 들어옵니다. — 0주면 "배정된 수량이 없습니다. 청약금은 환급됩니다(모의)." | `/portfolio` | 배정 확정(Checker, §5.3.5) — 청약한 투자자마다(0주 포함). `subscriptionId` · `appliedUnits` · `units` · `amount` · `refund` · `ratio`(Rate) |
| `allocation.delivered` | 토큰 도착 · {종목명} | {n}주가 내 지갑에 들어왔습니다. | `/wallet` | 배정분 전송(§5.3.5 `/allocation/deliver`)의 그 줄이 체인 성공. `subscriptionId` · `units` · `mint` · `signature` · `explorerUrl` · `source` |
| `distribution.paid` | 분배금 도착 · {종목명} | 가상 원화 {금액} vKRW(1주당 {주당} vKRW)가 내 지갑에 들어왔습니다. | `/wallet` | 분배(§5.7) 성공 — 보유자(BUSTAR 투자자)마다, 발행인 제외. `units` · `amount` · `perUnitPayout` · `symbol: "vKRW"` · `virtual: true` · `mint` · `distribution`(주소) · `signature`(그 보유자 지급 서명) · `explorerUrl` · `source` |
| `transfer.received` | 토큰 받음 · {종목명} | {n}주를 받았습니다. | `/wallet` | 투자자 보내기(§5.3.6) · 운영자 수동 전송(§5.4 `/chain/transfers`)이 체인 성공이고 받는 지갑이 BUSTAR 투자자일 때(거부된 전송은 없음). `units` · `from: { displayName(가림 — Google 은 `홍**`, 발행인은 "발행인(데모)"), wallet(줄인 공개키 `6oMQ…sPKN` 꼴 또는 "") }` · `mint` · `signature` · `explorerUrl` · `source` |
| `holding.burned` | 토큰 소각 · {종목명} | 정산 · 분배가 끝나 토큰 {n}주가 소각되었습니다. | `/portfolio` | 전량 소각(§5.7 `/close`) 성공 — 소각된 보유자(BUSTAR 투자자)마다. `units` · `mint` · `supplyAfter` · `signature` · `explorerUrl` · `source` |
| `wallet.ready` | 지갑 준비 완료 | Solana devnet 에 내 지갑이 만들어졌습니다. | `/wallet` | 수탁 지갑이 **새로 저장된 때** — 첫 Google 로그인, `POST /me/wallet` 다시 시도, 그리고 로그인 때 게이트웨이가 잠깐 막혀(503 · 504) 대기로 끝났으면 **백엔드가 5초 뒤 한 번 더** 만들어 보고 되면 이 알림(그때 스트림에 붙어 있으면 바로 온다). `publicKey` · `explorerUrl` · `cluster: "devnet"` |

#### `GET /api/v1/me/notifications?limit=20&before=<id>` — 투자자

```json
{ "items": [ Notification ], "unread": 3, "nextBefore": "118" }
```

- 최근 것부터. `limit` 1~50(기본 20), `before` = 그보다 작은 id 만(다음 쪽). 더 있으면 `nextBefore` = 이 쪽 마지막 id, 없으면 `null`. `unread` = 읽지 않은 전체 수. 틀린 쿼리 → 400. `Cache-Control: no-store`.

#### `POST /api/v1/me/notifications/read` — 투자자

본문 `{ "ids": ["123", "124"] }`(1~100개) 또는 `{ "all": true }` → 200 `{ "unread": 0 }`. 다른 계정 · 없는 id 는 조용히 건너뛴다. 둘 다 없거나 id 가 양의 정수 문자열이 아니면 422 `VALIDATION_FAILED`(`field: "ids"`), 모르는 칸 400.

#### `GET /api/v1/me/stream` — 투자자 · `GET /api/v1/admin/stream` — 콘솔 역할(운영자 · 발행사 · 증권사 · 신탁)

- 인증은 다른 주소와 같다(`Authorization: Bearer` — 브라우저는 **fetch 스트림**으로 읽는다, EventSource 아님). 응답 머리: `Content-Type: text/event-stream` · `Cache-Control: no-store` · `X-Accel-Buffering: no`(nginx 버퍼링 끔). Cloudflare · nginx 를 거쳐도 바로 흘러간다(2026-12-06 확인 — 아래).
- 붙자마자 `event: ready`:

```
event: ready
data: {"unread":3,"serverTime":"2026-12-06T09:12:00.123Z"}

```

  콘솔 스트림의 `unread` 는 늘 `0`(저장 없음).
- **(투자자)** 요청 머리 `Last-Event-ID: <id>` 가 있으면 ready 다음에 **그보다 큰 id 의 알림을 오래된 것부터 다시 보낸다(최대 50 — 더 많으면 최근 50개만, 나머지는 목록으로)**. 그 뒤로 새 알림:

```
id: 124
event: notification
data: {"id":"124","type":"kyc.verified","title":"KYC 승인",…}

```

  `data` 는 늘 JSON 한 줄. 다시 보낸 것과 새 것이 겹치면 서버가 거른다(같은 id 두 번 없음 — 그래도 화면은 id 로 한 번 더 걸러도 된다).
- **(콘솔)** `id:` 줄 없이 `event: ops`:

```
event: ops
data: {"topic":"kyc","action":"applied","eventCode":null,"summary":"홍** 님이 KYC 를 신청했습니다 — 확인 대기","at":"2026-12-06T09:12:03Z"}

```

| `topic` | `action` | 언제 |
|---|---|---|
| `kyc` | `applied` · `approved` · `rejected` · `revoked` | 투자자 신청(바뀌었을 때만) · 콘솔 결정 |
| `subscription` | `opened` · `created` | 청약 열기 · 투자자 청약(`cancelled` 는 청약 취소 주소가 없어 아직 없다) |
| `allocation` | `requested` · `approved` · `delivered` | 배정 요청(Maker → Checker 대기) · 확정 · 배정분 전송(요약 "이번 n줄 완료 · 누적 a/b") |
| `booking` | `created` | 공개 가상 예매(공유 링크 경유 여부만 — 개인 정보 없음) |
| `approval` | `requested` · `approved` | 광고 심사로 보냄(Maker → 승인 Checker 대기, §5.2) · 승인 |
| `chain` | 체인 작업 이름(`security.create` · `kyc.approve` · `kyc.revoke` · `token-account.open` · `transfer` · `distribution` · `burn`) | 게이트웨이 호출 한 번마다(성공 · 체인 거부 · 실패, live · 사전 실행) — 지갑 · 이름 없음 |

  `summary` 는 화면에 그대로 보여도 되는 한 줄이다. Google 계정의 이름은 콘솔 규칙대로 가린다(`홍**`), 메일은 싣지 않는다. 데모 계정 이름은 그대로.
- **20초마다** 주석 줄 `: ping`(빈 줄 포함, `": ping\n\n"`) — Cloudflare 엣지 125초 · nginx `proxy_read_timeout` 180초보다 짧게.
- **수명 15분**: 지나면 `event: bye` + `data: {"reason":"lifetime"}` 을 쓰고 닫는다 → 클라이언트는 마지막 id 를 `Last-Event-ID` 로 다시 붙는다. 그 밖의 `reason`: `shutdown`(서버 재시작 — 몇 초 뒤 다시 붙기) · `slow`(클라이언트가 못 따라와 서버 버퍼(64건)가 참 — 다시 붙으면 `Last-Event-ID` 로 빠진 것을 받는다).
- **한도**: 계정당 동시 연결 — **공개 데모 계정(투자자 A · B · X, 콘솔 데모 계정 — 여럿이 같은 계정을 씀) 50개**(`BUSTAR_STREAM_PER_DEMO_USER`), **Google 계정 5개**(`BUSTAR_STREAM_PER_USER`), 전체 500개(두 스트림 합) → 넘으면 **429 `STREAM_LIMIT`**(오류 꼴 §1.5, `details: { scope: "user" | "global", limit }` — `limit` 은 그 계정에 걸린 값, 머리 `Retry-After: 60`). 탭을 닫거나 fetch 를 끊으면 서버가 **연결 닫힘을 바로 알아채 자리를 돌려준다**(ping 을 기다리지 않음 — 2026-12-06 고침, 전에는 약 60초 붙잡음). 살아 있는 연결을 밀어내지는 않는다. 스트림 응답은 `Connection: close`(한 연결 = 한 스트림). 연결 시도도 클라이언트 IP 당 분당 120회(넘으면 429 `RATE_LIMITED` — 다시 붙기 폭주 막기). 서버 재시작 중이면 503 `UNAVAILABLE`.
- 투자자 스트림은 투자자만(콘솔 역할 403), 콘솔 스트림은 콘솔 역할만(투자자 403). 토큰이 없거나 만료면 401(스트림이 열려 있는 동안 토큰이 만료돼도 수명까지는 이어진다).
- 데모 리셋(§7)은 **데모 투자자(A · B · X)의 알림을 지운다**. Google 계정의 알림은 계정 · 지갑 · KYC 처럼 남긴다(그 회차 종목은 사라져도 `eventCode` 는 글로 남음). 열린 스트림은 리셋에 끊기지 않는다 — 화면은 리셋 뒤 목록을 다시 읽는다.

### 5.9 내 계좌(포트폴리오) — 2026-12-06 구현

#### `GET /api/v1/me/portfolio` — 투자자(콘솔 역할 403, 토큰 없음 401)

증권사 앱의 "내 계좌" 화면용. **합계 · 손익 · 수익률은 모두 서버 값이다 — 화면은 다시 계산하지 않는다.** 평가는 시장 가격이 아니다(거래 시장 없음). `Cache-Control: no-store`. 판매 실적이 바뀌어도 push 하지 않는다(화면이 들어올 때 · 알림을 받을 때 다시 읽는다).

```json
{ "asOf": "2026-12-06T09:00:00Z",
  "summary": {
    "totalAsset": 399700,
    "cash": { "vkrw": 0, "stale": false, "source": "chain" },
    "principal": 350000, "evaluation": 399700,
    "unrealizedPnl": 49700, "unrealizedRate": 14.2,
    "realizedPnl": 0, "totalPnl": 49700, "totalRate": 14.2,
    "pendingSubscription": 0,
    "basisNote": "평가금액은 발행 전에는 원금, 발행 뒤에는 각 종목의 지금 판매율로 계산한 예상 분배금, 정산 뒤에는 실제 분배금입니다(시장 가격이 아닙니다) · 가상 데이터 · 원금 비보장" },
  "holdings": [
    { "eventId": "e0000000-…-027", "eventCode": "WAVE-27", "eventName": "광안리 썸머 웨이브 페스티벌 2027",
      "status": "operating", "units": 35, "unitPrice": 10000, "principal": 350000,
      "valuation": { "basis": "projected", "perUnit": 11420, "amount": 399700, "salesRate": 85.0,
                     "salesAsOf": "2026-12-06T08:55:00Z", "zone": "profit" },
      "pnl": 49700, "rate": 14.2, "distributionsReceived": 0,
      "risk": { "breakEven": 65.3, "lossStart": 37.5 } } ],
  "closed": [],
  "disclosure": { … §1.6 … } }
```

- **돈은 원 정수**(vKRW 는 1:1 가상 원화). **비율(`unrealizedRate` · `totalRate` · `rate` · `salesRate` · `risk.*`)은 % 숫자, 소수 첫째 자리**(정확한 분수에서 한 번 반올림 — §1.2 `Rate` 의 `pct` 와 같은 값. 이 주소만 `{bp,pct}` 가 아니라 숫자). 원금이 0 이면 수익률 0.
- `cash`: `GET /me/wallet` 의 `balances.vkrw.amount` 와 **같은 읽기**(같은 체인 읽기 · 게이트웨이 5초 캐시, 실패하면 원장). `stale` = 게이트웨이가 오래된 캐시를 줬거나 체인을 읽지 못해 원장 값을 쓴 때. `source`(더함) = `chain` · `ledger`. **지난 회차에 받은 vKRW 도 예수금에 있다**(체인 잔고) — 수익률은 지금 종목의 원금으로만 계산하고 예수금을 넣지 않는다.
- `holdings[].status`(투자자 쪽 단계, 문자열 코드):

| `status` | 언제 | `units` · `principal` | `valuation.basis` |
|---|---|---|---|
| `subscribed` | 청약 접수 — 배정 확정 전 | 청약 주수 · 청약 금액 | `principal` |
| `allocated` | 배정 확정 — 토큰이 아직 내 지갑에 없음(발행 전 · 발행 뒤 전송 전) | 배정 주수 · 배정 금액(환급분 뺌) | `principal` |
| `issued` · `operating` | 토큰 보유(종목 상태 발행 · 운영) | 지갑 보유 주수(+ 아직 안 온 배정분) · 주수 × 1주 가격 | `projected`(판매 원장이 아직 없으면 `principal`) |
| `settled` | 정산 끝 — 분배 전이면 `holdings`, 분배를 받았으면 `closed` | 지갑 보유(분배를 받았으면 분배 때 주수) · 주수 × 1주 가격 | `settled` |
| `closed` | 소각 끝(`closed` 에만) | 분배 때 주수(분배 기록이 없으면 소각 전 원장 주수) | `settled` |

  **원금 = 주수 × 1주 가격**(공모가). 다른 투자자에게서 받은 토큰도 공모가로 본다(보낸 쪽은 그만큼 원금이 준다). 배정 0주(전액 환급) · 보유 0주인 종목은 싣지 않는다. 순서는 종목을 만든 순서.
- `valuation`(평가):
  - `principal` — 원금 그대로: `perUnit = unitPrice`, `amount = principal`, `salesRate` · `salesAsOf` · `zone` 은 `null`, 손익 0.
  - `projected` — **지금 판매율(판매 원장 누적)을 판매율 시뮬(§4.12)에 그대로 넣은 행**의 투자자 배분 ÷ 총 주수(원 단위 버림, 정산과 같은 방식) = `perUnit`, `amount = perUnit × units`. `zone` 은 종목 화면(§5.6 `zone`)과 같은 행의 구간(`profit` · `absorbed` · `loss`). `salesRate` 는 공개 종목 `sales.sellThrough.pct` 와 같은 값, `salesAsOf` 는 마지막 판매 원장 줄의 시각. 예: WAVE-27 판매 85% → 1주 11,420(+14.2%), 판매 첫 배치 뒤 29.8% → 1주 8,605(−14.0%).
  - `settled` — 정산 원장(§5.7)의 1주당 분배금 × 주수. 분배를 받았으면 **받은 금액 그대로**(`perUnit` · `amount` = 내 분배 기록, `distributionsReceived` 와 같음). `salesRate` = 정산 때 판매율, `zone` = 정산 구간.
- `pnl = valuation.amount − principal`, `rate = pnl ÷ principal`. `distributionsReceived` = 이 종목에서 받은 분배(vKRW, 분배 전 0).
- `risk` = 승인된 신고서의 손익분기 · 원금 손실 시작 판매율(%, 공개 종목 `metrics.breakEven` · `lossStart` 와 같은 값 — 없으면 그 칸 `null`, 투자 정보를 싣지 않는 상태면 `risk: null`). **점수 · 등급은 싣지 않는다**(D-25).
- `closed` = **분배를 받았거나 소각이 끝난 종목**(같은 꼴, `basis: "settled"`) — 실현 손익. 분배 뒤 소각 전은 `status: "settled"`, 소각 뒤는 `"closed"`.
- `summary`(합계 규칙):
  - `principal` · `evaluation` = `holdings` 중 **`subscribed` 를 뺀** 줄의 `principal` · `valuation.amount` 합.
  - `pendingSubscription` = `subscribed` 줄의 `principal` 합(배정 전 청약금 — 신탁 보관, 모의).
  - `unrealizedPnl = evaluation − principal`, `unrealizedRate = unrealizedPnl ÷ principal`.
  - `realizedPnl` = `closed` 줄의 `pnl` 합(받은 분배금 − 원금).
  - `totalPnl = unrealizedPnl + realizedPnl`, `totalRate = totalPnl ÷ (principal + closed 의 원금 합)`.
  - `totalAsset = cash.vkrw + evaluation + pendingSubscription`(분배를 받으면 평가에서 빠지고 예수금으로 들어가 두 번 세지 않는다).
- 다른 사람 정보 · 지갑 비밀 · 점수 · 메일은 없다. 데이터는 가상이다(`disclosure` §1.6).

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
| `fallbackReason` | `fallback` 일 때만: `unconfigured`(키 없음) · `cache_only` · `limit_user` · `limit_global` · `timeout` · `upstream_error` · `invalid_output` · `refusal` · `not_generated`(GET 주소 — 아직 만든 적 없음) · `issuer_original`(발행사 원안 판) · **`seed`**(데모 리셋 프리셋이 넣은 고정 본문 · 규칙 분류 — §0.14, 2026-12-07 더함). 화면은 `seed` 를 "대체 응답" 경고가 아니라 "데모 시작 상태" 로 보이면 된다 |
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

- `filing.kind`: `draft`(STAR 초안 — `kindLabel` "STAR Agent 초안") · `issuer_original`(발행인(SPC) 원안 — "발행인(SPC) 원안", D-49 전 "발행사 원안"). 원안은 LLM 을 부르지 않은 규칙 문단(`sections[].origin: "issuer"`)이고 `agent.source: "fallback"` · `fallbackReason: "issuer_original"` 이다(화면은 "발행인(SPC) 원안" 배지로 보이면 된다 — "대체 응답" 배지 아님).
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
  "from": { "version": 1, "kind": "issuer_original", "kindLabel": "발행인(SPC) 원안", "createdAt": "…", "summary": { "…": "§6.5 summary — failedChecks 3" } },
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
| `subscription` | **청약 · 배정**(`subscription`, 2026-12-06 더함) — `approved` 와 같은 기록 + 청약 열기 + **시드 청약 투자자 A 52주**(§5.3.5). 배정 요청 전. 쓰임: 새 투자자 청약 → 배정 요청 · 승인 → 발행 → 배정분 전송을 바로 | 채점 70점 |

- 모르는 `preset` → 422 `VALIDATION_FAILED`.
- **(2026-12-06) 계정 · 지갑은 남긴다**: 데모 계정 7개는 시드 값으로 되돌린다(A · B KYC 완료, X 비인가). **Google 투자자 계정 · 수탁 지갑 · KYC 상태(와 신청 기록)는 그대로** 남는다 — 다시 로그인할 필요 없이 새 회차에 청약할 수 있다. 종목에 딸린 것(청약 · 배정 · 배정분 전송 기록의 연결 · 공유 링크 · 가상 예매)은 종목과 함께 지워진다 → 내 지갑의 `holdings` · `distributions` 는 빈다. devnet 의 지난 mint · vKRW 잔고는 그대로(체인은 되돌리지 않음).
- (2026-12-06) **알림**(§5.8): 데모 투자자 A · B · X 의 알림은 지운다. Google 계정의 알림은 남는다.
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
| 2026-12-06 | §5.3 | **구현판(초안 대체)** Google 로그인 `POST /auth/google` · `GET /public/config`, 수탁 지갑 `GET`/`POST /me/wallet`, KYC `POST /me/kyc` · `GET /admin/kyc` · `POST /admin/kyc/{userId}/approve` · `/revoke`, 청약 `POST`/`GET /me/subscriptions`(꼴은 초안 + `custody.refund` · `refundStatus` · `token.units` · `isSeed` · `event.status`), 콘솔 `POST /events/{id}/subscription/open` · `GET /events/{id}/subscriptions` · `POST /events/{id}/allocation/request` · `/approve` · `/deliver`, `POST /me/transfers`, `POST`/`GET /me/share-links`, `POST /public/bookings`, `GET /events/{id}/promotion`. `GET /me/wallet` 꼴 바뀜(초안 대비 `wallet.status` · `custody`, `balances`, `holdings[].source` · `chainUnits` · `ledgerUnits`, `distributions`, `kyc`) |
| 2026-12-06 | §1.4 · §3 | **더함** `user.authProvider` · `user.email`, `kycStatus: pending`(확인 대기) · `rejected`(반려됨 — 승인 전 거절) · `revoked`(철회됨 — 승인 뒤 철회) |
| 2026-12-06 | §5.4 · §5.3.3 · §5.3.2 | **더함** 발행 응답 `prepare`(investor-x 토큰 계정 자동 열기 + 동결 해제 — Hook 6001 시연이 첫 시도부터), KYC 목록 줄 `locked` · `lockedReason`, 글에 빠졌던 칸 적음(`balances.stale` · `holdings[].frozen` · `request.virtualAllocatedUnits`), `balances.vkrw` 는 지난 회차가 쌓인 잔고 · `distributions[].amount` 가 이번 분배 |
| 2026-12-06 | §1.5 | **더함** 504 `CHAIN_TIMEOUT` — 한 요청 안의 체인 대기 총합 예산(약 100초, Cloudflare 엣지 125초 아래). `/allocation/deliver` 는 예산이 모자라면 줄을 `pending` 으로 두고 200 |
| 2026-12-06 | §1.5 | **더함** `KYC_LOCKED` · `WALLET_PENDING` · `SUBSCRIPTION_CLOSED` · `ALLOCATION_NOT_CONFIRMED` · `USER_NOT_FOUND` · `GOOGLE_*` · `SIGNUP_LIMIT_REACHED` · `WALLET_LIMIT_REACHED` · `TRANSFER_LIMIT_REACHED`. `RATE_LIMITED` 에 Google 로그인 · 가상 예매 |
| 2026-12-06 | §1.7 | **바뀜** 상태 순서 승인 → 청약 · 배정 → 발행 → 운영(7 · 8 자리 바꿈). `open_subscribe` 주소 생김(승인 → 청약), `issue` 는 승인 · 청약에서(청약이면 배정 확정 뒤), `start_ops` 는 발행 → 운영 |
| 2026-12-06 | §5.1 | **더함** `PublicEvent.booking`(가상 예매처) |
| 2026-12-06 | §5.6 | **바뀜** 가상 판매 배치는 발행 · 운영에서만(청약 · 배정은 409), 발행에서 부르면 `start_ops` 만 기록 |
| 2026-12-06 | §7 | **더함** `preset: "subscription"`. 리셋이 Google 계정 · 수탁 지갑 · KYC 를 남김 |
| 2026-12-06 | §5.8 · §1.5 · §5.3.3 · §7 | **더함(구현)** 투자자 알림(저장 + SSE): `GET /me/notifications` · `POST /me/notifications/read` · `GET /me/stream`, 콘솔 실시간 `GET /admin/stream`(`event: ops`, 저장 없음). `Notification` 꼴 · 알림 종류 9개(문구는 design.md 8.6 — 0주 배정도 `subscription.allocated`) · ops 주제 6개. 429 `STREAM_LIMIT` · 503 `UNAVAILABLE`. KYC revoke 본문 `reason`(선택). 리셋이 데모 투자자 알림을 지움 |
| 2026-12-06 | §5.9 | **더함(구현)** 내 계좌 `GET /me/portfolio`(투자자): 총자산 · 예수금(vKRW, `/me/wallet` 과 같은 읽기) · 원금 · 평가 · 미실현/실현 손익 · 수익률(% 숫자) · 청약 중, 종목별 평가(`principal` · `projected` · `settled`) · 구간 · 손익분기. `cash.source` 더함 |
| 2026-12-06 | §5.1.1 · §5.2.1 | **더함(구현)** 공개 신고서 `GET /public/events/{code}/filing`(로그인 없음, 승인 뒤 · 승인된 판 하나 · 허용 칸만) · 승인 기록 `GET /events/{id}/approval`(콘솔, 판 · 승인 시각 · Maker/Checker 역할만 — 이름 없음) |
| 2026-12-06 | §5.8 | **바뀜(문구)** 알림 문구를 design.md 8.6 에 맞춤(`kyc.rejected` · `kyc.revoked` · `subscription.allocated`(0주 문장 포함) · `distribution.paid` · `holding.burned` 제목 "토큰 소각"). 종류 · 꼴은 그대로 |
| 2026-12-06 | §5.8 · §1.5 | **바뀜(한도)** 스트림 계정당 상한: 공개 데모 계정 50(설정 `BUSTAR_STREAM_PER_DEMO_USER`) · Google 계정 5 그대로 · 전체 500 그대로. 끊긴 연결을 바로 정리(연결 닫힘 감지), 스트림 응답 `Connection: close` |
| 2026-12-07 | §0 | **더함(덱 v7 · D-36 · D-38)** BRF-27 · BIFF-27, `input.festival`, 발행 게이트 `result.gate` · 409 `ISSUE_GATE_FAILED`, `GET /events/{id}/presets`, 시뮬 `?preset` · `?at` · `Row.festival` · `simulation.festival`, `sales.product` · `sales.festival` · 공개 `sales.lossStart`, `settlement.waterfall`, `distribution.ledgerPayments`, 내 계좌 `holdings[].festival` · `risk.juniorAmount`, `filing.annex`, `disclosure` 넷째 줄. 예전 칸 · 주소는 그대로(축제 종목에서 뜻만 바뀌는 칸은 §0.7 · §0.9 표) |
| 2026-12-07 | §0 | **구현판으로 맞춤** 상태 "구현됨". 더함: `festival.phase` · `investmentInfo`(승인 전 공개 응답은 투자 숫자 `null` — D-24) · `intro` · `cardLine` · `zone` · `riskCases` · `media.cardFallback` · `heroFallback` · `past` · `credit` · `aiGenerated`, 원장 갈래 `zone_fnb` · `zone_md`(마이그레이션 0008), `booking.product`, `nextRound.note`. 고침: 프리셋 `current` 는 늘 `base`(배율 프리셋), 점수 83 · 69 · 87, 받는 이 이름 "기획사 A (가상)" · "부산 축제기금 (가상)", `city.note` 글, SPC 상호 "삼락글로벌스테이지 유한회사 (가상)", 일정(정산 D+45 = 2027-11-17), 리셋 프리셋별 상태(D-41) |
| 2026-12-07 | §0.4 · §0.5 · §0.12 · §0.14 · §5.4 · §6 | **더함** `festival.recruit` 의 `opensOn` · `closesOn` · `asOf` · `daysLeft` · `dday` · `badge` · `clockNote`(데모 시계 기준 고정 표시값 "모집중 D-12"), `approved` · `subscription` 프리셋의 시드 신고서 3판(v3 누락 0 = 승인된 판, 공개 신고서 200) · 광고 심사, `agent.fallbackReason: "seed"`, `GET /events/{id}/chain` `items[].error` 의 `reason` · `customCode` · `hookLog` · `preflight` · `CHAIN_FAILED.details.customCode`, 부록 `rows[].type` 설명. **바뀜(글만)** 축제 종목의 출처 이름(근거 문장 · 신고서) |
| 2026-12-07 | §0.15(새) · §0.16 · §0.17 | **D-49** 신탁 · SPC — 더함: `GET /events/{id}/trust`, `POST /events/{id}/drawdowns` · `/drawdowns/{milestone}/approve`, `POST /events/{id}/settlement/request`, `settlement.request` · `confirmedBy`, 409 `MILESTONE_ORDER` · `TRUST_BALANCE_INSUFFICIENT` · `DRAWDOWN_NOT_REQUESTED` · `DRAWDOWNS_INCOMPLETE` · `SETTLEMENT_NOT_REQUESTED`. **바뀜**: `POST /settle` 은 신탁 Checker 확정(요청 필요, 플랫폼 운영자 403), 역할 · 데모 계정 표시 이름, 신고서 `kindLabel` "발행인(SPC) 원안", `custody.label`, `ledgerPayments[].status` `paid`, 가상 청약 몫이 버림 끝수를 받음. 절 번호: 규제 표시 §0.16 · 오류 코드 §0.17 |
| 2026-12-07 | §0.15.2 · §0.15.3 · §0.15.4 | D-49 더함: `/trust` `summary.totalIn` · `totalOut`, `settlementPreview`(정산 요청 뒤 · 확정 전 워터폴 미리보기). 바뀜: 잠긴 마일스톤 `status.label` 이 까닭별(발행 전 / M{n−1} 승인 대기 / 정산 뒤) |
