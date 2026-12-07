# BUSTAR 시연 영상 v7 녹화 목록 (실제 흐름 시연, BRF-27)

작성: bustar-marketer, 2026-12-07 오후. 상태: **글만**. v7 전환은 끝났고(운영은 v7 · `default`), 로고가 들어간 정적 재배포 뒤 메인 세션의 신호로 **운영(live) 주소**에서 이 목록대로 찍는다. 대본은 `SCRIPT-v7.md`(장면 #0~#16). 지난 판은 `SHOTLIST-v7-prev.md`.

- 콘솔 https://bustar-admin.carl-lee.dev · 투자자 앱 https://bustar.carl-lee.dev. **시험 API(18401)에는 손대지 않는다**(지금은 프런트가 그곳에서 리셋 · E2E 를 돌린다).
- 본 녹화는 `default`(BRF-27 막 등록)에서 시작해 **끊지 않고 끝까지** 간다. 다시 찍을 때의 지름길은 `subscription`(청약이 열린 상태. 신고서 · 광고 심사가 시드돼 있다).
- 단추 이름은 `frontend/apps/admin` 소스에서 읽은 것이다: 채점하기 · 구조 설계 확정 · 초안 만들기 · 새 판 만들기 · 광고 심사로 보내기 · 승인 · 청약 열기 · 배정 확정 요청 · 배정 승인(확인 창 "배정 확정") · 배정분 전송 · 가상 판매 배치(다음 배치 이름이 붙음) · 정산 확정 · 분배 실행 · 소각 실행(확인 창). 운영 화면에서 다르면 T0 에서 맞춘다.

## 0. 녹화 전에 메인 세션에서 받을 것 · 지킬 것

1. **쓰기 조작 승인**: 아래 "런 구성"의 리셋과 테이크별 "허용 쓰기" 전부. 승인된 것만 녹화 스크립트의 허용 목록에 넣고 나머지 쓰기는 막는다.
2. **녹화 시간대**: 로고가 들어간 정적 재배포 뒤 메인 세션이 신호를 줄 때부터(v7 전환은 12-07 오후에 끝남). 그동안 배포 · 재기동 · DB 변경 · 다른 사람의 데모 리셋을 멈춘다.
3. **운영 지갑 조용한 구간(소각 테이크 뒤)**: 받아들인 소각 테이크(T10)가 끝난 때부터 **사용자의 Solscan 클립이 도착하거나 12-08 13:00 이 될 때까지**(먼저 오는 쪽), 운영 지갑 `3FPa6eidnYAjtFc3um6MK1aBiFYBX1isudtg3Jc2UjL8` 을 쓰는 체인 작업을 아무것도 하지 않는다. 시험 · 리허설 · 대체 테이크 · 데모 리셋 · KYC · 지갑 만들기 · 전송이 모두 들어간다. Solscan 계정 기록의 맨 위 줄이 이 소각이어야 하기 때문이다.
   - T11(Explorer 녹화)은 읽기만이라 이 구간에 해도 된다.
   - 다시 찍을 일이 있으면 T10 전에 끝낸다. T10 뒤에 R-sub 를 다시 돌리면 새 소각이 맨 위가 되므로 T11 을 다시 찍고, 메인 세션이 사용자에게 새 6자를 다시 보낸다.
   - 위험: 운영 주소는 공개(1차 제출 링크)라 방문자가 Google 로 처음 로그인하면 수탁 지갑이 만들어지고, 그 비용을 운영 지갑이 낸다(chain-api §3.12, 지갑 하나 약 0.0021 SOL). 그러면 맨 위 줄이 바뀐다. 이 구간에 가입을 잠시 막을지는 메인 세션이 정한다(나는 설정을 바꾸지 않는다). 바뀌었으면 사용자 클립은 쓰지 않고 Explorer 녹화만 쓴다.
4. **STAR Agent 호출**: 신고서 초안 1회(캐시 응답이 나올 수 있다) · 보완 새 판 1회 · 홍보 문구 분류 1회(`default` 에서 심사 전일 때만). 캐시가 아닌 실호출은 2회 안쪽을 예상한다. 같은 입력으로 되풀이하지 않는다(D-20). 다시 찍을 때 실호출이 되면 멈추고 묻는다. "AI 근거 만들기"는 누르지 않는다.
5. **SOL**: 12-07 13:17 기준 약 21.27 SOL. 한 바퀴(발행 · 시연 준비 · 배정 전송 · 거부 · 부분 소각 · 분배 · 전량 소각)에 약 0.015~0.02 SOL. 승인 없이 세 바퀴까지(약 0.06 SOL). 2 SOL 아래로 내려갈 것 같으면 멈추고 보고한다.

## 1. 공통 준비

- **파일 자리**: 녹화 `rec/v7/<테이크>/`(방송 프레임 · `events.json` · `api/*.json` · `chain/*.json`), 표지 · 끝 카드 재료 `assets/`. 둘 다 저장소에 올라가지 않는 자리다. 녹화 스크립트 `tools/rec-v7.mjs`(견본 `tools/rec-pilot.mjs` 를 테이크별로 나눠 다시 씀, 동결 뒤 작성).
- **로그인**: 스크립트가 `POST /api/v1/auth/login` 을 부르고 받은 세션을 sessionStorage(`bustar-admin-session` · `bustar-web-session`)에 넣은 뒤 화면을 연다. 비밀번호는 환경변수 `BUSTAR_DEMO_PW` 로만 받고 파일 · 화면 · 로그에 남기지 않는다(D-26). 로그인 화면은 찍지 않는다. 역할마다 브라우저 컨텍스트를 따로 둔다.
- **계정**: 콘솔 `operator`(운영자) · `issuer`(발행사, Maker) · `broker`(증권사) · `trustee`(신탁), 휴대폰 `investor-b`(주인공). `investor-a` 는 시드 청약이라 휴대폰으로 찍지 않고 콘솔 표에서만 보인다. Google 로그인 계정은 이름 · 이메일이 나올 수 있어 쓰지 않는다.
- **창 크기**: 콘솔 1440×810 · deviceScaleFactor 2(방송 프레임 2880×1620). 휴대폰 390×844 · deviceScaleFactor 2 · isMobile · hasTouch. Explorer 1440×810 · deviceScaleFactor 2(Refresh 단추가 안 보이면 1440×900 으로 찍고 구성에서 위아래를 자른다).
- **녹화 방식**(NOTES.md 그대로): CDP `Page.startScreencast` → 30fps 심볼릭 링크 방식으로 굽기. 커서 · 클릭 · 스크롤은 `events.json` 에 기록(구성이 커서 · 클릭 고리를 그림). 조작은 요소 가운데로 `mouse.move(steps 24)` → 250ms → click, 스크롤은 `scrollTo({behavior: "smooth"})`, 휴대폰 숫자 입력은 `keyboard.type(delay 120)`.
- **나란히 녹화(T6 · T10)**: 콘솔 컨텍스트와 휴대폰 컨텍스트를 한 스크립트에서 함께 띄우고 두 screencast 를 같이 돌린다. 두 `events.json` 의 시각은 같은 시계(node `performance.now()`)로 적어 구성에서 맞춘다.
- **쓰기 막기**: `ctx.route("**/*")` 에서 GET/HEAD/OPTIONS 와 그 테이크의 허용 쓰기만 통과, 나머지는 abort 하고 기록. 테이크 앞뒤로 `GET /api/v1/events/e0000000-0000-4000-8000-000000000027` 을 저장한다.
- **숫자 대조**: 화면에 나온 숫자의 API 응답을 `rec/v7/<테이크>/api/` 에 저장한다. 영상에는 화면에 보였고 API 와 같은 값만 쓴다. 모션그래픽 인서트의 값도 이 파일들에서만 뽑는다(§6.1).
- **체인 대조**: 서명은 RPC 단건 조회(`getSignatureStatuses` · `getTransaction` 로그 · `getTokenSupply`)로 천천히(공용 RPC 429). 결과는 `rec/v7/<테이크>/chain/`. 응답에 `source: replay` 가 하나라도 있으면 그 장면 꼬리표를 "사전 실행"으로.
- **지갑 잔액**: 운영 지갑 `getBalance` 를 런 앞뒤로 기록.
- **비밀값 점검**: 테이크마다 프레임을 훑어 JWT · 게이트웨이 토큰 · DB 주소 · 키가 보이는 순간이 없는지 본다. 공개키 · 서명은 보여도 된다. 개발자 도구 · 터미널은 찍지 않는다.

## 2. 런 구성 (리셋은 승인된 절차로 `POST /api/v1/admin/demo/reset`, 운영자)

| 런 | 리셋 프리셋 | 시작 상태 | 테이크 | 체인 쓰기 | SOL(어림) |
|---|---|---|---|---|---|
| **R 본 녹화** | `default` | BRF-27 막 등록 · 채점 없음 · 투자자 앱 "준비 중" | T1 → T11 끊지 않음 | 발행(새 mint) · 시연 준비(investor-x 잠김 풀기) · 배정분 전송 A · B(허가 목록 + 50주) · 거부 전송 · 부분 소각 · 분배 · 전량 소각 | 약 0.015~0.02 |
| R-발행(다시 찍기) | `default` | 위와 같음 | T1 ~ T3 만 | 없음 | 0 |
| R-sub(다시 찍기) | `subscription` | 승인 · 청약 열림 · 투자자 A 65주 시드 · 신고서 · 광고 심사 시드됨 | T4 → T11 | R 과 같음 | 약 0.015~0.02 |

- T6 에서 T11 까지는 같은 mint 의 서명이 차례로 쌓여야 하므로 끊지 않는다.
- R-발행으로 T1 ~ T3 만 다시 찍은 뒤에는 상태가 R-sub 의 시작과 같아지지 않을 수 있다(투자 부분은 R-sub 리셋으로 다시 시작). 두 런을 섞으면 장면 사이 시각 · 서명이 이어지지 않으니, 섞을 때는 #3 → #4 경계에서만 섞는다.

## 3. 테이크

### T0 사전 점검 (읽기만, 녹화 아님, 재배포 직후, 운영 주소)

- `GET /api/v1/health`: 체인 게이트웨이 · AI 상태, v7 빌드(BRF-27 · BIFF-27 시드).
- `GET /api/v1/events/{BRF-27}/presets`: base 65.1% · 42.8% · 발행 적합, conservative 91.1% · 발행하지 않음.
- 운영 지갑 잔액. Explorer 계정 페이지가 1440×810 에서 열리고 Refresh 단추가 보이는지.
- 지금 운영 화면에서 단추 이름 · 주소를 쓰기 막은 채로 확인(`tools/probe.mjs` 방식). 지금 상태에서 안 보이는 단추는 소스의 이름을 쓴다.

### T1 → #0 · #1 행사 · STAR Score (R, `default` 리셋 직후)

- 화면: 콘솔 `/issue/register` → `/issue/score`, 계정 `operator`.
- 클릭 순서: 등록 화면 2초(개요) → 조달 칸으로 스크롤 2초 → `/issue/score` → "채점하기"(기본 프리셋) → 결과 3초(10지표 · 게이트 카드 "발행 적합") → 프리셋 "보수" → 게이트 카드 "발행하지 않음" 2.5초 → "기본" → 1.5초.
- 허용 쓰기: 채점(`POST /events/{id}/score`, 화면이 부르는 주소), 프리셋 전환이 쓰기를 하면 그 주소만.
- 확인: 게이트 base issue 65.1%, conservative no_issue 91.1%. 화면의 사업비 24.3억 · 관객 선순위 16억 · 금융사 후순위 8.3억.
- 화면에 "D-12" · "데모 시계 기준(가상)"이 보이면 정상이다.

### T2 → #2 구조 설계 · 신고서 · 누락 점검 (R, T1 다음)

- 화면: 콘솔 `/issue/score`(구조 설계 확정) → `/issue/filing`, 계정 `operator`(초안은 발행사 `issuer` 가 만들어야 하면 그 계정).
- 클릭 순서: "구조 설계 확정" → 확인 창 "구조 설계 확정" → 확정 표시 1.5초 → `/issue/filing` → "초안 만들기" → 끝날 때까지 기다림(영상에서는 잘라 냄) → 목차 · 점검 칸 3초 → "누락 1건" 카드 2초 → "기재 사항 보완" 체크 → "새 판 만들기" → 끝날 때까지 기다림 → 새 판 점검 3초.
- 허용 쓰기: `POST /events/{id}/structure`(`{ "preset": "base" }`) · `POST /events/{id}/filing/draft`(초안 1회 + 보완 새 판 1회).
- 확인: 응답 `agent.source`(live · cache · fallback → 꼬리표), `GET /events/{id}/filing/checks` 를 보완 앞뒤로 저장, 새 판에서 필수 점검 모두 통과(T3 제출 조건).
- 안 되면: 첫 판에 누락이 없으면 보완을 건너뛰고 대본 #2 를 "규칙 점검이 필수 기재 사항을 하나씩 확인합니다"로 고친다. 새 판에도 누락이 남으면 멈추고 보고한다(T3 가 409 `FILING_INCOMPLETE`). 보완 체크 문구가 "발행인 후순위"(예전 표현)로 나오면 찍지 말고 보고한다.

### T3 → #3 광고 심사 · 승인 · 청약 열기 (R, T2 다음)

- 화면: 콘솔 `/issue/ad-review`(`issuer`) → `/issue/approval`(`broker`) → `/operate/subscription`(`operator`).
- 클릭 순서: 홍보 문구가 심사 전이면 "홍보 문구 심사"(영상에는 안 넣음) → 분류 목록 2초 → "광고 심사로 보내기" → 컷 → 승인 화면 1.5초(Maker 발행사 → Checker 증권사) → "승인" → 확인 창 "승인" → 승인 배지 2초 → 컷 → "청약 열기" → "모집 중" 2초.
- 허용 쓰기: `POST /events/{id}/promos/review`(심사 전일 때만, 1회) · `POST /events/{id}/ads/submit` · `POST /events/{id}/approve` · `POST /events/{id}/subscription/open`.
- 확인: `approval.makerId` ≠ `checkerId`, 청약 열기 뒤 투자자 A 65주 시드 청약. 반려된 홍보 문구는 자막 · 내레이션에 옮기지 않는다.

### T4 → #4 · #5 투자자 앱 · 청약 (R, T3 다음. 다시 찍을 때 R-sub 시작)

- 화면: 휴대폰 `investor-b`, `/` → `/events/BRF-27`.
- 클릭 순서: 홈 1.5초 → BRF-27 카드 → 첫 화면 2.5초 → "원금이 보장되지 않습니다" 칸까지 스크롤 4초 → 금융사 후순위 8.3억 칸 2초 → 모집 금액 줄 1.5초 → "청약하기 · 1만 원부터" → 청약 시트 1.5초 → 수량 칸에 65 → 위험 확인 체크 → "청약하기" → 접수 시트 3초.
- 허용 쓰기: `POST /me/subscriptions`(B, 65주) 1회.
- 확인: 201, 접수 시트 "65주 · 650,000원", 화면 어디에도 STAR Score 없음(D-25), 바닥 고지 줄.

### T5 → #6 배정 (R, T4 다음)

- 화면: 콘솔 `/operate/subscription`. 계정 `broker` → "배정 확정 요청", 새 컨텍스트 `trustee` → "배정 승인" → 확인 창 "배정 확정".
- 허용 쓰기: `POST /events/{id}/allocation/request` · `POST /events/{id}/allocation/approve`.
- 확인: 비율 76.9%, 투자자 A 65 → 50주 · 환급 15만 원, 투자자 B 65 → 50주 · 환급 15만 원.

### T6 → #7 · #8 devnet 발행 · 배정분 전송 · 지갑 50주 (R, T5 다음, 콘솔 + 휴대폰 나란히)

- 화면: 콘솔 STAR Launch `/issue/launch` → `/operate/subscription`(`operator`). 휴대폰 `investor-b` `/wallet` 을 처음부터 끝까지 함께 녹화.
- 클릭 순서: 휴대폰 내 지갑 열어 둠 → 콘솔 발행(mint) 단추 → 결과 3초(발행 수량 160,000 · mint 주소 · 서명 · 시연 준비 investor-x 성공) → "청약 · 배정으로" → "배정분 전송" → 확인 창 "배정분 전송" → 전송 줄 A · B 성공 2초 → 휴대폰이 5초 안에 50주로 바뀌지 않으면 휴대폰을 새로 고침 → 50주 3초.
- 허용 쓰기: `POST /events/{id}/issue` · `POST /events/{id}/allocation/deliver`.
- 확인(쓰기 전에 멈출 조건): 응답 `source: "live"`, `prepare` investor-x done. `GET /me/wallet`(B) holdings `units` 50 · `source: chain`. RPC 로 발행 · 전송 서명 finalized.
- 기록: mint 주소, 발행 서명, 시연 준비 서명, 배정 전송 서명 A · B.

### T7 → #9 Transfer Hook 거부 (R, T6 다음)

- 화면: 콘솔 STAR Launch 4단계 "비인가 지갑 전송 · issuer → investor-x · 10주", 계정 `operator`.
- 클릭 순서: 4단계로 스크롤 → "전송하기" → 실패 카드 5초(층 둘 · 오류 6001 · 코드 · 서명).
- 허용 쓰기: `POST /events/{id}/chain/transfers`(`{ "from": "issuer", "to": "investor-x", "amount": 10 }`).
- 확인: `error.layer: "hook"` · `code: "RECIPIENT_NOT_WHITELISTED"` · `customCode: 6001`. `layer: "token-2022"`(동결 17)이 나오면 이 테이크는 쓰지 않고 멈춘다. RPC `getTransaction` 로그에 `BUSTAR_HOOK_REJECT code=RECIPIENT_NOT_WHITELISTED`.
- 기록: 거부 서명(T11 에서 Failed 줄과 맞춘다).

### T8 → #10 판매율 (R, T7 다음)

- 화면: 콘솔 `/operate/sales`(매출 연동), 계정 `operator`.
- 클릭 순서: 열기 2초 → "가상 판매 배치 · …"를 한 번씩 누르며 사이 2초: 29.8% → 55.3% → 72.3% → 85% → 3초.
- 허용 쓰기: `POST /events/{id}/sales/batch`(남은 만큼, 최대 4회).
- 확인: 판 매수 42,500장 / 50,000장, 기준선 42.8 · 65.1. 이미 들어간 배치가 있으면 남은 것만 누르고 대본은 그대로.

### T9 → #11 정산 (R, T8 다음)

- 화면: "정산 · 분배로" → `/operate/settlement`, 계정 `operator`.
- 클릭 순서: "정산 확정" → 정산 원장 합계 3초 → 투자자 배분 표로 천천히 스크롤 → "1주당 지급액 11,848원" 3초 → 오른쪽 워터폴 칸 2초.
- 허용 쓰기: `POST /events/{id}/settle`.
- 확인: 관객 원금 1,600,000,000 · 금융사 원금 832,000,000 · 운영사 74,564,772 · 관객 목표 240,000,000 · 금융사 목표 208,000,000 · 부산 축제기금 111,541,477 · 반분 55,770,739 × 2, 관객 선순위 지급 합계 1,895,770,739, 1주당 11,848(나머지 90,739), `check.matchesSimulation: true`.

### T10 → #12 · #13 · #14 분배 · 지갑 · 소각 (R, T9 다음, 콘솔 + 휴대폰 나란히)

- 화면: 콘솔 `/operate/settlement`(`operator`), 휴대폰 `investor-b` `/wallet` → `/portfolio` 을 함께 녹화.
- 클릭 순서: 콘솔 "분배 실행" → 확인 창 "분배 실행" → ③ 분배 칸 4초(부분 소각 · 보유자 표 · 체인 밖 배정분) → 오른쪽 체인 밖 지급 세 줄 3초 → 휴대폰 내 지갑(안 바뀌면 새로 고침) → 분배 카드 3초 → "내 투자" 탭 3초 → 콘솔 소각 단추 → 확인 창 "소각 실행" → ④ 소각 4초(100주 → 0주) → 휴대폰 "내 투자" 다시 2초(끝난 종목).
- 허용 쓰기: `POST /events/{id}/distribute` · `POST /events/{id}/close`.
- 확인: 부분 소각 159,900주(160,000 − 체인 위 100), 보유자 A 50 · 592,400, B 50 · 592,400, 체인 지급 합계 1,184,800, 체인 밖 지급 금융사 A 1,095,770,739 · 기획사 A 74,564,772 · 부산 축제기금 213,541,477, RPC `getTokenSupply`(mint) = "0", 분배 · 소각 서명 finalized. 휴대폰 분배 카드 "1주당 11,848 × 50주" 592,400 vKRW.
- 기록: 부분 소각 서명, 분배 서명(A · B), **전량 소각 서명**. 끝나면 곧바로 메인 세션에 "소각 끝 · 서명 앞 6자 · 링크"를 알리고 T11 로 간다. 이때부터 §0-3 조용한 구간.

### T11 → #15 Solana Explorer 운영 지갑 기록 (본 장면, 헤드리스 자동, T10 직후)

- 주소: `https://explorer.solana.com/address/3FPa6eidnYAjtFc3um6MK1aBiFYBX1isudtg3Jc2UjL8?cluster=devnet` (12-07 13:17 메인 세션 확인: 일반 Playwright 로 200, History 표에 Success · Failed 줄, Refresh 단추).
- 언제: T10 이 끝나고 30초쯤 기다려 소각이 finalized 된 뒤. 읽기만이라 두 번 찍는다.
- 순서: ① 계정 페이지 열기 → History 표가 뜰 때까지 기다림(영상에서는 잘라 냄) → ② "Refresh" → ③ 맨 위 줄(소각) 서명에 커서 3초. 앞 6자가 T10 전량 소각 서명과 같은지 확인 → ④ 아래로 Failed 줄(Transfer Checked, Hook 거부)까지 스크롤 3초. 앞 6자가 T7 거부 서명과 같은지 확인 → ⑤ 맨 위 소각 서명을 눌러 거래 화면 3초(Success · Token-2022 Burn).
- 같이 저장: RPC `getSignaturesForAddress`(운영 지갑, limit 20) 결과 JSON(맨 위 · Failed 줄 대조용).
- 안 되면: 맨 위가 소각이 아니면 10초 뒤 Refresh 한 번 더. 그래도 아니면 찍은 그대로 두고 무엇이 위에 있는지 보고한다(지어내지 않는다).
- 꼬리표: devnet 실제 실행 · Solana Explorer(devnet). 대본 #15 그대로.

### T12 (선택) Solscan, 사용자 노트북 녹화

Solscan 은 일반 Playwright 에서 Cloudflare 확인 화면(403)이 나오고 그것을 피해 가지 않는다. 그래서 사용자가 자기 브라우저로 찍는다. **기다리지 않는다**: 12-08 13:00 까지 오면 넣을 수 있고, 안 오면 T11 Explorer 로 간다.

**사용자에게 보낼 짧은 안내**

- 주소: `https://solscan.io/account/3FPa6eidnYAjtFc3um6MK1aBiFYBX1isudtg3Jc2UjL8?cluster=devnet`
- 언제: 소각이 끝났다는 연락(소각 서명과 링크)을 받은 뒤 ~ **12-08(화) 13:00 전**.
- 어떻게: 노트북 화면 녹화 15~20초. 브라우저 창 하나만, 확대 100%, 로그인 · 지갑 연결 없이.
- 순서: ① 계정 페이지 열기 → ② 새로 고침 → ③ 맨 위 줄(가장 최근 = 소각) 서명 위에 마우스 2초 → ④ 그 서명을 눌러 거래 페이지 열고 3초.
- 확인할 서명 앞 6자: `______` (소각 뒤 메인 세션이 채워 보낸다). 맨 위가 이 6자가 아니면 찍지 말고 알려 준다.
- 보낼 곳: NAS `/mnt/nas/bustar/video/bustar-demo/inbox/solscan/` (폴더 만들어 둠, 파일 이름은 아무거나).

**편집 자리(클립이 오면)**

- 해상도 · 브라우저 테두리를 모르므로 첫 프레임을 뽑아 브라우저 내용 영역(탭 · 주소창 · 북마크 · 작업 표시줄을 뺀 곳) 좌표를 손으로 재고 `crop` 한다. 1504×846 틀에 비율을 지켜 맞추고(남는 곳은 검정, 늘리지 않음) 녹화 틀 테두리는 콘솔 장면과 같게.
- 맨 위 서명 앞 6자 위치를 프레임에서 재 강조 상자를 그 자리에 둔다. 새로 고침 · 스크롤로 움직이면 구간마다 위치를 다시 잡는다. 거래 페이지의 서명 앞 6자도 같은 색으로.
- #15 의 앞 6초(맨 위 줄)만 Solscan 으로 바꾸고, 뒤 문장(실패 줄)은 T11 Explorer 의 Failed 줄 구간을 그대로 이어 쓴다. 내레이션은 그대로("탐색기에도 …").
- 꼬리표 "Solscan(devnet) · 사용자 녹화". 6자가 읽히지 않거나, 사용자 계정 이름 · 다른 탭 · 알림이 보이면 쓰지 않는다.

### 표지 · 끝 카드 · 모션그래픽 (녹화 없음)

- 표지(MG-0) · 장 전환 · 끝 카드(MG-E)와 장면 안 인서트(MG-2 ~ MG-6)는 구성 HTML 로 만든다(§6). 로고는 정식 파일 `bustar-logo-dark-bg-master.png` 만, design.md 7.5 대로. 행사 사진 · 덱 그림은 쓰지 않는다.
- 앱 화면에도 곧 로고가 들어간다(정적 재배포 예정). 녹화는 그 재배포 뒤 메인 세션의 신호로 시작한다.

## 4. E2E 가 아직 보여 주지 않은 화면 · 상태 (T0 · 본 녹화에서 확인, 안 되면 보고)

| # | 무엇 | 왜 확인이 필요한가 | 대본에 미치는 것 |
|---|---|---|---|
| 1 | 단추로 누른 적이 없는 단계: 청약 열기, 배정 확정 요청 · 배정 승인, 배정분 전송, 가상 판매 배치, 정산 확정 · 분배 실행 · 소각 실행 | 프런트 E2E(test2)는 이 단계를 API 로 불렀다. 단추 이름은 소스에서 확인했지만 운영 화면에서 눌러 본 기록이 없다 | #3 · #6 · #7 · #10 ~ #14 |
| 2 | 신고서 "누락 1건" → 보완 체크 → 새 판 → 누락 0 → 광고 심사로 보내기 → 승인(신고서가 있는 상태의 승인 화면) | E2E 스크린숏은 누락 1건까지. 보완 체크 문구가 "발행인 후순위"(예전 표현)였다(test2). test5 는 이 표현이 없어야 한다고 본다 | #2 · #3 |
| 3 | `default` 에서 홍보 문구가 심사 전이면 승인 전에 심사가 필요(409 `ADS_NOT_REVIEWED`) | 심사가 AI 호출일 수 있다(§0-4) | #3 화면 밖 |
| 4 | 휴대폰 `/wallet` 에 BRF-27 50주가 들어온 화면, 분배 카드 592,400 vKRW + 서명 | 스크린숏이 없다(코드로만 확인: `WalletPage.tsx` 분배 카드) | #8 · #13 |
| 5 | 휴대폰 "내 투자": 배정분을 받은 뒤 · 정산 전 보유, 분배 뒤 · 소각 전 화면 | 있는 스크린숏은 청약 단계와 소각 뒤 "끝난 종목"뿐 | #13 (안 되면 대본의 대체 배치) |
| 6 | 콘솔에서 전송 · 분배할 때 휴대폰이 실시간으로 바뀌는지(SSE `/me/stream`) | 모른다. 안 바뀌면 새로 고침 장면을 그대로 쓴다 | #8 · #13 |
| 7 | 투자자 B 65주 청약 → 50주 | E2E 는 26주 → 20주만 확인. 계산상 floor(65 × 10/13) = 50, 그러면 분배도 592,400 | #5 · #6 · #12 · #13 |
| 8 | vKRW 누적 | B 지갑의 vKRW 전체 잔고에는 지난 회차 분배가 쌓여 있다. 이번 분배 카드만 쓰고 전체 잔고는 강조하지 않는다. 깔끔한 잔고가 필요하면 리셋 때 데모 지갑 vKRW 를 비우는 것은 백엔드 · 솔라나 담당 판단 | #13 |
| 9 | Hook 거부 카드의 6001 | test4(12-07 11:43)에서 카드에 "Transfer Hook 오류 6001"이 보인다. 해결됨. Explorer 거래 로그는 쓰지 않는다 | #9 |
| 10 | Explorer 에서 Failed 줄이 보이는 자리 | 소각 뒤 맨 위에서 대략 여섯 ~ 여덟째 줄(전량 소각 · 분배 몇 건 · 부분 소각 · 거부). 기록이 길면 스크롤 | #15 |
| 11 | 공개 운영 주소 방문자의 지갑 만들기가 운영 지갑 기록에 끼는 문제 | §0-3 | #15 · T12 |
| 12 | mint 는 배정 뒤에만 된다(409 `ALLOCATION_NOT_CONFIRMED`) | 사용자 단계 이름 "발행"과 mint 시점이 다르다 | #7 칩을 "② 투자 · 토큰 발행"으로 |

## 5. 녹화가 끝나면

- 테이크마다 `rec/v7/<테이크>/` 에 mp4 · `events.json` · API · 체인 JSON 이 있는지, 프레임에 비밀값이 없는지 확인한다.
- 실제로 나온 서명 · 주소 · 숫자를 `SCRIPT-v7.md` 증거 칸과 맞추고, 다른 것은 대본을 화면에 맞춰 고친 뒤 내레이션을 만든다(장 단위 3회, 목소리는 사용자 선택).
- 런 앞뒤 잔액 차이(쓴 SOL), 다시 찍은 횟수, 사전 실행으로 바꾼 장면, STAR Agent 실호출 횟수를 보고에 적는다.
- 12-08 13:00 에 `inbox/solscan/` 을 한 번 보고, 클립이 있으면 §3 T12 편집 자리대로 넣고, 없으면 Explorer 판으로 렌더한다.

## 6. 모션그래픽 제작 (motion-graphics-prompt 스킬, 인서트 목록 · 박자표는 `SCRIPT-v7.md` "모션그래픽 인서트")

녹화 · 렌더는 아직 하지 않는다. 아래는 동결 · 녹화 뒤의 제작 규칙이다.

### 6.1 값과 재료

- **값은 녹화한 런에서만**: `tools/mg-values.mjs` 가 `rec/v7/<테이크>/api/*.json` · `chain/*.json` 에서 아래 값을 뽑아 `assets/mg/values.json` 을 만든다. 인서트 HTML 은 이 파일만 읽고, 값이 하나라도 없으면 빌드를 멈춘다(손으로 숫자를 적지 않는다). 서명 · 주소는 앞 6자만.
  - T6: 발행 수량 · mint · 발행 서명, 배정분 전송 A · B 수량 · 공개키, 발행인 잔량(공급량 − 전송 합).
  - T7: 전송 응답 `layer` · `code` · `customCode` · 서명 · 받는 지갑.
  - T9: `settlement.waterfall` 의 recoveryPool · capex · steps[1..8] · senior.payout · senior.units · perUnitPayout.
  - T10: `distribution.perUnitPayout` · holders[](수량 · 금액 · 서명) · `ledgerPayments[]` · `preBurn` 수량 · 서명, 소각 supplyBefore · supplyAfter · 서명, RPC `getTokenSupply`.
- **로고**: `frontend/packages/ui/src/assets/brand/bustar-logo-dark-bg-master.png`(1260×324, 메타데이터 없음, 다크 바탕 원본)를 `assets/brand/` 로 복사해 쓴다(저장소 쪽 원본은 고치지 않는다). 작은 자리가 필요하면 `bustar-logo-dark-bg-216.png`, 별만 필요하면 `bustar-mark-192.png`. design.md 7.5: 늘이기 · 색 바꾸기 · 다시 그리기 · 로고 자체를 움직이는 효과 금지(페이드 · 위치 이동만), 사방 여백 높이의 25% 이상, `bg` 바탕에서만. NAS 원본 `bustar/assets/logo.png` 은 쓰지 않고 손대지 않는다.
- **글꼴 · 색**: Pretendard, 숫자는 고정폭(`font-variant-numeric: tabular-nums`). 색은 design.md 토큰만: `bg` #0b0b0d · `surface` #141418 · `fg` #f4f4f6 · `fg-muted` #9a9aa6 · `accent` #fc2088(지금 단계 · 움직이는 토큰만) · `success` #3ddc84(관문 통과) · `danger` #ff5d6c(거부만) · `sol-purple` #9945ff · `sol-green` #14f195(체인 점만) · 트랜치 `fan` · `fan-gain` · `fin` · `fin-gain` · `city` · `ops`(워터폴 조각 · 범례 점만). 새 색을 만들지 않는다.
- **글자 크기**: 28px 아래 없음. 단계 이름 96px, 큰 숫자 120px, 노드 이름 32px, 작은 글 28px.

### 6.2 제작 규칙 (스킬의 build · gotchas 를 HyperFrames 에 맞춤)

1. 인서트마다 HyperFrames 구성 하나(`compositions/mg-*.html`, 1920×1080), 본편 타임라인의 SCRIPT 시각에 얹는다. 모든 스타일은 시간의 함수: 멈춘 타임라인을 `window.__timelines` 에 등록하고 프레임마다 탐색한다. CSS transition · 타이머 · 무한 애니메이션 · 프레임 사이에 남는 상태 없음.
2. 스프링은 닫힌 꼴 계단 응답. 목표가 여러 번 바뀌는 값은 바뀔 때마다의 스프링을 더한 값이라 시간의 순수 함수로 남는다. 오버슈트는 작게(체크 · 엑스 · 튕겨 돌아오는 토큰만).
3. 굴러가는 숫자는 칸마다 마스크된 세로 열이고, 열의 목표가 그 자리 숫자다(글자 바꿔치기 금지). 고정폭 숫자.
4. 선 · 워터폴 조각은 시간으로 계산한 `stroke-dashoffset` · 너비로 그린다. 조각 사이 2px 틈, 조각마다 이름 + 금액(`fg`).
5. 글자는 `overflow: hidden` 감싸개 안에서 마스크 선 위로 올라온다. 페이드하지 않는다(로고만 페이드 · 위치 이동).
6. 틀 ↔ 칩 모핑: 녹화 틀의 사각 · 모서리 · 테두리를 한 박 동안 칩의 사각으로 보간한다. 녹화 영상은 틀이 칩 크기가 될 때까지 그 안에서 계속 재생한다.
7. 박자: 120 BPM 격자, 인서트는 박 단위. 숫자가 바뀌는 박은 내레이션 `words[].start` 에 맞춘다(±0.25초). 배경음을 고르면 numpy 로 박 격자를 재고 인서트 시작을 가장 가까운 강박으로 반 박 안에서 옮긴다.
8. 소리: 틀 ↔ 칩 모핑 · 토큰 도착 · 관문 통과 · 관문 거부 · 공급량 0 에 짧은 효과음, 측정한 봉우리로 놓고 내레이션 아래로 덕킹. 효과음은 승인 뒤 ElevenLabs 로 한 번에 만든다(코드 합성음 쓰지 않음). 없으면 무음으로 먼저 만든다.
9. 렌더: 인서트 하나를 먼저 60fps · 프레임당 4 서브프레임 → ffmpeg `tmix` 모션 블러 → 30fps 로 내려 30fps 그대로 구운 것과 비교한다. 나아 보이면 인서트만 그렇게 구워 영상으로 넣고, 아니면 본편과 같이 30fps(`--fps 30`, `--docker` 없이, `HYPERFRAMES_NO_TELEMETRY=1`).
10. 전체 렌더 전에 인서트마다 박당 한 프레임과 인서트 경계 프레임을 뽑아 본다: 박에서 어긋난 것, 비좁은 것, 28px 아래 글자, 컷 뒤에 남은 강조 상자를 고친다. 렌더 뒤 한 프레임 튐(앞뒤보다 3배 큰 프레임 차)을 찾아본다. `npx hyperframes check --json` 오류 0.

**함정**
- Pretendard 가 늦게 오면 첫 프레임이 대체 글꼴로 찍힌다: 첫 프레임 전에 `document.fonts.ready` 를 기다린다.
- 로고 PNG 를 먼저 디코드하지 않으면 처음 나오는 프레임이 빈다.
- 고정폭 숫자가 아니면 굴러가는 숫자가 떨린다.
- 크기가 바뀌는 요소(틀 ↔ 칩)에 `will-change` 를 걸면 글자가 흐려진다.
- 모핑하는 칩 안에서 바뀌는 글자는 따로 마스크와 들어오고 나가는 시각을 가져야 겹치지 않는다.
- 숨긴 부모 아래 `visibility: visible` 자식은 비쳐 보인다: `inherit` 를 쓴다.

### 6.3 시작 관문

코드를 다 쓰기 전에 메인 세션에 먼저 보인다: 내레이션 시간 위에 올린 박자표(인서트 11개의 시작 · 박 · 숫자가 바뀌는 낱말), 스틸 8장(MG-0 · 장 전환 하나 · MG-2 · MG-3 · MG-4 · MG-5 · MG-6 · MG-E). 확인을 받은 뒤 나머지를 만든다. 스틸의 숫자는 시험 스택 E2E 값이 아니라 본 녹화의 `values.json` 값이어야 한다(녹화 전이면 "자리 값" 표시를 단다).

### 6.4 제작 프롬프트 (스킬 형식, 영어)

```
<inputs>
Already provided: brand tokens (bg #0b0b0d, surface #141418, fg #f4f4f6, fg-muted #9a9aa6,
accent #fc2088, success #3ddc84, danger #ff5d6c, sol-purple #9945ff, sol-green #14f195;
tranche colors fan #fc2088, fan-gain #ff8cc3, fin #a774ff, fin-gain #cdb2ff, city #3ddc84,
ops #6e6e7a), Pretendard, the official logo PNG (bustar-logo-dark-bg-master.png, 1260x324,
dark backgrounds only), screen recordings of the real console and phone, and values.json
built from the recorded API and RPC responses of the same run.
Ask me for: the narration word timings (ElevenLabs words[].start) and, if one is chosen,
the background track and its BPM.
</inputs>

<direction>
Calm, restrained keynote-style product-demo graphics for a regulated finance product.
Every graphic grows out of the step chip or a value on the real screen before it, and
lands back on the same value on the next real screen: nothing appears from nowhere.
Transitions: the recording frame morphs into its step chip and the next chip grows into
the next frame; text rises out of a mask line; lines and waterfall slices draw; digits
roll in masked columns; check and cross icons spring in with a tiny overshoot at most;
a wallet node expands into the phone frame.
Near-black canvas, white type, pink only for the current step and the moving token,
tranche colors only on waterfall slices and legend dots, danger red only on the rejection.
Pretendard, tabular numerals, nothing under 28px. No cursor inside graphics. No camera
moves inside graphics. Not a loop. The logo only fades and moves; it is never stretched,
recolored, redrawn or animated, and keeps clear space of 25% of its height.
Banned: bouncy easing, particle bursts, glows, gradients, confetti, coin or money icons,
flashing or fast blinking, moving backgrounds behind recordings or subtitles, crossfades,
blur-ins (the logo fade is the only exception), 3D flips, holds longer than 1s inside an
insert (except the end card's disclaimer hold), real institutions' logos, day/night
imagery, fake app screens that pretend to perform the action, any number not in
values.json, anything that looks like a template.
</direction>

<structure>
120 BPM, 57 beats of graphics placed inside a 168-second screen-recorded demo; inside an
insert something happens on every beat.
MG-0 title (3 beats, 0:00.0): the logo fades in rising 12px → "BRF-27 실제 시연" rises
from a mask and five step chips spring in → chip 1 turns pink, the bar moves to the top
and the console frame grows out of chip 1.
Step changes MG-C2..C5 (2 beats each, centred on the cuts at 0:41.5, 1:41.5, 2:00.5,
2:21.0): the recording frame shrinks into its chip while the next chip turns pink and the
step name rises large in the centre → the name sinks and the next chip grows into the
next recording frame.
MG-2 token flow (5 beats, 1:25.5): "160,000주" lifts off the real mint result → a line
draws through a "허가 목록" gate and splits to wallets A and B → tokens ride the line and
both counters roll 0→50 → the issuer counter rolls to 159,900 → wallet B expands into the
phone frame where the real wallet recording starts.
MG-3 two gates (6 beats, 1:33.5): 10주 leaves issuer for investor-x → gate 1 Token-2022
opens with a check → the token passes → gate 2 Transfer Hook shows a cross, the token hits
it and springs back half a step → "오류 6001 · RECIPIENT_NOT_WHITELISTED" and the failed
signature's first 6 characters rise → the two gates become the two layer boxes of the
real rejection card.
MG-4 waterfall (8 beats, 1:54.0): a recovery-pool bar 31.8억 with a dashed 사업비 24.3억
line; one slice fills per beat: 관객 원금 → 금융사 원금 (reaches the dashed line) →
운영사 성과보수 → 관객 목표수익 → 금융사 목표수익 → 부산 축제기금 → the excess split for
관객 and 금융사 → the 관객 slices gather into 1,895,770,739원 ÷ 160,000주 and roll to
1주당 11,848원 on the spoken number.
MG-5 distribution (6 beats, 2:01.5): the 11,848 vKRW node draws two lines to wallets A
and B under a "체인 위 · devnet" band → both roll to 592,400 vKRW → a divider "체인 밖 ·
지급 기록(모의)" draws → three ledger rows rise one by one → the panel shrinks into the
console's distribution column.
MG-6 supply countdown (5 beats, 2:25.5): 공급량 160,000 → rolls to 100 (issuer remainder
burned before distribution) → A 50 · B 50 appear under it → rolls to 0 on the spoken
word "영" → the 0 becomes the real "소각 뒤 공급량 0주" box.
MG-E end card (16 beats, 2:40.0): logo fade, title and chips, both URLs, the repo and two
disclaimer lines arrive within 3 beats, then hold.
</structure>

<build>
1. One HyperFrames composition per insert, 1920x1080, mounted on the main timeline at
   the times above. Every style is computed from time: a paused timeline registered in
   window.__timelines and sought per frame; no CSS transitions, no timers, no infinite
   animations, no state carried between frames.
2. Springs are closed-form step responses. A value that changes target many times is
   the sum of one spring per change, so it stays a pure function of time.
3. Values come only from values.json, generated from the recorded API and chain JSON of
   the same run; the build fails on a missing key. Signatures and addresses show only
   their first 6 characters.
4. Rolling digits: each digit is a masked column translated by a spring; the column's
   target is the digit value, never a text swap.
5. Lines and waterfall slices draw from stroke-dashoffset and widths computed from t;
   slices keep a 2px gap and carry their name and amount in white.
6. Text rises out of a mask line inside an overflow-hidden wrapper, never fades.
7. Frame-to-chip morph: rect, radius and border interpolate over one beat while the
   recording keeps playing inside.
8. Beat grid at 120 BPM; the beat where a number changes is aligned to the narration
   word that says it (words[].start ± 0.25 s). With a music bed, measure its beats with
   numpy and nudge each insert to the nearest downbeat within half a beat.
9. A short SFX on chip morphs, token arrival, gate pass, gate reject and supply 0, each
   placed by its measured peak and ducked under the narration.
10. Render one insert at 60fps with 4 subframes per frame blended by ffmpeg tmix and
    downsampled to 30fps; keep that path only if it reads better than a plain 30fps
    render.
11. Render one frame per beat of every insert plus every insert boundary before the full
    render. Fix anything off the grid, cramped, under 28px, or any highlight box that
    survives a cut. After rendering, scan for single-frame pops (frame-difference spikes
    3x their neighbours).
</build>

<gotchas>
Await document.fonts.ready before the first frame or early frames render in the fallback
font. Decode the logo before rendering or its first frame is blank. Use tabular numerals
or the digits jitter as they roll. Never put will-change on anything that scales or the
text renders blurry. Text that swaps inside the morphing chip needs its own mask and its
own enter and exit timing or it overlaps. A child with visibility: visible shows through
a hidden parent, so use inherit.
</gotchas>

<start>
Show the beat map on the narration timeline and eight stills (MG-0, one step change,
MG-2, MG-3, MG-4, MG-5, MG-6, MG-E) before building the full set.
</start>
```
