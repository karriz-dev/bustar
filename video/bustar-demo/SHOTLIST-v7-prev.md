# BUSTAR 시연 영상 v7 녹화 목록 (1안, BRF-27)

> **지난 판(2026-12-07 오전)**: 사용자가 세 안 모두 반려(12-07 13:10, "그냥 흐름대로 실제 백오피스 & 휴대폰 위주로"). 참고용으로만 남긴다. 지금 판은 `SCRIPT-v7.md` · `SHOTLIST-v7.md`.

작성: bustar-marketer, 2026-12-07. 상태: **글만**(D-43). 이 목록대로 v7 동결(12-08 00:30) 뒤 바로 찍는다. 대본은 `SCRIPT-v7.md`(장면 번호 #0~#14), 스토리라인은 `STORYLINES-v7.md`. 화면 세부(단추 이름 · 주소 · 위치)는 계약(`docs/api.md` §0 · §5)과 requirements S0~S9 기준이라 T0 에서 실제 화면에 맞춘다("녹화 때 맞춤").

## 0. 녹화 전에 메인 세션에서 받을 것

1. **쓰기 조작 승인**: 아래 "런 구성"의 리셋 3종과 테이크별 "허용 쓰기" 전부. 승인된 것만 녹화 스크립트의 허용 목록에 넣고 나머지 쓰기는 막는다.
2. **녹화 시간대 고정**: 12-08 00:30 동결 뒤 ~ 04:00(plan §V). 그동안 배포 · 재기동 · DB 변경 · 데모 리셋(내 것 빼고) · **authority 지갑을 쓰는 다른 체인 작업**을 멈춘다. 다른 트랜잭션이 끼면 T12 의 Solscan "맨 위 줄"이 바뀐다.
3. **Solscan 촬영자**: 사용자가 자기 브라우저로 T12 를 찍을 수 있는지(아래 지시서). 안 되면 Solana Explorer 로 내가 찍는다.
4. **STAR Agent 실호출**: T3 신고서 초안 1회, T4 홍보 문구 분류 1회(캐시가 없으면 실호출). 같은 입력으로 되풀이하지 않는다(D-20, 하루 상한 없음).

## 1. 공통 준비

- **파일 자리**: 녹화 `rec/v7/<테이크>/`(방송 프레임 · `events.json` · `api/*.json` · `chain/*.json`), 그림 재료 `assets/`. 둘 다 저장소에 올라가지 않는 자리다. 녹화 스크립트는 `tools/rec-v7.mjs`(견본 `tools/rec-pilot.mjs` 를 테이크별로 나눠 다시 씀, 동결 뒤 작성).
- **로그인**: `POST /api/v1/auth/login` 을 스크립트가 부르고 받은 세션을 sessionStorage(`bustar-admin-session` · `bustar-web-session`)에 넣은 뒤 화면을 연다. 비밀번호는 환경변수 `BUSTAR_DEMO_PW` 로만 받고 파일 · 화면 · 로그에 남기지 않는다(D-26). 로그인 화면은 찍지 않는다. 역할을 바꿀 때는 새 브라우저 컨텍스트.
- **계정**: 데모 계정만 쓴다. 콘솔 `operator`(운영자) · `issuer`(발행사) · `broker`(증권사) · `trustee`(신탁), 앱 `investor-a` · `investor-b`. Google 로그인 계정은 이름 · 이메일이 나올 수 있어 쓰지 않는다.
- **창 크기**: 콘솔 1920×1080 · deviceScaleFactor 2(방송 프레임 3840×2160, 확대가 많아 4K 로 굽는다). 투자자 앱 390×844 · deviceScaleFactor 2.
- **녹화 방식**(NOTES.md 그대로): CDP `Page.startScreencast` → 30fps 심볼릭 링크 방식으로 굽기, 커서 · 클릭 · 스크롤은 `events.json` 에 기록(구성이 커서 · 클릭 고리를 그림), 조작은 요소 가운데로 `mouse.move(steps 24)` → 250ms → click, 스크롤은 `scrollTo({behavior: "smooth"})`.
- **쓰기 막기**: `ctx.route("**/*")` 에서 GET/HEAD/OPTIONS 와 그 테이크의 허용 쓰기만 통과, 나머지는 abort 하고 기록. 테이크 앞뒤로 `GET /api/v1/events/e0000000-0000-4000-8000-000000000027` 을 저장해 무엇이 바뀌었는지 남긴다.
- **숫자 대조**: 테이크마다 화면에 나온 숫자의 API 응답을 `rec/v7/<테이크>/api/` 에 저장한다. 영상에 넣는 숫자는 화면에 보였고 API 와 같은 값만.
- **체인 대조**: 서명은 RPC 단건 조회(`getSignatureStatuses` · `getTransaction` 로그 · `getTokenSupply`)를 천천히(공용 RPC 429). 결과를 `rec/v7/<테이크>/chain/` 에. `source: replay` 가 하나라도 나오면 그 장면 꼬리표를 "사전 실행"으로.
- **지갑 잔액**: authority `3FPa6eidnYAjtFc3um6MK1aBiFYBX1isudtg3Jc2UjL8` 의 `getBalance` 를 R2 앞뒤로 기록. **2 SOL 아래로 내려갈 것 같으면 멈추고 보고**. 12-07 Explorer 화면 기준 약 11.3 SOL.
- **비밀값 점검**: 화면에 JWT · 게이트웨이 토큰 · DB 주소 · 키가 보이는 순간이 없는지 테이크마다 프레임을 훑는다. 공개키 · 서명은 보여도 된다. 개발자 도구 · 터미널은 찍지 않는다.

## 2. 런 구성 (리셋은 승인된 절차로 `POST /api/v1/admin/demo/reset`, 운영자)

| 런 | 리셋 프리셋 | 시작 상태(api.md §0.14) | 테이크 | 체인 쓰기 | SOL(어림) |
|---|---|---|---|---|---|
| R0 | `default` | BRF-27 등록 · 채점 없음 | T1 | 없음 | 0 |
| R1 | `scored` | 기본 프리셋 채점 기록 하나(발행 적합) | T2 · T3 · T4 · T5 | 없음 | 0 |
| R2 | `subscription` | 승인 + 청약 열림 + 시드 청약 투자자 A 65주 | T6 ~ T13 | 발행(새 mint) · 시연 준비(investor-x 동결 해제) · KYC · 배정 전송 · 거부 전송 · 분배 · 소각 | 약 0.015~0.02 |

- 다시 찍기: R0 · R1 은 리셋만 다시(체인 비용 없음). R2 를 다시 하면 새 mint 가 생긴다. 승인 없이 R2 는 세 번까지(약 0.06 SOL).
- R2 는 T8 부터 T12 까지 끊지 않고 한 번에 간다(같은 mint 의 서명이 Solscan 목록에 차례로 쌓여야 한다).

## 3. 테이크

### T0 사전 점검 (읽기만, 녹화 아님, 00:30 직후)

- `GET /api/v1/health`: 체인 게이트웨이 · AI 상태, v7 빌드인지(BRF-27 · BIFF-27 시드).
- `GET /api/v1/events/{BRF-27}/presets`: base 65.1% · 42.8% · 발행 적합, conservative 91.1% · 60.3% · 발행하지 않음, optimistic 48.7%.
- authority 잔액, Explorer 계정 페이지가 헤드리스로 열리는지(12-07 확인: 200, 잔액 · 거래 기록 보임).
- `tools/probe.mjs` 방식(쓰기 막음)으로 각 화면의 단추 이름 · 주소를 모아 녹화 스크립트 선택자를 정한다. 아래 "있어야 할 화면" 표를 이때 채운다.

### T1 → #1 행사 등록 (R0)

- 화면: 콘솔 `/issue/register`(BRF-27 등록 기록 보기. 새 행사를 만들지 않는다), 계정 `operator`.
- 클릭 순서: 열기 → 2초 정지(개요 · Baseline/Upside 구분) → 조달 칸으로 스크롤 → "관객 선순위 16억" 칸 위에 커서 1.5초 → "금융사 후순위 8.3억(자동)" 1.5초 → 섭외 · 업그레이드권 칸으로 스크롤 → 2초 정지.
- 허용 쓰기: 없음.
- 확인: `GET /events/{id}` 의 사업비 2,432,000,000 · 관객 선순위 1,600,000,000 · 금융사 후순위 832,000,000, 헤드라이너 5억 × 2 · 서브 2억 × 2, 업그레이드권 8만 원 · 일 2.5만 명 · 2일.
- 안 되면: 등록 화면이 새 입력만 받으면 행사 상세(입력 보기) 화면으로. 그것도 없으면 #1 을 #2 화면 머리의 사업비 · 조달 요약으로 대신하고 대본 #1 은 그대로.

### T2 → #2 · #3 · #4 STAR Score · 85% · 발행 게이트 (R1)

- 화면: 콘솔 `/issue/score`, 계정 `operator`.
- 클릭 순서: 열기 → 2.5초 정지(10지표 · 게이트 카드) → 위험 칸(손익분기 · 손실 시작)에 커서 → 판매율 슬라이더를 45% 근처로 내렸다가 85% 로(결과 칸이 바뀌는 모습) → 3초 정지 → 프리셋 "보수(개런티↑)" → 게이트 카드 바뀜 3초 정지 → "기본" → 1.5초 → "구조 설계 확정"(기본) → 확정 표시 2초.
- 허용 쓰기: `POST /events/{id}/score/reinforce`(본문 `preset`, 화면이 이것을 쓸 때만), `POST /events/{id}/structure`(본문 `{ "preset": "base" }`). **"AI 근거 만들기"(`score/evidence`, LLM)는 누르지 않는다.**
- 확인: 보수에서 게이트 `no_issue` "발행하지 않음" 91.1% · 기준 80%, 기본 `issue` 65.1%. 85% 행: 관객 +18.5% · 금융사 +31.7% · 부산시 환원 213,541,477원(2.1억) · 사업 손익 +7.5억. 구조 확정이 200(409 `ISSUE_GATE_FAILED` 가 아님).
- 안 되면: 구조 확정 단추가 `/issue/structure` 에 있으면 그 화면으로 이어 찍는다(#4 끝 2초).

### T3 → #5 증권신고서 (R1, T2 다음)

- 화면: 콘솔 `/issue/filing`, 계정 `issuer`(또는 `operator`).
- 클릭 순서: 열기 → "초안 만들기"(STAR Agent) → 끝날 때까지 기다림(영상에서는 잘라 냄) → 첫 장 2.5초 정지(투자위험 요약 42.8% · 65.1%) → 발행인(SPC) 개요 · 재무제표 표로 스크롤 → 3초 정지.
- 허용 쓰기: `POST /events/{id}/filing/draft` 1회.
- 확인: 응답 `agent.source`(live · cache · fallback → 꼬리표), 첫 장에 42.8% · 65.1%, `annex.virtual: true` 와 가상 고지, `GET /events/{id}/filing/checks` 필수 점검 모두 통과(T4 의 제출 조건).
- 안 되면: 실패하면 한 번만 더(메인 세션 확인 뒤). fallback 이면 꼬리표 "AI 대체 응답". 재무제표 표가 없으면 대본 #5 둘째 문장을 뺀다.

### T4 → #6 앞부분 광고 심사 (R1, T3 다음)

- 화면: 콘솔 `/issue/ad-review`, 계정 `issuer`.
- 클릭 순서: 열기 → 홍보 문구 심사(시드 PRM-031 · 032 · 033) → 분류 결과 목록 3초 정지 → PRM-033 의 필수 고지(42.8% · 65.1%)에 커서 → "광고 심사로 보내기".
- 허용 쓰기: `POST /events/{id}/promos/review`(본문 `{ "codes": ["PRM-031","PRM-032","PRM-033"] }`, 1회) · `POST /events/{id}/ads/submit`. 즉석 문구(`POST /promos`)는 쓰지 않는다.
- 확인: PRM-031 행사 홍보, PRM-032 반려, PRM-033 투자 광고 · 준법 심사(api.md §0.13). 반려 문구는 화면에만 두고 자막 · 내레이션에 옮기지 않는다.
- 안 되면: 분류가 다르게 나오면(LLM 이 더 엄하게) 그 결과를 그대로 쓰고 대본 #6 첫 문장을 화면에 맞춰 고친다. 제출이 409 `FILING_INCOMPLETE` 면 멈추고 보고.

### T5 → #6 뒷부분 승인 (R1, T4 다음)

- 화면: 콘솔 `/issue/approval`, 계정 `broker`(Checker).
- 클릭 순서: 열기 → 1.5초 → "승인" → 확인 창이 있으면 확인 → 승인 기록 2초 정지.
- 허용 쓰기: `POST /events/{id}/approve`.
- 확인: `approval.makerId` ≠ `checkerId`, 상태 승인.

### T6 → #7 투자자 앱 (R2 리셋 직후)

- 화면: 투자자 앱 `/` → `/events/BRF-27`, 계정 `investor-b`(청약 시트가 B 로 안 열리면 `investor-a`).
- 클릭 순서: 홈 2초 정지(첫 카드 BRF-27 "모집 중 · 모집률 가상 62%", 둘째 BIFF-27 오픈 예정) → 카드 누름 → 첫 칸 4초 정지(원금 비보장 · 42.8% · 65.1% · 후순위 8.3억 "보증 아님") → Baseline/Upside 블록까지 스크롤 → 2.5초 정지 → "청약하기" → 청약 시트 2초 정지(제출하지 않음).
- 허용 쓰기: 없음.
- 확인: 화면 어디에도 STAR Score 가 없음(D-25), 바닥 고지 줄, 행사 이미지 아래 "예시 이미지 · AI 생성".
- 덤(대본 밖, 시간 나면): 같은 화면의 "예매하기" 시트(업그레이드권 8만 원 = Upside, 기본 입장권 = Baseline · SPC 와 무관). 2안 · 3안이나 데모데이 판에서 쓴다.

### T7 배정 (R2, 대본에 넣지 않는 준비 테이크)

- 화면: 콘솔 `/operate/subscription`. 계정 `broker` → "배정 요청"(Maker), 새 컨텍스트 `trustee` → "배정 승인"(Checker).
- 허용 쓰기: `POST /events/{id}/allocation/request` · `POST /events/{id}/allocation/approve`.
- 확인: 비율 76.9%, 투자자 A 65주 → 50주 · 50만 원(환급 15만 원). 녹화는 해 두되 영상에는 시간이 남을 때만 1~2초.

### T8 → #8 발행 · 배정 전송 · Hook 거부 (R2, T7 다음, 여기서부터 T12 까지 끊지 않음)

- 화면: 콘솔 STAR Launch `/issue/launch`, 계정 `operator`. 이어서 Solana Explorer 거래 화면(헤드리스, 같은 녹화 안에서 새 탭 대신 같은 창으로 열어도 됨).
- 클릭 순서: 열기 → "발행" → 결과 3초 정지(mint 주소 · 공급량 160,000 · 확장 넷 · 서명, "시연 준비: investor-x 준비됨") → "배정분 전송" → 투자자 A 줄 성공(KYC · 50주) 2초 → issuer → investor-x 10주 보내기 → 거부 카드 4초 정지 → 거부 카드의 탐색기 링크 → `https://explorer.solana.com/tx/<거부 서명>?cluster=devnet` 에서 Failed 와 로그 줄이 보일 때까지 기다림(약 12초, 영상에서는 잘라 냄) → 로그 줄로 스크롤 → 3.5초 정지.
- 허용 쓰기: `POST /events/{id}/issue` · `POST /events/{id}/allocation/deliver` · `POST /events/{id}/chain/transfers`(본문 `{ "from": "issuer", "to": "investor-x", "amount": 10 }`).
- 확인(쓰기 전에 멈출 조건): 응답 `source: "live"`. 거부 응답 `error.layer: "hook"` · `code: "RECIPIENT_NOT_WHITELISTED"` · 6001(0x1771). `layer: "token-2022"`(동결 17)이 나오면 이 테이크는 쓰지 않고 멈춘다(시연 준비 실패, `prepare.status` 확인). RPC 로 세 서명 finalized, 거부 서명 로그에 `BUSTAR_HOOK_REJECT code=RECIPIENT_NOT_WHITELISTED`.
- 기록해 둘 것: mint 주소, 발행 서명, 배정 전송 서명, 거부 서명(T12 지시서에 앞 6자를 적어 사용자에게 보낸다).
- 안 되면: 라이브가 막히면 `replayScene` 으로 다시(꼬리표 "사전 실행 · 기록 시각"), 대본 #8 은 그대로.

### T9 → #9 판매 · 공시 (R2, T8 다음)

- 화면: 콘솔 `/operate/sales`, 계정 `operator`. 이어서 투자자 앱 `/events/BRF-27` 판매율 막대(앱 쪽은 판매 4차 뒤 한 번만 찍어도 됨).
- 클릭 순서: 열기 → "가상 판매 배치"를 한 번씩 누르며 사이에 2초 정지: 1차(D-30) 29.75% → 2차(D-14) 55.25% → 3차(D-7) 72.25% → 4차(D-DAY) 85% → 3초 정지. 앱 막대 2초.
- 허용 쓰기: `POST /events/{id}/sales/batch`(필요한 만큼, 최대 4회).
- 확인: 판 매수 14,875 · 27,625 · 36,125 · 42,500장 / 50,000장, 막대 위 두 기준선 42.8 · 65.1. 전이에 판매 배치가 함께 기록돼 이미 1~2차가 들어가 있으면 남은 배치만 누르고 대본 #9 둘째 문장은 그대로.

### T10 → #10 · #11 정산 · 분배 · 소각 (R2, T9 다음)

- 화면: 콘솔 `/operate/settlement`, 계정 `operator`.
- 클릭 순서: 열기 → "정산" → 워터폴 6단계 4초 정지 → "분배" → 분배 결과 3초 정지(vKRW 분배 서명 · 체인 밖 지급 기록 금융사 · 운영사 · 부산시) → "종료(소각)" → 공급량 0 표시 3초 정지.
- 허용 쓰기: `POST /events/{id}/settle` · `POST /events/{id}/distribute` · `POST /events/{id}/close`.
- 확인: 워터폴 금액(관객 원금 1,600,000,000 · 금융사 원금 832,000,000 · 운영사 74,564,772 · 관객 목표 240,000,000 · 금융사 목표 208,000,000 · 부산 축제기금 111,541,477), 관객 1주 11,848원, RPC `getTokenSupply`(mint) = "0", 분배 · 소각 서명 finalized.
- 기록해 둘 것: 분배 서명, 발행인 잔량 부분 소각 서명, 전량 소각 서명(맨 위 줄이 될 서명). 끝나면 곧바로 메인 세션에 "T12 지금" 알림.

### T11 (덤) Explorer mint 화면

- `https://explorer.solana.com/address/<mint>?cluster=devnet`: 공급량 0 · 확장 넷. 대본에는 없고, #11 이 화면 문제로 약하면 2초 끼워 넣는다.

### T12 → #12 Solscan 운영 지갑 기록 (R2, T10 직후, 사용자 녹화)

**사용자에게 보낼 촬영 지시서**

- 언제: T10 이 끝났다는 알림을 받은 뒤 가능한 빨리. 그 뒤 체인 작업이 없으면 나중에 찍어도 맨 위 줄은 같다.
- 브라우저: 데스크톱 Chrome, 창 1920×1080(또는 전체 화면), 확대 100%, 로그인 · 지갑 연결 없이. 북마크 바 · 확장 아이콘 · 다른 탭이 안 보이게.
- 주소: `https://solscan.io/account/3FPa6eidnYAjtFc3um6MK1aBiFYBX1isudtg3Jc2UjL8?cluster=devnet` (화면에 Devnet 표시가 보여야 한다).
- 순서(15~20초, OS 화면 녹화 30fps 이상): 녹화 시작 → 페이지가 뜬 채 3초 → 새로 고침(F5) → 거래 목록이 다시 뜨면 3초 정지(맨 위 Burn 줄) → 맨 위 서명 위에 마우스 1초 → 휠로 천천히 아래로 6~8줄(분배 · 소각 · Fail 줄 · 전송 · KYC · 발행) → Fail 줄에서 3초 정지 → 녹화 끝.
- 확인: 맨 위 서명 앞 6자가 알려 준 소각 서명 앞 6자와 같은지, Fail 줄 서명 앞 6자가 알려 준 거부 서명과 같은지.
- 보낼 곳: NAS `bustar/video/bustar-demo/` 아래 `solscan-account.mp4`(또는 받은 경로를 메인 세션에 알림).
- 덤: 같은 방식으로 `https://solscan.io/tx/<소각 서명>?cluster=devnet` 5초(맨 위 줄이 바뀌었을 때 대신 쓴다).

**대안(Solscan 이 느리거나 막힐 때, 내가 헤드리스로 녹화)**

- 계정: `https://explorer.solana.com/address/3FPa6eidnYAjtFc3um6MK1aBiFYBX1isudtg3Jc2UjL8?cluster=devnet` → Transaction History 목록 위 "Refresh" 클릭 → 맨 위 "Token-2022 Program: Burn Checked" 줄 3초 → 아래로 Failed 줄까지 스크롤 → 3초.
- 거래: `https://explorer.solana.com/tx/<서명>?cluster=devnet`.
- Solscan 은 헤드리스에서 Cloudflare 확인 화면(403)으로 막힌다(12-07 확인). 봇 확인을 피해 가는 설정은 쓰지 않는다.
- 대안을 쓰면 꼬리표 "Solana Explorer(devnet)", 대본 #12 는 "(대안)" 문장으로 생성.

### T13 → #13 내 투자 (R2, T10 다음)

- 화면: 투자자 앱 `/portfolio`, 계정 `investor-a`.
- 클릭 순서: 열기 → BRF-27 보유 카드 3초 정지 → 받은 금액 · 수익률 줄에 커서 → 부산 환원 · BRF-28 칸까지 스크롤 → 2초 정지. 분배 서명 탐색기 링크가 있으면 누르지 않고 커서만.
- 허용 쓰기: 없음.
- 확인: `GET /me/portfolio` 의 `basis: "settled"`, 50주 · 592,400원 · +18.5%, `cityReturn.total` 213,541,477, `nextRound.displayOnly: true`, "축제 1회차 정산 기준 · 연환산 아님" 문구.

### 그림 재료 → #0 · #14 (녹화 없음)

- 낮(Baseline): `frontend/apps/web/public/media/events/brf-27/day.jpg`(1600×900), 원본 `docs/research/brf/_orig/codex-tui-v2-day.png`(1774×887)이 있으면 그쪽을 `assets/` 로 복사해 쓴다.
- 밤(Upside): `brf-27/hero.jpg`(1600×900), 원본 `_orig/codex-tui-v2-night.png`.
- 둘 다 "예시 이미지 · AI 생성"(credits.md). 2016 실제 사진은 쓰지 않는다.

## 4. 있어야 할 화면 · 상태 (T0 에서 확인, 없으면 메인 세션에 보고)

| 장면 | 필요한 것 | 근거 | 지금 판단 |
|---|---|---|---|
| #1 | 등록 화면에서 BRF-27 입력 보기(새 입력 없이) · Baseline/Upside 구분 표시 | requirements S1 | 구분 표시는 v7 새 기능 |
| #2~#4 | 프리셋 전환(기본 · 보수 · 낙관) 단추와 게이트 카드, 판매율 슬라이더 85% 결과 칸 | S2, api §0.6 · §0.7 | v7 새 기능(72 → 78 토글 대체) |
| #5 | 신고서 첫 장 42.8% · 65.1%, 가상 발행인 재무제표 표 | S3, D-38, api §0.12 | v7 새 기능 |
| #6 | 광고 심사 화면의 BRF-27 시드 문구 3분류와 PRM-033 필수 고지 | S4, api §0.13 | 화면은 있음, 문구는 v7 |
| #7 | 앱 홈 첫 카드 BRF-27(청약하기 · 예매하기), 종목 첫 칸 위험 블록, Baseline/Upside 블록, STAR Score 없음 | S6, 덱 10 | v7 새 화면 |
| #8 | STAR Launch 160,000 발행 · "시연 준비(investor-x)" · 배정분 전송 · 거부 카드(층 · 코드 · 서명 · 탐색기 링크) | S7, api §5.4 | 4만 주 판은 있음, 16만 주 · 시연 준비 표시는 확인 필요 |
| #9 | 판매율 막대 위 두 기준선(콘솔 · 앱) | S8 | v2 는 선 하나, v7 새 기능 |
| #10 · #11 | 워터폴 6단계 표, 분배(vKRW + 체인 밖 지급 기록), 종료(소각) 공급량 0 | S9, api §0.9 | v7 새 기능(6단계) |
| #12 | 사용자 Solscan 녹화 또는 Explorer 헤드리스 | 사용자 요청 12-07 | Solscan 헤드리스 불가(403) |
| #13 | 내 투자 보유 카드: 받은 금액 · 연환산 아님 · 부산 환원 · BRF-28 우선 청약권(표시만) | S9 web, api §0.11 | v7 새 기능 |
| 전체 | S0 바닥글 "예시 · 주최 측과 협의된 상품 아님", 이미지 출처 줄 | S0, api §0.15 | v7 새 표시 |

## 5. 녹화가 끝나면

- 테이크마다 `rec/v7/<테이크>/` 에 mp4 · `events.json` · API · 체인 JSON 이 있는지, 프레임에 비밀값이 없는지 확인한다.
- 실제로 나온 서명 · 주소 · 숫자를 `SCRIPT-v7.md` 증거 칸과 맞춰 보고, 다른 것은 대본을 화면에 맞춰 고친 뒤 내레이션을 만든다(장 단위 3회).
- R2 앞뒤 잔액 차이(쓴 SOL), 다시 찍은 횟수, 사전 실행으로 바꾼 장면을 보고에 적는다.
