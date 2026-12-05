# BUSTAR 디자인 정본 (design.md)

갱신: 2026-12-06 (2차) — **투자자 M4(D-30 · D-31)** · api.md §5.3 구현판 짝(오류 코드 · 상태 코드 · 이름 가림): 7.6 투자자 계정 · 지갑 · 청약 컴포넌트(`StepList` · `WalletCard` · `CustodialWalletNotice` · `HoldingRow` · `VkrwBalance` · `SignatureLine` · `KycBadge` · `KycStatus` · `SubscriptionForm` · `SubscriptionSheet` · `SubscriptionCard` · `ShareLinkCard` · `TransferForm` · `TransferSheet` · `GoogleSignInSlot` · `AuthDivider` · `DemoAccountList`), 화면 명세 12.8~12.14(Google 로그인 · 첫 지갑 · KYC · 청약 → 배정 · 내 지갑 · 보내기 · 내 투자 · 예매 · 공유 링크 · 콘솔 KYC · 배정), 용어 · 고지 · 체인 · 터치 예외(Google 단추), 7.6 → 7.7. 이전: 2026-12-06 — M2 · M3 묶음을 api.md 응답 꼴에 맞춰 속성 더함(Checklist · Diff · AdReviewItem · ApprovalItem · TxSignature), `FlagBadge fallback`(대체 응답), M4 최소 — `SellThroughChart`(판매율 시계열 · 기준선) · `SettlementSummary`(정산 → 분배 → 소각) · `VirtualCurrencyNotice`(가상 원화 vKRW), 화면 명세 12.5~12.7(S3~S5 · S8 · S9). 이전: 2026-12-05 — D-24(승인 전 위험 숫자 → "증권신고서와 함께 공시") · D-25(STAR Score 는 투자자 앱에 없음) 반영, 체인 거부 두 겹 표시 · 사전 실행(replay) 표시, 라우터 링크 주입(`UIProvider`), 백오피스 토스트 자리, 지표 점수 내림 표시. 이전: 2026-12-03 최초 작성(피치덱 v2 기준). 작성: bustar-designer

> 색 · 글자 · 간격 · 컴포넌트 · 움직임 · 문구 · 접근성의 기준은 이 문서 하나다. 컴포넌트 라이브러리 `@bustar/ui`(`frontend/packages/ui`)와 갤러리(https://bustar-design.carl-lee.dev, `frontend/apps/design`)는 이 문서의 예시이고, 둘이 다르면 이 문서가 맞다.
> 상품의 사실(용어 · 상태 · 수치)은 `docs/concept.md`, 폴더 · 주소는 `docs/architecture.md`, 일정 · 범위는 `pmo/` 를 따른다.

## 0. 지위와 고치는 법

1. **정본을 먼저 고친다.** 이 문서에 없는 값 · 컴포넌트를 라이브러리에 먼저 만들지 않는다.
2. 고친 날짜 · 이유 · 영향 화면을 맨 끝 **「15. 변경 기록」**에 적는다.
3. 토큰을 바꿨다면 「14. 토큰 정본」 블록을 `frontend/packages/ui/src/tokens.css` 에 **글자 그대로** 옮긴다. `npm run typecheck -w packages/ui` 가 두 곳을 대조해 다르면 실패한다.
4. 그다음 `@bustar/ui` 컴포넌트와 갤러리를 맞춘다.
5. 공개 API(속성 이름 · 컴포넌트 제거)를 바꾸면 bustar-frontend 에 알린다.

표기: **[확정]** 사용자 · pmo 결정이 있는 것 / **[기본안]** 디자이너가 정했고 되돌리기 쉬운 것 / **[다음 판]** 아직 없는 것.

## 1. 컨셉 — 무대와 금융

"부산의 무대를 금융으로, 투자자를 관객으로." 한 화면 안에 **행사의 설렘**(장면 · 라인업 · 판매율)과 **금융의 단정함**(원금 비보장 · 공시 · 손실 시작점)이 같이 있다. 둘이 부딪히지 않게 하는 방법은 하나다.

- **설렘은 행사 정보에, 단정함은 숫자와 고지에.** 장면 색 · 무늬 · 큰 제목은 행사를 말할 때만 쓰고, 금액 · 비율 · 위험은 무채색 숫자 칸과 고지 상자로 말한다. 핑크는 둘 사이의 "다음 행동" 하나만 가리킨다.
- **덱과 한 제품처럼.** 덱 v2 의 검정 바탕 · 패널 단계 · 핑크 · Pretendard · 화면 예시 ①② 의 배치를 그대로 가져온다. 덱의 뿌연 배경 빛(radial gradient) · 그라데이션 카드 · 10px 회색 고지는 가져오지 않는다.

두 앱의 성격 차이:

| | 투자자 앱 `apps/web` (모바일 웹뷰) | 백오피스 `apps/admin` (발행 콘솔 · STAR Stage · 운영) |
|---|---|---|
| 비유 | 행사 랜딩 페이지 | 단정한 업무 화면 |
| 한 화면 | 종목 하나, 위에서 아래로 한 이야기 | 표 · 목록 · 점수판을 나란히 |
| 본문 | 16px · 줄 간격 1.6 | 14px · 줄 간격 1.55 |
| 장면 색 · 무늬 | 카드 · 히어로의 자리 표시 그림 | 목록의 점 하나 |
| 핑크 | 하단 고정 "청약하기", 모집중 배지 | 현재 메뉴, 다음 단계 단추 하나 |
| 고지 | 첫 화면 안 + 청약 단추 바로 위 + 바닥글 | 바닥글 + 승인 · 발행 확인 창 |
| STAR Score | **보이지 않는다**(점수 · 판정 · 지표 모두, D-25) | 점수판 · 10지표 · 판정 배지 |
| 위험 숫자 | 승인 전 = "증권신고서와 함께 공시", 승인 뒤 = 숫자(D-24) | 늘 숫자(내부 판단용) |
| 토스트 | 아래 가운데, 내용 폭(480px) | 오른쪽 아래, 최대 400px |
| 움직임 | 겹 층(시트) 열림 · 값 변화 | 값 변화만 |
| 로그인 | **Google 로 로그인**(Google 이 그린 공식 단추) + 데모 투자자 목록(D-31 · D-26), 첫 로그인에 수탁형 지갑 | 데모 계정 고르기(D-26) |

## 2. 디자인 원칙

각 원칙은 "이렇게 한다 · 하지 않는다 · 예"로 판단한다.

**① 위험은 수익보다 먼저, 같은 크기로.**
- 한다: 원금 비보장 · 손실 시작 판매율 · 손익분기를 수익 숫자와 **같은 컴포넌트 · 같은 크기**로 나란히, 투자자 앱에서는 첫 화면 안에 둔다.
- 하지 않는다: 수익률만 크게, 고지는 작은 회색 글씨로 바닥에. 고지를 접어 두기(첫 줄은 항상 보인다).
- 예: 덱 04② 의 10.5px 회색 고지 → `Alert variant="regulatory"`(제목 16px · 본문 14px · 진한 글자). 종목 페이지의 `StatTile` "손익분기 65.3%" · "원금 손실 시작 37.5% 미만"(`tone="risk"`).

**② 숫자가 주인공, 장식은 조연.**
- 한다: 금액 · 비율은 고정폭 숫자(`tabular-nums`), 단위는 한 단계 작게, 표의 숫자 칸은 오른쪽 정렬.
- 하지 않는다: 숫자에 그라데이션 · 반짝임 · 카운트업 · 폭죽, 큰 초록 %.
- 예: `StatTile value="65.3" unit="%"`, 표 `TD numeric`.

**③ 색만으로 말하지 않는다.**
- 한다: 상태 = 색 + 아이콘 + 글자. 기준선 = 선 + 범례 글자(이름과 값). 현재 메뉴 = 바탕 + 굵기 + 표시선.
- 하지 않는다: 손익에 빨강 · 초록을 쓰기. 국내 시세 관습(빨강 = 상승)과 반대로 읽힌다. 손익은 부호(+ / −)와 글자로 쓰고, 위험색은 "원금 손실"이라는 **위험 상태**에만 쓴다.
- 예: 판매율 민감도 표의 −12.5% 칸 = 숫자 + `Badge tone="danger"` "원금 손실".

**④ 핑크는 행동과 지금 위치에만.**
- 한다: 화면당 채움 단추(primary)는 하나, 현재 메뉴 · 선택 탭 · 초점선 · 진행 막대 · 점수 숫자.
- 하지 않는다: 카드 · 섹션 바탕을 핑크로, 긴 본문 · 장식 선에 핑크, 흰 글자를 `#fc2088` 위에(3.68:1 — 채움은 `accent-fill #d6136f`).

**⑤ 가짜는 가짜로 보이게.**
- 한다: 가상 데이터 · 모의 연동 · AI 초안 · 캐시 응답 · 사전 실행을 `FlagBadge` 와 `DataNotice` 로 늘 보인다. 행사 이미지는 장면 무늬 + 이니셜 자리 표시(`EventCover`).
- 하지 않는다: 실제 행사 사진 · 로고 · 실존 아티스트 이름, 실제 기관과 연결된 것처럼 보이는 문구("DART 제출 완료"), 지어낸 후기 · 투자자 수.
- 예: "DART 제출" 옆 `FlagBadge kind="mock"`, 실제 행사명은 "예시" 꼬리표(불꽃축제 · BIFF).

**⑥ AI 가 쓰고 사람이 승인한다.**
- 한다: AI 가 쓴 문단 · 분류 · 근거 옆에 `FlagBadge kind="ai-draft"`. 승인 전/후 상태를 글자로, 승인 단추에는 승인하는 역할(Checker)을 적는다.
- 하지 않는다: AI 결과를 확정된 사실처럼 같은 모양으로 섞기, 점수 · 수치를 AI 가 만든 것처럼 보이기(점수는 룰 엔진 값).

**⑦ 체인은 증거로 보인다.**
- 한다: 서명 · 탐색기 링크 · 네트워크(devnet) · 실패 사유까지. **실패도 성공과 같은 모양으로 남긴다**(Transfer Hook 거부가 데모의 중심).
- 하지 않는다: "블록체인에 안전하게 기록" 같은 말로 대신하기, 실패를 토스트로만 띄우고 지우기.

**⑧ 단정하게 — AI 같은 장식 버릇 금지.**
- 하지 않는다: 뿌연 그라데이션, 왼쪽 굵은 테두리 카드, 이모지 아이콘, 의미 없는 유리 효과(backdrop-blur — 토큰에서 지웠다), 카드마다 그림자.
- 한다: 바탕 단계(bg → surface → surface-2)로 층을 나누고, 강조 카드는 1px 전체 테두리.

## 3. 색

### 3.1 테마 결정 — 두 앱 모두 다크 [기본안]

**결정:** 투자자 앱도 백오피스와 같이 다크를 기본으로 한다. 라이트 값은 예비로 토큰에 함께 둔다.

**이유**
1. **덱과 한 제품.** 덱 04①(발행 콘솔) · 04②(투자자 앱 · 홍보 센터) 화면 예시가 모두 다크이고, 심사위원은 덱 → 라이브 화면을 연달아 본다.
2. **브랜드 핑크의 대비.** `#fc2088` 은 어두운 바탕에서만 글자 기준(4.5:1)을 넘는다 — `#0b0b0d` 위 5.34:1, 흰 바탕 위 3.68:1. 라이트로 가면 핑크 글자를 `#c2116a` 로 어둡게 바꿔야 해 덱의 색과 달라진다.
3. **행사의 분위기.** 여름 밤 해변 페스티벌 · 공연이 첫 사례이고, OLED 휴대폰에서 어두운 바탕이 눈부심이 적다.
4. **웹뷰 가독성 위험은 규칙으로 줄인다.** 한낮 야외 · 긴 글에서 다크가 불리할 수 있어서: 본문을 순백이 아닌 `fg-body #c9c9d2`(11.96:1)로, 본문 16px · 줄 간격 1.6, 고지는 가장 진한 글자 `fg`, 얇은 굵기(300 이하) 금지, 입력 테두리 3:1 이상.

**되돌리는 법:** 모든 컴포넌트는 의미 토큰(`--bx-bg`, `--bx-fg` …)만 쓴다. `<html data-theme="light">` 한 줄로 라이트 값(아래 대비 표 통과)으로 바뀐다. 호스트 앱이 라이트 전용으로 정해지면 투자자 앱만 라이트로 돌리고 이 절과 변경 기록을 고친다.

### 3.2 중립 단계

바탕에서 위로 갈수록 밝아진다. 층은 그림자가 아니라 이 단계로 나눈다.

| 토큰 | 다크 | 라이트(예비) | 쓰임 |
|---|---|---|---|
| `bg` | `#0b0b0d` | `#f5f5f7` | 화면 바탕, 머리말 · 하단 탭 · 사이드바 바탕, diff 바탕 |
| `surface` | `#141418` | `#ffffff` | 카드 · 패널 · 확인 창 · 시트 |
| `surface-2` | `#1b1b21` | `#f0f0f3` | 카드 안 칸(숫자 칸 · 입력 · 서명 칸), 규제 고지 바탕 |
| `surface-3` | `#26262e` | `#e3e3e9` | 막대 트랙, 눌림 · hover, 중립 배지 |
| `line` | `#2a2a33` | `#e2e2e8` | 구분선(장식). 정보 전달 금지 |
| `line-strong` | `#6e6e7a` | `#85858f` | 입력 · 보조 단추 · 체크 · 토글의 경계(3:1 이상) |
| `fg` | `#f4f4f6` | `#131316` | 제목 · 숫자 · 고지 · 입력 값 |
| `fg-body` | `#c9c9d2` | `#33333b` | 본문 |
| `fg-muted` | `#9a9aa6` | `#5e5e69` | 라벨 · 보조 · 출처 · 가상 데이터 바닥글 |
| `fg-disabled` | `#5d5d68` | `#a3a3ad` | 비활성 글자만(정보 전달 금지) |
| `scrim` | 검정 64% | 검정 48% | 확인 창 · 시트 뒤 막 |

덱과의 차이: 덱의 `--dim #5d5d68` 은 "화면 예시 · 가상 데이터" 바닥글에 쓰였지만 3.03:1 로 글자 기준 미달이다. 여기서는 `fg-disabled` 로만 두고, 가상 데이터 표시는 `fg-muted`(7.07:1)로 올린다.

### 3.3 포인트(핑크)와 역할

| 토큰 | 다크 | 라이트 | 역할 |
|---|---|---|---|
| `accent` | `#fc2088` | `#c2116a` | 강조 글자 · 점수 숫자 · 진행 막대 채움 · 초점선 · 현재 위치 표시선 |
| `accent-fill` | `#d6136f` | `#d6136f` | 채움 단추 · 선택된 알약 탭 · 모집중 배지 바탕(흰 글자 5.02:1) |
| `accent-fill-hover` | `#b80f5f` | `#b80f5f` | 채움 단추 눌림 · hover |
| `accent-text` | `#ff5aa8` | `#b00e5b` | 연한 핑크 바탕 위 글자(accent 배지 · 선택 메뉴) |
| `accent-soft` | 핑크 14% | 핑크 12% | 선택 메뉴 · 강조 행 바탕 |
| `on-accent` | `#ffffff` | `#ffffff` | 채움 위 글자 |
| `focus` | `#fc2088` | `#c2116a` | 키보드 초점선(2px, 2px 띄움) |

- 핑크를 쓰지 않는 곳: 카드 · 섹션 · 머리말 바탕, 긴 본문, 장식 선, 그라데이션, 손익 숫자.
- 화면당 `primary` 단추는 하나. 나란한 두 행동은 `primary` + `secondary`.

### 3.4 의미색

| 토큰 | 다크 | 라이트 | 뜻 | 함께 쓰는 아이콘 · 글자 |
|---|---|---|---|---|
| `success` | `#3ddc84` | `#0b6e3d` | 끝남 · 일치 · 승인 · 체인 성공 | CheckCircle2 · "작성완료" "승인" "성공" "일치" |
| `warning` | `#ffb84d` | `#8f5200` | 사람 확인 필요 · 대기 · 약한 지표 · 대체 기록 | AlertTriangle / Clock / History · "확인필요" "Checker 대기" "대체 기록" |
| `danger` | `#ff5d6c` | `#bf2133` | 누락 · 반려 · 실패 · 원금 손실 | XCircle / AlertOctagon · "누락" "반려" "실패" "원금 손실" |
| `*-soft` | 각 색 14% | 10~12% | 배지 · 알림 바탕 | — |

- 정보(info)는 따로 색을 두지 않는다. 중립(`surface-2` + `line-strong` + Info 아이콘)으로 쓴다.
- 손익 숫자에 `success` · `danger` 를 쓰지 않는다(원칙 ③). `danger` 는 "원금 손실"이라는 위험 상태에만.

### 3.5 3 Scenes 색

| 장면 | 토큰 | 다크 | 라이트 | 뜻 | 무늬(`EventCover`) |
|---|---|---|---|---|---|
| FESTIVAL | `scene-festival` | `#ff8a5b` | `#b9471a` | 노을 · 해변 | 파도 줄 + 달 |
| STAGE | `scene-stage` | `#5ea2ff` | `#2b67cc` | 무대 조명 | 조명 줄기 + 무대 바닥 |
| POP-UP | `scene-popup` | `#3cd3c8` | `#0a7a74` | 바다 · 창고 | 블록 격자 |

- 쓰는 곳: `SceneBadge` 의 점, `EventCover` 무늬 **두 곳만**. 장면의 본체는 이름(FESTIVAL · STAGE · POP-UP)이다.
- 쓰지 않는 곳: 글자색 · 단추 · 상태 · 차트 계열색.
- 핑크(330°) · 의미색(위험 355° · 경고 36° · 성공 147°) · 솔라나(보라 266° · 초록 153°)와 색상이 겹치지 않게 골랐다(노을 18°는 경고와 가깝지만 모양 — 알약 배지의 점 — 이 달라 섞이지 않는다).

### 3.6 솔라나 색

| 토큰 | 다크 | 라이트 | 쓰임 |
|---|---|---|---|
| `sol-purple` | `#9945ff` | `#7a2fe0` | 네트워크 표시 점(그림 · 큰 글자만 — 다크에서 작은 글자 4.35:1 미달) |
| `sol-purple-text` | `#b48aff` | `#7a2fe0` | 탐색기 링크 글자 |
| `sol-green` | `#14f195` | `#087a49` | 네트워크 표시 점 |

- **체인 표시에만** 쓴다(`NetworkTag` · `ExplorerLink`). 체인 상태(성공 · 실패)는 의미색으로 쓴다 — 솔라나 초록을 "성공"으로 쓰지 않는다.

### 3.7 대비 계산 표

WCAG 2.x 상대 휘도 식으로 계산했다(`python3 -I`, 반투명 바탕은 아래 층과 섞은 색으로 계산). 기준: 글자 4.5:1, 큰 글자(24px · 굵은 19px 이상) · 아이콘 · 컨트롤 경계 · 그래픽 3:1. 갤러리 「토큰」 쪽은 같은 식으로 지금 테마의 값을 다시 계산해 보인다.

| 쓰임 | 앞(글자 · 선) | 바탕 | 다크 | 라이트(예비) | 기준 |
|---|---|---|---|---|---|
| 제목 · 숫자 · 고지 | `fg` | `bg` | 17.90 ✓ | 17.03 ✓ | 4.5:1 글자 |
| 제목 · 숫자 (카드) | `fg` | `surface` | 16.73 ✓ | 18.54 ✓ | 4.5:1 글자 |
| 제목 · 숫자 (카드 안 칸 · 입력) | `fg` | `surface-2` | 15.60 ✓ | 16.30 ✓ | 4.5:1 글자 |
| 선택된 칸 · 보조 버튼 hover | `fg` | `surface-3` | 13.66 ✓ | 14.51 ✓ | 4.5:1 글자 |
| 본문 | `fg-body` | `bg` | 11.96 ✓ | 11.50 ✓ | 4.5:1 글자 |
| 본문 (카드) | `fg-body` | `surface` | 11.17 ✓ | 12.52 ✓ | 4.5:1 글자 |
| 본문 (카드 안 칸) | `fg-body` | `surface-2` | 10.42 ✓ | 11.01 ✓ | 4.5:1 글자 |
| 보조 글자 · DataNotice | `fg-muted` | `bg` | 7.07 ✓ | 5.88 ✓ | 4.5:1 글자 |
| 보조 글자 (카드) | `fg-muted` | `surface` | 6.60 ✓ | 6.40 ✓ | 4.5:1 글자 |
| 보조 글자 (카드 안 칸) | `fg-muted` | `surface-2` | 6.16 ✓ | 5.63 ✓ | 4.5:1 글자 |
| 꺼진 토글 손잡이 · 배지 | `fg-muted` | `surface-3` | 5.39 ✓ | 5.01 ✓ | 4.5:1 글자 |
| 비활성 글자 — 정보 전달 금지 | `fg-disabled` | `bg` | 3.03 | 2.30 | 장식(기준 없음) |
| 포인트 글자 · 점수 숫자 | `accent` | `bg` | 5.34 ✓ | 5.38 ✓ | 4.5:1 글자 |
| 포인트 글자 (카드) | `accent` | `surface` | 4.99 ✓ | 5.86 ✓ | 4.5:1 글자 |
| 점수 숫자 (카드 안 칸) | `accent` | `surface-2` | 4.65 ✓ | 5.15 ✓ | 4.5:1 글자 |
| 포인트 보조 글자 | `accent-text` | `bg` | 6.82 ✓ | 6.30 ✓ | 4.5:1 글자 |
| accent 배지 · 선택 메뉴 글자 | `accent-text` | `accent-soft 위(surface)` | 5.64 ✓ | 5.59 ✓ | 4.5:1 글자 |
| 주 버튼 · 선택 탭 · 모집중 배지 | `on-accent` | `accent-fill` | 5.02 ✓ | 5.02 ✓ | 4.5:1 글자 |
| 주 버튼 눌림 | `on-accent` | `accent-fill-hover` | 6.42 ✓ | 6.42 ✓ | 4.5:1 글자 |
| (금지 예) 흰 글자 / accent 원색 | `on-accent` | `accent` | **3.68 ✗** | 5.86 ✓ | 4.5:1 글자 |
| 초점선 · 선택 표시선 | `accent` | `bg` | 5.34 ✓ | 5.38 ✓ | 3.0:1 큰 글자 · 그림 |
| 초점선 (카드) | `accent` | `surface` | 4.99 ✓ | 5.86 ✓ | 3.0:1 큰 글자 · 그림 |
| 진행 · 점수 막대 / 트랙 | `accent` | `surface-3` | 4.07 ✓ | 4.59 ✓ | 3.0:1 큰 글자 · 그림 |
| 입력 · 컨트롤 테두리 | `line-strong` | `bg` | 3.91 ✓ | 3.35 ✓ | 3.0:1 큰 글자 · 그림 |
| 입력 · 컨트롤 테두리 (카드) | `line-strong` | `surface` | 3.65 ✓ | 3.65 ✓ | 3.0:1 큰 글자 · 그림 |
| 입력 테두리 / 입력 바탕 | `line-strong` | `surface-2` | 3.41 ✓ | 3.21 ✓ | 3.0:1 큰 글자 · 그림 |
| 구분선(장식) — 정보 전달 금지 | `line` | `surface` | 1.29 | 1.29 | 장식(기준 없음) |
| 성공 글자 | `success` | `bg` | 11.02 ✓ | 5.82 ✓ | 4.5:1 글자 |
| 성공 글자 (서명 칸) | `success` | `surface-2` | 9.60 ✓ | 5.57 ✓ | 4.5:1 글자 |
| 성공 배지 | `success` | `success-soft 위(surface)` | 7.87 ✓ | 5.32 ✓ | 4.5:1 글자 |
| diff 추가 줄 | `success` | `success-soft 위(bg)` | 8.73 ✓ | 4.91 ✓ | 4.5:1 글자 |
| 경고 글자 | `warning` | `bg` | 11.44 ✓ | 5.71 ✓ | 4.5:1 글자 |
| 대체 기록 사유 (서명 칸) | `warning` | `surface-2` | 9.97 ✓ | 5.47 ✓ | 4.5:1 글자 |
| 경고 배지 | `warning` | `warning-soft 위(surface)` | 8.05 ✓ | 5.22 ✓ | 4.5:1 글자 |
| 약한 지표 막대 / 트랙 | `warning` | `surface-3` | 8.73 ✓ | 4.87 ✓ | 3.0:1 큰 글자 · 그림 |
| 위험 글자 | `danger` | `bg` | 6.59 ✓ | 5.54 ✓ | 4.5:1 글자 |
| 실패 사유 (서명 칸) | `danger` | `surface-2` | 5.74 ✓ | 5.30 ✓ | 4.5:1 글자 |
| 위험 배지 | `danger` | `danger-soft 위(surface)` | 5.16 ✓ | 5.14 ✓ | 4.5:1 글자 |
| diff 삭제 줄 | `danger` | `danger-soft 위(bg)` | 5.67 ✓ | 4.73 ✓ | 4.5:1 글자 |
| 원금 손실 시작선 / 트랙 | `danger` | `surface-3` | 5.03 ✓ | 4.72 ✓ | 3.0:1 큰 글자 · 그림 |
| 판매율 차트 선 · 점 (카드) | `accent` | `surface` | 4.99 ✓ | 5.86 ✓ | 3.0:1 큰 글자 · 그림 |
| 차트 손익분기선 (카드) | `warning` | `surface` | 10.69 ✓ | 6.22 ✓ | 3.0:1 큰 글자 · 그림 |
| 차트 원금 손실 시작선 (카드) | `danger` | `surface` | 6.15 ✓ | 6.03 ✓ | 3.0:1 큰 글자 · 그림 |
| 차트 축 글자 (카드) | `fg-muted` | `surface` | 6.60 ✓ | 6.40 ✓ | 4.5:1 글자 |
| 경고 알림 제목 | `fg` | `warning-soft 위(surface)` | 12.60 ✓ | 15.56 ✓ | 4.5:1 글자 |
| 위험 알림 제목 | `fg` | `danger-soft 위(surface)` | 14.03 ✓ | 15.79 ✓ | 4.5:1 글자 |
| FESTIVAL 점 · 무늬 | `scene-festival` | `surface` | 7.91 ✓ | 5.28 ✓ | 3.0:1 큰 글자 · 그림 |
| STAGE 점 · 무늬 | `scene-stage` | `surface` | 7.08 ✓ | 5.36 ✓ | 3.0:1 큰 글자 · 그림 |
| POP-UP 점 · 무늬 | `scene-popup` | `surface` | 9.92 ✓ | 5.19 ✓ | 3.0:1 큰 글자 · 그림 |
| 솔라나 보라 점(표식만) | `sol-purple` | `bg` | 4.35 ✓ | 5.83 ✓ | 3.0:1 큰 글자 · 그림 |
| 탐색기 링크 (서명 칸) | `sol-purple-text` | `surface-2` | 6.55 ✓ | 5.58 ✓ | 4.5:1 글자 |
| 솔라나 초록 점(표식만) | `sol-green` | `surface` | 12.29 ✓ | 5.40 ✓ | 3.0:1 큰 글자 · 그림 |
| 탐색기 링크 (카드 — 근거 서명 줄) | `sol-purple-text` | `surface` | 7.02 ✓ | 6.34 ✓ | 4.5:1 글자 |
| 계정 상태 · 단계 완료 아이콘 (카드) | `success` | `surface` | 10.30 ✓ | 6.34 ✓ | 3.0:1 큰 글자 · 그림 |
| 계정 잠김 · 허가 목록 없음 아이콘 (카드) | `warning` | `surface` | 10.69 ✓ | 6.22 ✓ | 3.0:1 큰 글자 · 그림 |
| 단계 실패 아이콘 · 설명 (카드) | `danger` | `surface` | 6.15 ✓ | 6.03 ✓ | 4.5:1 글자 |
| 남은 단계 아이콘 (카드) | `line-strong` | `surface` | 3.65 ✓ | 3.65 ✓ | 3.0:1 큰 글자 · 그림 |

- 흰 글자를 `accent`(#fc2088) 원색 위에 두지 않는다(다크 3.68:1). 채움은 `accent-fill`.
- `fg-disabled` · `line` 은 기준 밖이다 — 비활성 표시와 장식 구분선에만 쓰고 정보를 싣지 않는다.

## 4. 글자

### 4.1 글꼴

- **본문 · 숫자: Pretendard Variable.** npm `pretendard@1.3.9` 를 자체 서빙한다(SIL OFL 1.1, 동적 서브셋 — 쓰는 글자의 조각만 받는다). CDN 을 쓰지 않는다. `@bustar/ui/styles.css` 가 불러온다.
- **모노:** 시스템 고정폭(`ui-monospace, SF Mono, Menlo, Consolas, Roboto Mono`)에 한글은 Pretendard 로 떨어진다. **서명 · 주소 · 접수번호(PRM-031 · APR-0418) · diff · 코드에만** 쓴다.
- 숫자는 모노가 아니라 Pretendard + `tabular-nums`(고정폭 숫자)로 맞춘다 — 덱의 72 · 81.4% 와 같은 모양.

### 4.2 크기 체계

| 토큰(클래스) | 크기 | 줄 간격 | 굵기 | 쓰임 |
|---|---|---|---|---|
| `text-hero` | 56px | 1 | 700 | 콘솔 점수판 숫자(`ScoreDial size="lg"`)만 |
| `text-display` | 40px | 1.1 | 700 | 콘솔 목록 · 비교 점수판 숫자(`ScoreDial size="md"`), 히어로 큰 숫자 |
| `text-h1` | 28px | 1.3 | 700 | 앱 화면 제목(종목명), 큰 숫자 칸 |
| `text-h2` | 22px | 1.35 | 700 | 숫자 칸 값, 슬라이더 값, 섹션 제목 |
| `text-h3` | 18px | 1.45 | 700 | 카드 제목, 콘솔 화면 제목, 확인 창 제목 |
| `text-md` | 16px | 1.6 | 400 / 700 | **앱 본문**, 단추, 입력 값, 규제 고지 제목 |
| `text-sm` | 14px | 1.55 | 400 / 600 | **백오피스 본문**, 라벨, 규제 고지 본문, 표 |
| `text-xs` | 13px | 1.5 | 400 / 500 | 도움말 · 범례 · 출처 · 바닥글 |
| `text-2xs` | 12px | 1.4 | 700 | 배지 · 표 머리 · 하단 탭 글자 — **최소 크기** |

- 12px 아래는 쓰지 않는다. 규제 고지는 본문 14px · 제목 16px 아래로 내리지 않는다.
- 크기는 rem 이라 OS 글자 크기 설정을 따라간다. 글자가 커져도 잘리지 않게 고정 높이 상자를 쓰지 않는다.

### 4.3 굵기 · 자간

- 굵기 네 단계: 400(본문) · 500(보조 강조) · 600(라벨 · 칸 이름) · 700(제목 · 숫자 · 단추 · 배지). 300 이하 금지(다크에서 번진다).
- 자간: 큰 제목 · 숫자 −0.02em(`tracking-tight`). 영문 대문자 머리(FESTIVAL · ISSUE) 0.16em(`tracking-eyebrow`). **한글에는 넓은 자간을 쓰지 않는다**(덱의 표 머리 자간은 앱에서 쓰지 않음).

### 4.4 한글 조판

- `word-break: keep-all` + `overflow-wrap: break-word`(긴 주소 · URL 만 끊긴다). `@bustar/ui` 의 바탕 규칙에 들어 있다.
- 문장으로 된 안내 · 고지는 마침표로 끝낸다. 단추 · 라벨 · 배지 · 표 머리는 마침표 없이.
- 나열은 가운뎃점을 띄어 쓴다: "청약 · 배정 · 공시".
- 영문 고유명은 그대로: STAR Score, Transfer Hook, Maker / Checker, devnet.

### 4.5 숫자 표기

화면은 다시 계산하지 않는다. 백엔드 값을 아래 규칙으로만 적는다(`formatWon` · `formatPercent` · `formatShares` · `formatDday` · `shortenAddress` 가 이 규칙을 구현한다).

| 경우 | 규칙 | 예 |
|---|---|---|
| 금액 요약(카드 · 숫자 칸) | 억 · 만 단위, 한글 수 단위 뒤 "원"은 띄운다, 소수 첫째 자리까지(끝의 0 은 뺀다) | 4억 원 · 5,000만 원 · 11.7만 원 · 1.2억 원 |
| 정확한 금액(청약 · 거래 · 정산 · 분배) | 천 단위 쉼표, 숫자 바로 뒤 "원"은 붙인다 | 400,000원 · 1,420,000,000원 |
| 가상 원화(분배 토큰) | 천 단위 쉼표 + 한 칸 띄우고 "vKRW". 같은 묶음에 `VirtualCurrencyNotice`("가상 원화 · 실제 원화 아님")가 늘 있다. 체인 값(문자열)도 그대로 받는다(`formatVkrw`) | 456,000,000 vKRW · 1,140,000 vKRW |
| 슬롯 · 커밋 | 슬롯은 쉼표 없이 고정폭 숫자, 커밋은 영문 그대로 | confirmed · slot 529195984 |
| 표 안 금액 | 열 머리에 단위 "(억 원)", 칸은 숫자만, 소수 자리를 맞춘다 | 10.0 · 8.9 · 7.1 · 5.0 |
| 수량 | 숫자 뒤 "주" 붙임, 만 단위면 띄움 | 40,000주 · 4만 주 · 보유 40주 |
| 비율 | 소수 첫째 자리까지, 끝의 .0 은 뺀다. 표는 자리 맞춤으로 .0 을 남긴다 | 81.4% · 85% · 표: 85.0% |
| 손익 | 부호를 꼭 붙인다(+ / −), 음수는 U+2212 "−", 0 은 부호 없이 | +14.0% · −12.5% · 0% |
| 판매율 기준선 | 이름 + 값, 손실 시작은 "미만"까지 | 손익분기 65.3% · 원금 손실 시작 37.5% 미만 |
| D-day | 모집 마감까지, 당일 D-day, 마감 후는 글자 | 모집중 D-12 · 모집중 D-day · 모집 마감 |
| 날짜 · 시각 | 점 구분, 두 자리 채움, 24시간 | 2027.09 · 07.14 · 2027.07.15 18:00 |
| 사람 · 장 · 조회 | 쉼표 + 단위 붙임, 큰 조회 수는 만 | 3,420명 · 2,860장 · 조회 18.2만 |
| 점수 | 점수판은 72 / 100, 문장은 72점, 묶음 20/35 | 72점 · 보강 시 78점 |
| 정렬 | 표의 숫자 칸은 오른쪽 정렬 + 고정폭 숫자 | `TD numeric` |
| 서명 · 주소 | 모노, 줄임은 「10. 체인 표시 규칙」 | 5Kx4…a9fQ |

## 5. 간격 · 격자 · 반경 · 선 · 그림자

- **간격:** 4px 한 칸(Tailwind `1` = 4px). 쓰는 단계 1 · 1.5 · 2 · 3 · 4 · 5 · 6 · 8 · 10 · 12 (4 · 6 · 8 · 12 · 16 · 20 · 24 · 32 · 40 · 48px).
- **투자자 앱:** 내용 폭 최대 480px(`max-w-app`) 가운데, 좌우 16px, 카드 사이 12px, 묶음 사이 24px, 카드 안 16px.
- **백오피스:** 사이드바 232px(`--bx-sidebar-w`), 본문 좌우 24px, 내용 폭 최대 1200px, 12단 격자 · 칸 사이 16~24px, 기준 폭 1280~1440px.
- **반경:** `sm` 6px(배지 · 체크 · 이니셜) · `md` 10px(단추 · 입력 · 카드 안 칸 · 알림) · `lg` 14px(카드 · 확인 창) · `xl` 20px(하단 시트 위 모서리) · `full`(알약 탭 · 장면 배지 · 막대 · 점).
- **선:** 1px 하나. `line` 은 구분용 장식(정보 전달 금지), 컨트롤 경계는 `line-strong`. 강조 카드는 1px 전체 테두리(`border-danger` 등). **왼쪽만 굵은 테두리 카드는 쓰지 않는다.** 사이드바 · 하단 탭의 현재 위치 표시선(3px · 2px)은 카드가 아니라 내비게이션 표시라 예외.
- **그림자:** `shadow-overlay` 하나 — 확인 창 · 시트 · 토스트에만. 카드에는 그림자 대신 바탕 단계.
- **층(z):** sticky 20 · 하단 탭 30 · 확인 창 · 시트 50 · 토스트 60.
- **토스트 자리:** 투자자 앱은 아래 가운데 · 내용 폭(`max-w-app`) · 좌우 16px · 아래 안전 영역. 백오피스는 **오른쪽 아래 · 폭 최대 400px(`max-w-toast`) · 화면 끝에서 24px** — 사이드바 · 표 위를 가로지르지 않게.

## 6. 움직임

| 토큰 | 값 | 쓰임 |
|---|---|---|
| `--bx-dur-fast` | 120ms | 색 · hover · 눌림 |
| `--bx-dur-base` | 200ms | 토글 손잡이, 확인 창 나타남 |
| `--bx-dur-slow` | 320ms | 하단 시트 올라옴, 점수 링 · 지표 막대 값 변화 |
| `--bx-ease-out` | cubic-bezier(.2,.8,.2,1) | 들어오는 것(덱의 rise 와 같은 곡선) |
| `--bx-ease-in-out` | cubic-bezier(.4,0,.2,1) | 반복(불러오는 중) |

- 움직임은 **값이 바뀌었다는 것**(72 → 78, 판매율 막대)과 **겹 층이 열렸다는 것**만 알린다.
- 쓰지 않는다: 숫자 카운트업, 폭죽 · 반짝임, 스크롤 따라 나타나기, 자동으로 넘어가는 배너, 무한 반복 장식.
- `prefers-reduced-motion: reduce` 면 모든 애니메이션 · 전환을 끈다(`@bustar/ui` 바탕 규칙). 불러오는 중은 글자("불러오는 중")가 함께 있어 움직임 없이도 읽힌다.

## 7. 컴포넌트

모든 컴포넌트는 `@bustar/ui` 에 있고 값과 이벤트만 받는다(업무 로직 · API 호출 없음). 형식: **목적** / 구조 / 상태 / 변형 / 접근성 / 하지 않는 것.

### 7.1 기본

**Button** — 행동 하나.
- 구조: `<button>` + 앞 · 뒤 아이콘 + 글자. 상태: 기본 · hover · 눌림 · 초점 · 비활성 · 불러오는 중(스피너 + `aria-busy`).
- 변형: `variant` primary(채움 핑크) · secondary(테두리) · ghost(표 안 · 머리말) · danger(되돌리기 어려운 행동), `size` sm 36px(백오피스 표 안만) · md 44px · lg 52px(하단 고정), `block`.
- 접근성: 44px 이상(모바일), 초점선, 비활성일 때 이유를 옆에 글자로("승인 전에는 발행할 수 없습니다").
- 하지 않는 것: 한 화면에 primary 둘, 흰 글자를 `accent` 원색 위에, 이유 없는 비활성.

**ButtonLink** — 이동은 링크로: 단추 모양의 `<a>`(예매처로 가기 · 다른 화면 · 전체 화면 열기). `Button` 과 같은 `variant` · `size` · `block` · 아이콘, 기본 `variant` secondary. `external` 이면 새 창 + 낭독기용 "(새 창)". 모양만 필요하면 `buttonClass({ variant, size })`. 안쪽 이동은 `UIProvider` 로 주입한 라우터 링크로 그린다(아래).
- 하지 않는 것: `<a>` 안에 `<button>` 넣기, 행동(제출 · 청약)을 링크로 만들기, 이동을 `<button onClick>` 으로 만들기.

**UIProvider · AppLink** — 라우터 링크 주입. 라이브러리의 안쪽 이동 링크(`ButtonLink` · `BottomNav` · `Sidebar` · `EventCard` · `AppLink`)는 앱이 `UIProvider linkComponent={…}` 로 넘긴 컴포넌트로 그려져 문서를 새로 받지 않는다(SPA 이동). 넘긴 컴포넌트는 `href` · `ref` · `<a>` 속성을 받는다 — react-router 는 `href` 를 `to` 로 바꾸는 얇은 감싸개를 넘긴다(13장 예). 주입이 없으면 평범한 `<a>`.
- 늘 평범한 `<a>` 로 남는 것: `external`(새 창 · `rel="noreferrer noopener"` · 바깥 링크 아이콘 · 낭독기 "(새 창)"), 바깥 주소(`https:` · `mailto:` · `//`), 같은 쪽 `#앵커`, `download`. **바깥 링크(예매처 · 탐색기)는 `external` 을 켜서 새 창**으로(11장).
- `AppLink` 는 모양 없는 링크(글자 링크 · 목록 줄을 감쌀 때). `external` 이면 위 규칙대로.
- 하지 않는 것: 앱에서 문서 전체에 클릭 가로채기를 거는 우회(주입으로 대신한다), 바깥 링크를 같은 창으로.

**IconButton** — 아이콘만 있는 행동(뒤로 · 공유 · 복사). `label` 필수(낭독기 이름 + 툴팁). md 44px · sm 32px. 하지 않는 것: 뜻이 모호한 아이콘만 두기(행동이 중요하면 Button).

**Field · Input · Select · Textarea** — 입력.
- 구조: Field(라벨 · 필수 표시 · 입력 · 오류 · 도움말)가 id · `aria-describedby` · `aria-invalid` 를 입력에 이어 준다. Input 은 앞 글자 · 뒤 단위(억 원 · % · 주)를 붙인다.
- 상태: 기본 · 초점(2px 초점선) · 오류(`border-danger` + 아이콘 + 글자) · 비활성.
- 변형: `size` sm(백오피스) · md(44px). Select 는 브라우저 기본(모바일에서 OS 선택기).
- 접근성: 라벨은 늘 보인다(자리 표시 글자를 라벨로 쓰지 않는다), 입력 글자 16px(iOS 확대 방지).
- 하지 않는 것: 오류를 색만으로, 자리 표시 글자에 필수 정보.

**Toggle** — 켜고 끄기(보강 장치 · 설정). `role="switch"` + `aria-checked`, 라벨 · 설명(켜면 무엇이 바뀌는지 — "현금흐름 +4"). 상태는 손잡이 위치 + 색. 하지 않는 것: 저장 단추가 따로 필요한 곳에 토글.

**Checkbox** — 동의 · 확인. 위험 고지 확인은 **미리 체크해 두지 않는다**. 라벨 클릭 가능, 44px 줄.

**Card · CardHeader** — 정보 묶음. `tone` default(`surface`) · inset(`surface-2`, 카드 안 칸) · outline(바탕 위 테두리), `padding` none~lg. CardHeader = 머리(영문 eyebrow) · 제목(제목 수준 `level`) · 오른쪽 보조 · 행동. 하지 않는 것: 그림자 · 그라데이션 · 왼쪽 굵은 테두리 · 카드 안 카드 안 카드.

**Tabs · TabPanel** — 같은 자리에서 내용 바꾸기. WAI-ARIA 탭(← → · Home · End, 고르면 바로 바뀜). 변형 `pill`(투자자 앱 장면 고르기: 전체 · FESTIVAL · STAGE · POP-UP) · `underline`(백오피스 화면 안). 선택은 채움 · 밑줄 + 굵기. 하지 않는 것: 탭으로 단계 이동(단계는 사이드바).

**Table · THead · TBody · TR · TH · TD** — 표. `caption` 필수(화면에 제목이 있으면 `captionHidden`), `density` compact(백오피스), `TD numeric`(오른쪽 정렬 · 고정폭 숫자), `TR selected`(강조 줄 — 칸 안에도 "기본" 글자). 좁은 화면에서는 가로 스크롤. 하지 않는 것: 줄무늬 · 칸마다 색.

**Dialog · ConfirmDialog** — 확인 창. 브라우저 `<dialog>` 의 `showModal()` 을 쓴다: 바깥은 inert, 초점은 창 안에 갇히고 Esc 로 닫히며, 닫으면 연 단추로 초점이 돌아간다. 제목은 질문("배정을 확정할까요?"), 본문은 결과, 단추는 동사("배정 확정" · "취소"). ConfirmDialog 는 초점을 처음에 "취소"에 두고, `tone="danger"`(소각 · 배정 확정)면 바깥 클릭으로 닫히지 않는다. 하지 않는 것: "확인" · "예" 단독 단추, 확인 창 안에 긴 서식.

**BottomSheet** — 모바일 하단 시트(청약 수량 · 공유). Dialog 와 같은 초점 규칙, 위 모서리 20px, 최대 높이 85%, 아래 안전 영역을 비운 고정 행동 줄. 하지 않는 것: 백오피스에서 쓰기(확인 창을 쓴다).

**Toast · ToastViewport** — 잠깐 뜨는 결과("서명을 복사했습니다"). `aria-live="polite"`. ToastViewport `placement` app(기본 — 아래 가운데, 내용 폭 480px) · console(백오피스 — 오른쪽 아래, 최대 400px, 끝에서 24px). 하지 않는 것: 오류 · 체인 실패 · 되돌릴 수 없는 결과의 **유일한** 알림으로 쓰기(화면에도 남긴다), 백오피스에서 화면 가운데 아래에 띄우기(표 · 행동 줄을 가린다).

**EmptyState · Spinner · Skeleton** — 빈 상태(왜 비었는지 + 채우는 법 + 행동), 불러오는 중(`role="status"` + 글자), 자리 잡기 막대(같은 모양 · 크기로). 하지 않는 것: 3초 넘게 스피너만, 빈 화면에 장식 그림만.

### 7.2 표시 · 규제

**Badge** — 상태 · 분류. `tone` neutral · accent · success · warning · danger, `size` sm · md, 상태 배지는 아이콘 필수. 모양: 6px 모서리 사각.

**SceneBadge** — 3 Scenes. 알약 + 장면 점 + 영문 이름 + 장소("FESTIVAL · 광안리"). 불투명 바탕이라 그림 위에 얹을 수 있다.

**DdayBadge** — 모집 단계. `phase` open("모집중 D-12", 채움 핑크) · upcoming("오픈 예정", 테두리) · closed("모집 마감", 테두리).

**FlagBadge** — 대체 · 규제 표시: `kind` virtual "가상 데이터" · mock "모의 연동" · ai-draft "AI 초안" · cached "캐시 응답" · **fallback "대체 응답"**(ListChecks 아이콘) · pre-executed "사전 실행". 테두리 사각 + 아이콘으로 상태 배지와 모양을 달리한다. **지우거나 흐리게(투명도 · 비활성 색) 하지 않는다.**
- STAR Agent 출처(api.md §6.1 `agent.source`)와 짝: `live` → ai-draft, `cache` → ai-draft + cached, `fallback` → **fallback 하나**(규칙 문장 — AI 가 쓰지 않았으니 ai-draft 를 달지 않는다). 대체 사유(`fallbackReason`)는 배지 옆 보조 글자로("규칙 기반 대체 응답 — AI 응답 시간 초과").

**StatTile** — 숫자 요약 칸. 라벨(작게) · 값(22px · 고정폭) · 단위(한 단계 작게) · 설명. `tone="risk"` 는 위험 아이콘 + 1px 위험 테두리 + 진한 라벨 — **값은 같은 크기**. `size` md · lg. 하지 않는 것: 수익 칸만 lg, 위험 칸은 md.
- `withheld`(공시 전 — D-24): 값 자리에 서류 아이콘 + "증권신고서와 함께 공시"(14px · 600 · `fg`). 라벨 · 설명 · `tone="risk"` 모양(테두리 · 아이콘)은 그대로 둔다 — **위험 기준이 있다는 사실은 숫자 전에도 보인다.** 칸 크기는 숫자 칸과 같은 자리에 같은 개수.
- 하지 않는 것: 공시 전 칸을 "—" · 빈칸 · 흐린 글자 · 자물쇠만으로 두기(왜 없는지 글자로), 공시 전이라고 위험 칸을 빼서 칸 수를 줄이기.

**ZoneBadge** — 판매율 구간(api.md §5.6 `zone`). `zone` profit "이익 분배 구간"(neutral · TrendingUp) · absorbed "후순위 흡수 구간 · 이익 없음"(warning · AlertTriangle) · loss "원금 손실 구간"(danger · AlertOctagon). 구간은 백엔드 값 — 화면이 판매율로 다시 판단하지 않는다(모르는 값이면 그리지 않는다). 이름 · 아이콘은 `sellThroughZone` 으로도 내보낸다(Slider `getValueText` 등). 하지 않는 것: profit 을 초록 · 큰 글자로(수익 강조 — 원칙 2), 구간을 색 면으로.

**RiskSummary** — 종목 페이지의 "위험 먼저" 묶음(12.2 순서 3): 원금 비보장 고지(`Alert regulatory`) + 숫자 칸 셋(손익분기 판매율 · 원금 손실 시작(`risk`) · 발행인 후순위 자기투자). `state` 로 둘 중 하나:

| `state` | 언제 | 고지 본문 | 숫자 칸 |
|---|---|---|---|
| `pending` | 증권신고서 승인(⑤) 전 — 공개 페이지(D-24) | "투자계약증권은 원금 보장 상품이 아닙니다. 손익분기 · 원금 손실 시작 판매율과 발행인 후순위 금액은 증권신고서가 승인되면 함께 공시합니다." | 셋 다 `withheld` |
| `disclosed` | 승인 뒤 | "…티켓 판매율이 37.5% 아래로 떨어지면 발행인 후순위 2억 원이 모두 쓰이고 투자자 원금 손실이 시작됩니다." | 65.3% · 37.5% 미만 · 2억 원 |

- 판단은 백엔드가 종목 상태로 하고 화면은 받은 값만 그린다 — `disclosed` 는 세 값(`breakEven` · `lossStart` 판매율 %, `subordinated` 원)이 있어야 한다(타입으로 강제).
- 배치: 2단 — 손익분기 · 손실 시작이 한 줄, 후순위가 다음 줄 전체. 두 상태의 칸 수 · 순서가 같아 승인 뒤 화면이 뛰지 않는다.
- 하지 않는 것: 고지 상자를 숫자 칸 뒤로 · 접기, 공시 전 상태에서 고지를 빼기(원금 비보장은 승인 전에도 사실이다), 수익률 칸을 이 묶음에 더하기.

**ProgressBar** — 모집률 · 판매율. 라벨 · 값(글자) · 막대(그림, `aria-hidden`) · 기준선(손익분기 · 원금 손실 시작) · 범례(기준선 이름 + 값 글자) · 출처(`meta` 에 "예매처 · 모의 연동"). `tone` accent(지금 보는 숫자) · neutral(목록의 모집률). `markersWithheld`(승인 전 — D-24): 기준선 · 범례를 그리지 않고 서류 아이콘 + "손익분기 · 원금 손실 시작 기준선은 증권신고서와 함께 공시합니다." 한 줄(글자를 주면 그 글자). 하지 않는 것: 막대만 두고 숫자 빼기, 기준선을 색으로만.

**SellThroughChart** — 판매율 시계열(S8 판매율 공시). 가상 판매 배치가 돌 때마다 백엔드가 준 판매율 점을 이어 그린다 — **화면은 점을 만들거나 보간 · 예측하지 않는다.**
- 구조: 머리(제목 · 출처 배지 `meta` · 오른쪽 지금 값(22px · 고정폭) + 구간 배지 `status`) → 그림(y 0~100% 눈금 0 · 50 · 100, x 배치 · 시각 글자, 핑크 선 2px + 점, 마지막 점은 크게) → 기준선(가로선, 손익분기 `warning` · 원금 손실 시작 `danger`, md 는 선 오른쪽 끝 **위**에 이름 + 값 글자를 `surface` 바탕으로 — 판매율 선보다 아래 층이라 선을 가리지 않는다, sm 은 범례만) → 범례(`Marker` 와 같은 꼴) → 각주(`footnote` — 마지막 갱신 · 판매 매수).
- 점(`points`)은 api.md §5.6 `history[]` 와 짝: `{ label: h.label("1차 예매(D-45)" — 낭독기 표), shortLabel("D-45" — x 축 글자), value: h.sellThrough.pct }`. x 축 글자는 점이 6개 이하면 모두, 넘으면 처음 · 가운데 · 끝. 지금 값(`current`)을 안 주면 마지막 점 값.
- `markers` 는 `ProgressBar` 와 같은 꼴(`{ value, label, tone, valueLabel }`). 승인 전(D-24)에는 `markersWithheld` — 선 · 범례 없이 한 줄 안내. 콘솔(내부 판단용)은 늘 선을 준다.
- 상태: 점 없음 = 그림 자리에 "아직 판매 기록이 없습니다. 가상 판매 배치를 돌리면 판매율이 쌓입니다."(`emptyText`), 불러오는 중 = 같은 크기 `Skeleton`, 배치 실행 중 = 머리 오른쪽에 `Spinner`(쓰는 쪽).
- 변형: `size` md(콘솔 · 그림 높이 192px) · sm(투자자 앱 · 144px).
- 접근성: 그림은 `aria-hidden`, 같은 값을 낭독기용 표(배치 · 판매율)로 준다. 기준선은 선 + 글자(이름 · 값), 지금 값은 글자. 구간 판단("손익분기 넘음")은 쓰는 쪽이 백엔드 값으로 준다.
- 하지 않는 것: 선 아래를 핑크 면 · 그라데이션으로 칠하기, 손익 구간을 초록 · 빨강 면으로, 점을 지어내 곡선을 매끄럽게, 숫자 카운트업, 승인 전 화면에 기준선 · 수익률.

**Slider** — 판매율 시뮬레이션. 브라우저 기본 range(화살표 · Page · Home · End), 큰 값(`<output>`), 기준선 + 범례, `getValueText` 로 낭독기에 "85%, 이익 분배 구간". 구간 판단은 쓰는 쪽이 준다(백엔드 값). 터치 영역 44px.

**Alert** — 알림 상자. `variant` info · success · warning · danger · **regulatory**. 1px 전체 테두리 + 아이콘 + 제목 + 본문 + 행동, `role="note"`(정적), 새 오류만 `live`(`role="alert"`). regulatory = `surface-2` + `line-strong` 테두리 + 방패 아이콘 + 제목 16px · 본문 14px `fg`. 하지 않는 것: 왼쪽 굵은 테두리, 규제 고지를 접기 · 투명도.

**DataNotice** — "화면 예시 · 가상 데이터 · 모의 연동" 바닥글(`bar`) · 한 줄(`inline`). 모든 화면.

### 7.3 STAR Score · STAR Agent

**이 절의 컴포넌트는 백오피스 전용이다.** STAR Score(점수 · 판정 · 지표)는 발행 심사용 내부 점수라 투자자 앱 · 공개 페이지에 두지 않는다(D-25 — 등급 · 투자 권유로 읽힐 수 있다). 투자자 앱의 "위험 먼저" 자리는 `RiskSummary`(7.2)가 맡는다.

**ScoreDial** — 원형 점수판. 링(그림) + 점수 숫자(핑크 · 고정폭) + "/ 100" + 판정 배지(적극추진 success · 조건부추진 accent · 구조보완 warning · 보류 danger) + 묶음 소계 + 비교 점수("보강 시 78점"). 링 위 눈금은 판정 경계 50 · 70 · 85. 판정은 백엔드가 준 값. `size` md(콘솔 목록 · 비교 카드) · lg(콘솔 ① 점수판).

**IndicatorBar · IndicatorGroup** — 10지표 한 줄: 이름 · 막대 · "6/15". 약한 지표(기본: 만점의 50% 미만)는 경고색 막대 + 경고 아이콘 + 낭독기 "보강 필요". 점수 변화(`change`)는 방향을 화살표 · 부호 · 낭독기 글자로: 오름 "↑+4"(`accent-text`), 내림 "↓−2"(`fg-body`, 음수는 U+2212) — 낭독기 "보강 비교로 4점 오름" · "2점 내림"(앞말은 `changeLabel`). 내림에 위험색을 쓰지 않는다(위험 상태가 아니다). 근거 한 줄(`note`)은 AI 근거면 `FlagBadge ai-draft` 와 함께. IndicatorGroup = 묶음 머리(자산안정성 20/35).

**Checklist · ChecklistItem · ChecklistSummary** — 신고서 항목 상태: 작성완료(success · CheckCircle2) · 확인필요(warning · AlertTriangle) · 근거첨부(neutral · Paperclip) · 누락(danger · XCircle, 항목 이름 굵게). 줄을 누르면 해당 항목 열기(`onSelect`, 44px 줄). 요약 줄은 상태별 개수.
- api.md §6.5 와 짝: `sections[].no` → `no`(앞에 고정폭 번호 칸), `sections[].status.code` → `toChecklistStatus(code)`(서버 `check` = 화면 `review` 확인필요), `sections[].origin` → `meta`(이름 아래 줄 — 상태 배지 줄과 다투지 않게. llm = `FlagBadge ai-draft`, rules = `FlagBadge fallback label="규칙 문장"`, none = 없음). `ChecklistSummary` 는 `total`(목차 8개) · `failed`(필수 점검 미통과 수 — `summary.failedChecks`, 0 이면 "필수 점검 모두 통과")를 함께 적는다.

**DiffBlock · DiffSection · DiffLine · DiffMark** — 정정 diff(T09, R2.3). 모노, 줄마다 "+" · "−" 표시 + 낭독기 "추가: " · "삭제: " + `<ins>` · `<del>`, 삭제는 취소선. 근거(`note`)를 줄 끝에.
- `DiffBlock`: `from` · `to`(판 번호 — 제목이 없으면 "정정 diff v2 → v3"), `fromLabel` · `toLabel`(api.md §6.6 `kindLabel` — "정정 diff v2 발행사 원안 → v3 STAR Agent 초안"), `counts`(api.md §6.6 `summary` 이름 그대로 `changed` · `added` · `removed` → 머리에 글자 "바뀜 1 · 추가 1 · 삭제 0" — 백엔드 값. 이전 이름 `add` · `remove` 도 받는다), 바뀐 줄이 없으면 `emptyText`("바뀐 줄이 없습니다.").
- `DiffSection`: 목차 머리 줄(`no` 번호 · `title` 항목 이름 · `meta` 오른쪽 표시 — `statusBefore → statusAfter` 배지 등) — 바뀐 줄을 신고서 목차별로 묶는다(api.md §6.6 `sections[]`).
- `DiffLine kind`: add · remove · context, 그리고 api.md §6.6 `lines[].op` 를 그대로 — added · removed · same(같은 뜻).
- `DiffMark`: 줄 안에서 바뀐 낱말(95% → 85%)을 굵게 + 밑줄로. 색을 더하지 않는다.
- 하지 않는 것: 색만으로 추가 · 삭제 구분, 근거 없는 수치 변경 줄(근거 `note` 를 꼭 붙인다).

**AdReviewItem** — 홍보 문구 분류(T10, R2.4): 행사 홍보(success) · 투자 광고 · 준법 심사(warning) · 반려(danger). 접수번호(모노) · 원문 · 형식 · 이유 · 출처 배지. 분류 이름은 decisions D-11 기본안(분류 = 투자 광고, 처리 = 준법 심사).
- `quote`: 원문을 인용부호(“ ”) 안에 — 투자자에게 보이는 문구가 아니라 **심사 대상 원문**임을 보인다. 반려 문구(PRM-032 "연 20% 수익 기대")는 늘 `quote`.
- `format`: 문구의 형식 · 매체(라인업 숏폼 · 배너 문구 · 청약 안내).
- `riskNotice`: **투자 광고(`investment-ad`)에만** 문구 바로 아래 `Alert regulatory` "투자 위험 고지"로 붙는다(9장). 다른 분류에는 주어도 그리지 않는다.
- `kind="pending"`: 즉석 문구를 분류하는 중 — 분류 배지 자리에 "분류하는 중"(도는 아이콘). `kind="unreviewed"`: 아직 심사 전(api.md §5.5 `review: null`) — neutral Clock "미심사"(승인 409 `ADS_NOT_REVIEWED` 의 원인 줄). `actions`: 줄 끝 행동(준법 심사로 보내기 · 다시 분류).
- api.md §5.5 와 짝: `toAdClass(review?.category.code)`(event_promo → event-promo · investment_ad → investment-ad · rejected → rejected · 그 밖 · null → unreviewed), `riskNotice={review.requiredNotice}`, `matched={review.matched}`(규칙이 찾은 표현을 원문 안에서 굵게 + 밑줄 — 색을 더하지 않는다), `suggestion={review.suggestion}`(반려 문구 아래 "고쳐 쓴 예 “…”"), 출처 배지는 `review.agent.source` → 7.2 FlagBadge 짝.
- 배치(모든 폭): 첫 줄에 접수번호 + 오른쪽 배지 줄(출처 · 분류 · 행동), **문구 · 이유 · 고쳐 쓴 예 · 투자 위험 고지는 둘째 줄 전체 폭**(넓은 폭은 접수번호 칸만큼 92px 들여쓰기). 배지 줄이 문구 · 고지 상자의 폭을 빼앗지 않게 한다(고지 상자는 본문 폭 그대로 — 9장).
- 하지 않는 것: 반려 문구를 인용부호 없이 큰 글씨로, 행사 홍보에 투자 위험 고지, 분류 결과를 AI 초안 표시 없이.

### 7.4 체인 · 운영

**TxSignature** — 트랜잭션 결과 칸: 무엇(인가 지갑 전송 · 비인가 지갑 전송 · 분배 · 소각) · 상태 배지 · 서명(줄임 + 복사) · 탐색기 링크 · 사유 · 네트워크 · 시각. 상태 성공 · 실패 · 처리 중 · 대체 기록. 실패는 위험 테두리 + 사유 필수, 대체 기록은 경고 테두리 + 기본 사유("라이브 실행 대신 미리 실행해 둔 트랜잭션을 보여 줍니다"). 대체 기록에는 `FlagBadge` "사전 실행"이 자동으로 붙는다(지울 수 없음).
- `rejection`(체인 거부 — 게이트웨이 `error`): 실패 칸 안에 `ChainRejection` 을 그린다(사유 글자 대신). `reason` 을 같이 주면 그 글이 설명을 바꾼다.
- api.md §5.4 `chain` 과 짝(더한 것): `commitment` · `slot` → 네트워크 줄에 "confirmed · slot 529195984", `repeated: true` → 안내 줄(Repeat 아이콘 · 보조색) "같은 요청이라 체인에 다시 쓰지 않았습니다 — 처음 결과입니다.", `children` → 칸 안 덧붙임(받는 지갑 잔고 전 → 후 · mint 주소 등 증거, 사유 아래 · 네트워크 줄 위).
- `source`(게이트웨이 `source`): `"replay"` 면 상태(성공 · 실패)는 그대로 두고 `FlagBadge` "사전 실행" + 안내 줄(History 아이콘 · 경고색) "미리 실행해 devnet 에 남긴 기록입니다 — 방금 실행한 결과가 아닙니다." + 시각 앞에 "기록". 테두리는 실패면 위험, 아니면 경고. **replay 를 live 처럼 보이게 하지 않는다** — 배지 · 안내 줄은 지울 수 없다. `status="substituted"` 는 결과를 나누지 않는 대체(이전 꼴)로 남긴다 — 게이트웨이 응답에서는 `status` + `source="replay"` 를 쓴다.

**ChainRejection** — 체인 거부를 **누가 거부했나(두 겹)**로 나눠 보이는 칸(게이트웨이 `error.layer` · `error.code`, docs/chain-api.md §3.3). 구조: 제목(위험 아이콘 + 굵은 위험색 글자 — 8.5 문구) · 설명(본문색) · 검사 순서 두 칸 "① Token-2022 · 계정 잠김 → ② Transfer Hook · 허가 목록"(칸마다 아이콘 + "통과" · "거부" · "가지 않음") · 코드(모노) · 체인 로그 한 줄(모노 · 보조색, 증거).
- `layer="token-2022"` → ① 거부 · ② 가지 않음. `layer="hook"` → ① 통과 · ② 거부. 계정 생성 · 런타임 실패(`associated-token` · `system` · `runtime`)는 검사 순서 없이 "체인 실행 실패", 체인에 가지 않은 오류(`gateway` · `rpc`)는 "체인에 보내지 못함 · 체인 응답 없음" + "서명 없음".
- 접근성: 검사 순서는 순서 목록(`<ol>`), 칸마다 낭독기 "1단계 Token-2022 계정 잠김 검사: 거부". 상태는 아이콘 + 글자 + 색.
- 하지 않는 것: Token-2022 거부(동결)를 "Transfer Hook 거부"라고 말하기, 거부를 토스트로만, 체인 로그를 지우고 번역 문구만 두기.

**ChainAddress · CopyButton · ExplorerLink · NetworkTag** — 주소 줄임 + 복사(복사 결과를 낭독기에) · 탐색기(새 창 표시) · "Solana devnet" 표식. 복사 단추 `size` sm 32px(기본 — 칸 안 · 백오피스) · md 44px(투자자 앱에서 손가락으로 누르는 자리 — 지갑 주소 · 공유 링크), `ChainAddress copySize` 로 넘긴다.

**ApprovalItem** — 결재 칸(Maker / Checker): 결재 번호 · 내용 · "Maker 기획사 → Checker 증권사" · 상태(Checker 대기 · 승인 · 반려) · Checker 에게만 단추. 요청자와 승인자가 같으면 단추를 보이지 않는다(백엔드 규칙, 화면은 결과만).
- S5(api.md §5.2)와 짝(더한 것): `code` 선택(결재 번호가 없는 승인 게이트), `detail`(둘째 줄 — "증권신고서 v3 · 필수 점검 8/8 통과"), `time`(요청 · 승인 시각 — 상태 배지 옆 고정폭), `actionNote`(단추가 없을 때 그 이유 — "요청한 사람(Maker)은 승인할 수 없습니다. 증권사(Checker) 계정으로 승인합니다." · 409 `MAKER_CHECKER` 문구도 여기).
- 하지 않는 것: 단추를 말없이 숨기기(왜 없는지 `actionNote`), Maker 와 Checker 를 같은 이름으로.

**ReconcileSummary** — 일 1회 3자 대사: 전자등록 계좌부 · Solana 공급량 · 신탁 청약금 세 칸 + 결과 줄(일치 · 불일치 + 시각).

**SettlementSummary** — S9 정산 요약 1장(R4.5 최소 · R3.4 · R3.5). 위에서 아래로 한 줄기: **① 정산 원장 합계 → ② 투자자 배분 → ③ 분배(보유자별 서명) → ④ 소각 → 공급량**. 값은 모두 백엔드(정산 원장 · 게이트웨이)가 준 것 — **합계 · 비율 · 지급액을 화면이 계산하지 않는다**(합계 줄도 받은 값).
- 구조: 머리(제목 · `meta` 배지 · 기준 시각) → `VirtualCurrencyNotice`(지울 수 없음) → 단계 ①~④ 각각 번호 + 제목 + 내용:
  - ① `ledger` 표: 항목 · 금액(정확한 금액 "원", 오른쪽 정렬), `kind` item · subtotal · total(굵게 + 위 선), `deduct`(빼는 줄 — 사업비. 받은 값 앞에 "−"(U+2212)만 붙이고 계산하지 않는다), `signed`(영업이익 등 "+" 부호). 출처 배지(가상 예매 데이터 · 모의 연동)는 `ledgerMeta`.
  - ② `allocation` 표: 같은 꼴(투자자 원금 · 이익 중 투자자 몫 40% · 투자자 배분 합계). 단위는 원.
  - ③ 맨 위 `preBurn`(분배 전 발행인 잔량 소각, api.md §5.7 `preBurn` → `SettlementTx` — `TxSignature` 한 칸, replay 면 "사전 실행") → 머리 줄 "1주당 11,420 vKRW"(`perUnit` — `distribution.perUnitPayout`) + 분배 기록 계정 주소(`distribution` → `ChainAddress`) → `payouts` 표: 보유자 · 보유(주) · 받은 vKRW · 서명(줄임 + 복사 + 탐색기) · 상태 배지(`TxStatus`, 대체 기록이면 "사전 실행"), 아래 합계 줄 "체인 지급 합계"(`payoutTotal`, vKRW) · 단수(`dust`, "단수 0 vKRW — treasury 로 환급") → 표 아래 한 줄 `offChain`(체인 밖 배정분 — "39,960주 · 456,343,200원 — 계좌부 · 신탁 지급(모의)" + `FlagBadge mock` "계좌부 · 신탁 모의 연동"). **체인 밖 배정분은 원 단위라 vKRW 표에 섞지 않는다.** 분배 전이면 `payoutsEmpty`(기본 "아직 분배 전입니다. 정산을 확정한 뒤 분배를 실행합니다.") + `distributeAction`.
  - ④ `burn`: `TxSignature`(소각 · Permanent Delegate) + 공급량 전 → 후 두 칸(`supplyBefore`(없으면 뒤 칸만) · `supplyAfter`, 주, 뒤 칸에 `supplyExplorerUrl` "탐색기에서 확인" — api.md §5.7 `supply`) + 결과 줄(`complete` true → success "공급량 0 · 종목 종료", false → warning "공급량이 남았습니다"). 소각 전이면 `burnAction`.
- 상태: 단계마다 비었으면 빈 상태 글 + 행동 단추(쓰는 쪽이 준다), 처리 중은 `TxSignature pending`.
- 접근성: 단계는 순서 목록(`<ol>`), 표는 `caption`, 서명은 전체 값을 낭독기로, 결과는 아이콘 + 글자.
- 하지 않는 것: vKRW 를 "원"으로 쓰기 · 고지 빼기, 수익률을 크게(정산은 금액 · 서명이 주인공), 분배 서명을 합쳐 하나로(보유자별 서명이 증거), 화면에서 합계 · 지급액 계산.

**VirtualCurrencyNotice** — "가상 원화(vKRW) · 실제 원화 아님" 고지 한 줄. 테두리 칸(`surface-2` + `line-strong`) + Coins 아이콘 + `FlagBadge virtual label="가상 원화(vKRW)"` + 문장 "분배 금액은 Solana devnet 의 가상 원화 토큰(vKRW)입니다. 실제 원화가 아니며 1 vKRW 는 가상의 1원입니다."(14px · `fg`). vKRW 금액이 보이는 묶음마다 하나(정산 요약 · 투자자 앱 분배 받은 칸). 문장은 바꿀 수 있어도 지울 수 없다.

### 7.5 틀

**AppHeader** — `variant` app(56px + 위 안전 영역, 뒤로 · 제목 · 행동, 홈은 글자 로고) · console(제목 · 부제 · 오른쪽 행동). 불투명 `bg`(유리 효과 없음), 위에 붙음.

**BottomNav** — 투자자 앱 하단 탭 3~5개(아이콘 + 글자, 현재 = 위 표시선 + 굵기 + 색, `aria-current="page"`), 64px + 아래 안전 영역. 종목 페이지처럼 하단 고정 행동이 있는 화면에서는 숨긴다.

**Sidebar** — 백오피스 메뉴. 묶음(ISSUE · OPERATE) · 단계 번호(① STAR Score …) · 상태(끝남 ✓ · 잠김(자물쇠 아이콘) + 이유) · 현재 = 바탕 + 굵기 + 왼쪽 표시선.

**Wordmark** — 글자 로고(임시, 별 아이콘 + BUSTAR). 정식 로고 SVG 가 생기면 바꾼다.

**EventCover · EventCard** — 행사 이미지 자리 표시(장면 무늬 + 이니셜, 그림 위에는 불투명 배지만)와 투자자 앱 홈의 종목 카드(그림 · 장면 · D-day · 제목 · 두 칸(모집 · 청산) · 모집률 · 단추 둘).

### 7.6 투자자 계정 · 지갑 · 청약 (M4)

D-30 · D-31 의 투자자 흐름(Google 로그인 → 수탁형 지갑 → 데모 KYC → 청약 → 배정 → 토큰 받기 · 보내기 → 분배 받기 · 예매 · 공유 링크)에 쓴다. 값은 모두 백엔드 · 게이트웨이 것이고, 화면은 계산하지 않는다(청약금 **입력 미리보기**만 예외 — 수량 × 1주 가격). 화면 명세는 12.8~12.14.

**StepList** — 세로 단계 표시(지갑 만들기 · KYC · 청약 → 배정 → 토큰 받기 → 환급). 단계 `state` done(success · CheckCircle2 "완료") · current(accent · CircleDot "진행 중", `busy` 면 도는 Loader) · todo(`line-strong` · CircleDashed "남음", 글자 `fg-muted`) · failed(danger · XCircle "실패", 설명 위험색). 오른쪽 `meta`(시각 · 배지 — 없으면 current · failed 는 상태 글자). 단계 사이 1px `line` 세로선(장식).
- 접근성: `<ol aria-label>`, 지금 단계 `aria-current="step"`, 줄마다 낭독기 "2단계 진행 중: ". 상태는 아이콘 모양 + 글자 + 색.
- 하지 않는 것: 가로 단계 막대를 모바일에 쓰기(글자가 잘린다), 단계 번호만 색으로 칠하기.

**CustodialWalletNotice** — "수탁형 지갑 — 키는 BUSTAR 가 암호화해 보관합니다 · Solana devnet · 실제 자산 아님"(`CUSTODIAL_WALLET_TEXT`). `variant` line(지갑 칸 안 한 줄 — KeyRound + 14px `fg`) · box(로그인 · 첫 지갑 화면 — `surface-2` + `line-strong` 상자, 제목 "수탁형 지갑 · Solana devnet" + `FlagBadge virtual "실제 자산 아님"` + 쉬운 설명 두 문장: 키는 BUSTAR 가 암호화해 보관하고 서명할 때만 서버에서 쓴다 / 개인키는 보이거나 내보내지 않고, 토큰은 실제 자산이 아니라 돈으로 바꿀 수 없다). 지갑 공개키가 보이는 곳마다 하나. 문장은 바꿀 수 있어도 지울 수 없다.

**WalletCard** — 내 지갑. 머리(지갑 아이콘 · 제목 "내 지갑" · `owner`(Google 이메일 · 데모 투자자 이름) · `meta` · `NetworkTag` "Solana devnet") → 주소 칸(`surface-2`, "지갑 주소(공개키)" + 모노 16px 줄임 4…4 + 복사 **44px** + "탐색기에서 보기") → `CustodialWalletNotice line` → 읽은 곳 · 시각(`basis` chain "체인에서 읽은 값" · ledger "BUSTAR 원장 기준" + `readAt` + `slot`) → 행동(`actions` — "보내기" 등) → `children`(보유 목록 · 받은 분배).
- `custody`: custodial(기본 — Google 투자자의 수탁형 지갑) · demo(공개 데모 계정 — 고지가 `DEMO_WALLET_TEXT` "데모 지갑 — 공개 데모 계정의 지갑이고 키는 BUSTAR 가 보관합니다 · Solana devnet · 실제 자산 아님"). api `wallet.custody` 를 그대로 넘긴다. 백엔드 `custodyNote` 글 대신 이 고정 문장을 쓴다(화면마다 말이 같게).
- 상태 코드: api `wallet.status.code` 는 ready · pending 둘뿐 — `toWalletState(code, { busy, errorCode })`: 요청 중(`POST /me/wallet` 대기) → creating, 429 `WALLET_LIMIT_REACHED` · `SIGNUP_LIMIT_REACHED` → limited, pending · 그 밖의 오류(503 `CHAIN_UNAVAILABLE` · `CHAIN_FAILED`) → failed, ready → ready.
- `state`: ready(기본) · creating("지갑을 만들고 있습니다" + Spinner + Skeleton + "Solana devnet 에 내 지갑을 만들고 키를 암호화해 보관하는 중입니다. 보통 몇 초 걸립니다.") · failed(`Alert danger` "지갑을 만들지 못했습니다" + `error`(백엔드 message) + `onRetry` "다시 시도") · limited(`Alert warning` "지금은 지갑을 더 만들 수 없습니다" + 사유 + 다시 시도). 주소는 ready 일 때만.
- 하지 않는 것: 개인키 · 시드 문구 · 키 버전 · 암호문을 보이기(받는 속성도 없다), 잔고를 지갑 머리에 큰 숫자로(보유는 `HoldingRow`), 메인넷처럼 보이게(늘 devnet 표식).

**HoldingRow** — 종목 보유 한 줄. 이름(종목 페이지 링크) · 코드(모노) · 오른쪽 `status`(종목 상태 배지) → 수량 22px 고정폭("40주") + 원화 환산 `amount`(백엔드 값, "· 40만 원") → **체인 계정 상태**(아이콘 + 이름 + 값, 12.10): 토큰 계정 "풀림"(success · LockOpen) / "잠김(동결)"(warning · Lock), 허가 목록 "등록"(success · ShieldCheck) / "없음"(warning · ShieldOff), (있으면) 처분 "제한" · 보유 한도 "500주" → 근거 서명(`SignatureLine` — 줄임 + 복사 + 탐색기, replay 면 "사전 실행") → 읽은 곳 · 시각 → `children`(체인 대기 · 실패 `TxSignature`).
- 계정 상태는 체인 거부 두 겹(`ChainRejection`)과 **같은 순서 · 같은 말**(① 토큰 계정 잠김 → ② 허가 목록)로 둔다 — 보내기가 거부되면 왜인지 이 줄에서 미리 읽힌다.
- 값: 게이트웨이 `/holders`(chain-api §3.5)의 `accountState`(frozen → `frozen`) · `whitelisted` · `restricted` · `maxBalance`, 또는 백엔드 `/me/wallet` `holdings[]`. 모르는 값은 주지 않으면 그 줄을 그리지 않는다.
- 하지 않는 것: 평가손익 · 수익률을 보유 줄에(투자자 앱 원칙 ①), 계정 상태를 색 점만으로.

**VkrwBalance** — 받은 분배(가상 원화). 제목 "받은 분배" + 금액 22px `formatVkrw`(**`amount` = 이 종목의 이번 분배 금액** — 바로 아래 출처 "1주당 11,420 vKRW × 40주"와 곱이 맞는 값, "456,800 vKRW") + 출처 한 줄(`source`) + (주면) **지갑 잔고 한 줄**(`walletBalance` — `surface-2` 12px: "지갑 vKRW 잔고(체인) — 지난 시연 회차 포함 · 913,600 vKRW", `balanceNote` 로 덧붙임을 바꾼다, `amount` 와 같으면 그리지 않는다) + 분배 서명(`SignatureLine`) + 읽은 시각 + **`VirtualCurrencyNotice`(늘, 지울 수 없음)**. vKRW 는 소각되지 않아 지갑 체인 잔고에 지난 시연 회차 몫이 쌓인다 — 잔고를 큰 숫자로 두면 "1주당 × 주수"와 맞지 않아 보인다. 0 이고 서명이 없으면 `emptyText`("아직 받은 분배가 없습니다. 행사가 끝나고 정산 · 분배가 되면 여기에 들어옵니다.") — 고지는 그대로. 하지 않는 것: "원" · "수익금" · "배당"이라 쓰기.

**SignatureLine** — 근거 서명 한 줄(라벨 "근거 서명" · 줄인 서명 6…6 · 복사 · 탐색기 · replay 면 `FlagBadge pre-executed` · 시각). 결과 칸이 아니라 "이 숫자의 증거"를 붙일 때(보유 · 분배 · 배정). 결과(성공 · 실패)를 말해야 하면 `TxSignature`.

**KycBadge · KycStatus** — 데모 KYC. 배지 `status`: none "KYC 전"(neutral · UserRound) · pending "확인 대기"(warning · Clock) · verified "KYC 완료"(success · ShieldCheck) · rejected "반려"(danger · XCircle) · revoked "철회"(danger · ShieldOff). `toKycStatus(code, { previous })` — api `verified` · `pending` · `revoked` · `none` · `n/a`(→ none)에 `requested`/`applied` · `rejected` 도 받고 모르는 값은 none. 백엔드는 신청 반려도 `revoked` 로 준다(api.md §5.3.3) — 반려(승인 전에 막힘)인지 알면 `previous: "pending"` 을 넘겨 rejected 로 읽는다.
- 반려와 철회는 글이 다르다: rejected "KYC 신청이 반려되었습니다. 다시 신청할 수 있습니다. 승인된 적이 없어 지갑 · 보유에는 바뀐 것이 없습니다."(② 운영자 확인 실패 · ③ 아직) / revoked "승인되었던 KYC 가 철회되어 내 지갑이 허가 목록에서 빠졌습니다. 다시 승인될 때까지 종목 토큰을 보내거나 받을 수 없습니다. 다시 신청할 수 있습니다."(③ 실패 "허가 목록에서 빠지고 계정이 다시 잠겼습니다"). 둘 다 "다시 신청하기"는 쓰는 쪽 `action`.
- 배지 글은 **라이브러리 기본 글을 쓴다**(백엔드 `label` 을 넘기지 않는다): 백엔드 pending 라벨은 "심사 중"이지만 BUSTAR 에서 "심사"는 증권신고서 · 광고 심사에 쓰는 말이라 KYC 에는 "확인 대기"(8.2).
- KycStatus(칸): 제목 "투자자 확인(KYC)" + **`FlagBadge mock "데모 KYC · 실제 신원 확인 아님"`(늘)** + 상태 배지 → 상태별 설명(8.4 표) → verified 면 투자한도(데모) → `StepList`(① KYC 신청 → ② 운영자 확인 "데모 KYC — 실제 신원 확인 아님" → ③ 허가 목록 등록 · 계정 잠김 풀림 "종목마다 Solana devnet 에 기록") → `children`(허가 목록 등록 서명 등) → `action`("KYC 신청하기" 등, 쓰는 쪽).
- 하지 않는 것: 실제 신원 정보(주민번호 · 신분증 · 계좌) 칸을 만들기 — 데모 KYC 신청은 확인 체크 하나로 한다(12.9), "인증 완료"처럼 실제 본인 확인을 한 것으로 읽히는 말.

**SubscriptionForm · SubscriptionSheet** — 청약. 양식 몸통: 종목 이름 · 코드 → 수량(`Field` + −/+ `IconButton` 44px + `Input` 뒤 "주", 도움말 "1주 1만 원 · 1주 단위 · 최대 ○주") → 청약금 칸(`surface-2`, "청약금" 18px 정확한 금액 · "보관 데모 신탁(모의 연동)" + `FlagBadge mock`) → 안내 목록 셋(안분 배정 1주 단위 버림 / 환급 — 모의, 실제 돈이 오가지 않음 / 공유 링크로 들어와도 청약 보상 없음) → `Alert regulatory` "원금이 보장되지 않습니다"(`lossStartText` — 승인된 값 "판매율이 37.5% 아래로 떨어지면 원금 손실이 시작됩니다.") → `Checkbox` "투자 위험과 원금 비보장을 확인했습니다"(**미리 체크 금지**) → 서버 오류(`error` — `Alert danger live`).
- SubscriptionSheet = `BottomSheet`(제목 "청약하기", 설명 "1주 1만 원 · 청약금은 신탁 보관(모의)") + 양식 + 아래 고정 primary "520,000원 청약하기"(수량이 맞고 확인 체크 뒤에만, 아니면 비활성 + 이유 한 줄) → 접수되면 `result`(제목 "청약을 접수했습니다" + `SubscriptionCard applied`) + `resultActions`("내 투자에서 보기").
- 수량 검사 `checkSubscriptionUnits(text, { min, max, unitPrice, limitWon })` — 위 한도 = 모집 수량과 투자한도 ÷ 1주 가격 중 작은 쪽, 오류 "1주 이상 500주 이하로 적어 주세요."(투자한도면 앞에 "투자한도(500만 원)를 넘습니다."). 서버가 다시 검사한다(422 · 409).
- 하지 않는 것: 기대 수익 · 수익률을 시트에(청약 결정 자리에 수익 숫자 금지 — 위험 고지만), 확인 체크를 미리 켜기, 청약금을 "결제 · 구매"라 쓰기.

**SubscriptionCard** — 청약 한 건(내 투자 · 청약 결과). 머리(종목 이름 링크 · 코드 · 상태 배지 `subscriptionStatus`: applied "청약 접수"(neutral · Clock) · allocated "배정 완료"(success · CheckCircle2) · refunded "전액 환급"(neutral · RotateCcw)) → 숫자 칸(`surface-2`: 청약 52주 · 520,000원 / 데모 신탁(모의 연동) 보관 520,000원 / 가름 / **배정 40주 · 400,000원**(굵게) / 환급(모의) 120,000원 / 배정 방식 "안분 배정(1주 단위 버림) · 76.9%") → applied 면 안내 한 줄 → `StepList`(청약 접수 → 배정 확정 "증권사가 요청하고 운영자 · 신탁이 승인" → 토큰 받기(Solana devnet) → 남은 청약금 환급(모의)) → 토큰 전송 `TxSignature`("배정분 토큰 받기", 처리 중 · 성공 · 실패(`rejection` 두 겹) · replay).
- api.md §5.3 `Subscription` 과 짝: `status.code` → `toSubscriptionStatus`, `allocation.{units, amount, refund, ratio.pct → ratioPct, method, confirmedAt}`, `token.{signature, explorerUrl, source}`, `custody.{label, deposited}`. `allocationMethodLabel(method)`: pro_rata "안분 배정(1주 단위 버림)" · full "전량 배정".
- 하지 않는 것: 환급 · 배정 금액을 화면에서 빼서 만들기(백엔드 값), "당첨"이라 쓰기, 배정 전 상태에 예상 배정 수량을 지어내기.

**ShareLinkCard** — 공연 알리기 · 공유 링크. 제목 "공연 알리기" → 링크가 있으면 링크 칸(`surface-2` · 모노 · 앞 `https://` 생략 · 끝 줄임 · 복사 44px) + `Button secondary` "친구에게 공연 알리기"(Web Share → 안 되면 복사, 쓰는 쪽), 없으면 "내 공유 링크 만들기"(로그인 전이면 `action` — "로그인하고 링크 만들기") → **고지 한 줄 "공유 링크는 예매 · 방문에만 쓰이고, 청약을 권유한 대가는 없습니다."(ShieldAlert + 14px `fg`, 늘 — 백엔드 `reward.note` 를 주면 그 글)** → (있으면) "이 링크로 예매 3건 · 5장" + `FlagBadge virtual "가상 예매 데이터"` — api `shareLink.stats.bookings`(건) · `tickets`(장) 그대로(`visits` "방문 ○회"는 백엔드가 세면 쓰는 자리, 지금은 없음).
- 하지 않는 것: 보상 · 적립 · 포인트 숫자, "친구가 청약하면" 같은 문구, 청약자 수를 공유 성과로 보이기(R4.2 — 예매 · 방문만 센다).

**TransferForm · TransferSheet** — 내 지갑 · 보내기. 첫 줄 안내(Info + 14px `fg`) "받는 지갑이 이 종목의 허가 목록(KYC 화이트리스트)에 없으면 체인(Transfer Hook)이 거부합니다. 거부된 전송도 devnet 에 기록됩니다." → 보낼 종목(`Select`, "WAVE-27 · 보유 40주") → 받는 주소(`Input` 모노, 도움말 "Solana devnet 공개키. 개인키 · 시드 문구는 어디에도 넣지 마세요.") → (데모) "데모 지갑으로 채우기" 단추들(`suggestions` — 이름 + "허가 목록 등록" / "허가 목록 밖", 44px, 고른 것은 `aria-pressed` + 핑크 테두리) → 수량(뒤 "주", 도움말 "보유 40주") → 한 줄 "devnet 시험 전송입니다 — 실제 자산이 아닙니다. 권리의 정본은 전자등록 계좌부이고, 솔라나는 실행 · 투명성 기록입니다."
- TransferSheet: 아래 고정 primary "10주 보내기"(입력이 맞을 때만) + 보내는 중 "체인 응답을 기다리는 중입니다. 수십 초 걸릴 수 있습니다." → 결과(`result` — 제목 "보낸 결과"): `TxSignature` 성공 또는 **실패 + `rejection`(① Token-2022 · ② Transfer Hook 두 겹, 8.5 문구 그대로)**, replay 면 "사전 실행". 결과 행동 "다시 보내기" · "닫기".
- 검사(화면 편의): `isSolanaAddress`(base58 32~44자), `checkTransfer`(자기 지갑으로 · 보유 수량 넘기 막기 · `allowed` — 공개키가 아니어도 받는 이름). api `to` 는 공개키 또는 데모 지갑 이름(`investor-b` · `investor-x`)이라, `suggestions[].address` 에 이름을 넣으면 그 이름은 통과한다(TransferForm · TransferSheet 가 알아서). **허가 목록 밖 주소는 막지 않는다** — 체인이 거부하는 것을 보이는 것이 데모의 중심이다(원칙 ⑦).
- 하지 않는 것: 거부를 토스트로만, "전송 실패"만 쓰고 누가 거부했는지 빼기, 받는 주소를 줄여서만 보이기(입력은 전체).

**GoogleSignInSlot · AuthDivider · DemoAccountList** — 투자자 로그인(D-31 · D-26).
- **GoogleSignInSlot**: "Google 로 로그인" 단추 **자리**. 단추는 Google Identity Services(GIS)가 이 자리에 그린다 — **라이브러리 · 앱이 Google 로고 · 단추를 다시 그리거나 색 · 글꼴 · 모서리를 바꾸지 않는다**(Google 브랜드 지침). `renderButton` 값은 `GOOGLE_BUTTON_OPTIONS`(`theme: "outline"` 흰 단추 — 다크 바탕에서 가장 잘 보임, `size: "large"`, `text: "signin_with"`, `shape: "rectangular"`, `locale: "ko"`) + `width` = 자리 폭(최대 400px). 자리 높이 44px, 단추 아래 안내 `GOOGLE_SIGNIN_NOTE` "Google 이 확인한 이메일로 데모 투자자 계정을 만듭니다. Google 비밀번호는 BUSTAR 에 오지 않습니다."(12px 아래로 내리지 않음 — 13px `fg-body`). `state` loading(같은 높이 Skeleton + 낭독기 "Google 로그인 단추를 불러오는 중") · ready · error(`Alert warning` "Google 로그인을 불러오지 못했습니다" + 데모 투자자 안내). `placeholder`: 갤러리 · 시험 전용 점선 자리("Google 로그인 단추 자리 — Google Identity Services 가 그립니다") — Google 단추를 흉내 내지 않는다.
- **Google 설정이 없으면(`google.enabled: false`) 이 자리를 두지 않는다** — 비활성 단추 · "준비 중" 글을 두지 않고 데모 투자자 목록만.
- **AuthDivider**: 로그인 방법 사이 "또는"(13px `fg-muted` + 양쪽 1px `line`).
- **DemoAccountList**: 제목 "데모 투자자로 둘러보기" + 안내 "가입 없이 준비된 가상 투자자로 들어갑니다(공개 데모 계정)." + 줄마다 단추(56px · 테두리 `line-strong`): 사람 아이콘 · 이름 · `KycBadge` · 한 줄 설명(이 계정으로 볼 수 있는 것) · 오른쪽 화살표, 누르면 로그인(`pendingId` 면 도는 아이콘 + "로그인하는 중", 다른 줄은 비활성).
- 하지 않는 것: Google 단추 옆에 우리 핑크 primary 를 같은 무게로 두기(로그인 화면의 첫 행동은 Google 단추 하나, 데모는 목록), 아이디 · 비밀번호 가입 양식(D-31 로 뺌 — 데모 계정 비밀번호 로그인은 목록 단추 안에서 처리), Google 계정 사진 · 이름을 지갑 증거처럼 쓰기.

### 7.7 아직 없는 것 [다음 판]

필요한 화면 순서대로 만든다: 쪽 넘김(Pagination) · 단계 진행 표시(발행 ①~⑤ 가로) · 파일 첨부(근거 문서) · 날짜 선택 · 툴팁 · 드롭다운 메뉴 · 검색 입력 · 투자자 혜택 칸.

## 8. 문구와 어조

### 8.1 어조

- **투자자 앱:** "-습니다 · -세요" 존댓말, 짧은 문장, 사실만. 수익을 약속하거나 부추기는 말(대박 · 기대 수익 · 지금 아니면)을 쓰지 않는다. 감탄 부호 · 이모지 금지.
- **백오피스:** 명사형 · "-합니다". 무엇이 · 왜 · 다음에 무엇을.
- 숫자는 근거와 함께: "판매율 37.5% 미만이면 원금 손실(후순위 2억 원 소진 뒤)".

### 8.2 용어 표

| 쓰는 말 | 쓰지 않는 말 | 뜻 · 쓰는 곳 |
|---|---|---|
| 청약 · 청약하기 | 구매 · 투자 신청 · 투자하기 | 증권을 사겠다고 신청. **단추는 "청약하기"**(덱의 "투자하기"를 바꿈) [기본안] |
| 배정 | 당첨 | 청약 수량 중 실제로 받는 수량을 확정 |
| 공시 · 수시공시 | 공지 · 소식(증권 정보에) | 투자자에게 알려야 하는 정보. 행사 소식이 공시를 겸할 때도 이름은 "공시" |
| 정산 | 결산 | 행사가 끝난 뒤 매출 · 비용 확정 |
| 분배 | 배당 · 이자 · 수익금 지급 | 정산 이익을 보유 비율로 나눠 보냄 |
| 소각 | 폐기 · 삭제 | 청산 뒤 토큰을 없앰 |
| 원금 비보장 | 원금 보장 아님 · 손실 가능성 있음(흐린 말) | 늘 이 말로. 문장은 "원금이 보장되지 않습니다" |
| 판매율 | 티켓 판매 퍼센트 · 매진율 | 티켓 판매 매수 ÷ 판매 가능 매수 |
| 손익분기 판매율 | BEP · 손익 라인 | 이보다 낮으면 영업손실(65.3%) |
| 원금 손실 시작 판매율 | 손실 라인 · 위험선 | 이보다 낮으면 후순위가 소진되고 원금 손실(37.5% 미만) |
| 후순위 자기투자 | 안전장치 · 보증 | 발행인이 먼저 손실을 흡수하는 돈(2억 원). "보증"이 아니다 |
| 혜택(증권과 별도) | 리워드 · 배당 혜택 · 투자 혜택 | 선예매 · 굿즈. 증권 권리가 아니다 |
| 공유 링크 | 추천 보상 · 리퍼럴 · 친구 초대 보상 | 예매 · 방문에만. 청약 권유 대가 없음 |
| 예매 · 예매하기 | 티켓 구매 | 행사 표 사기(예매처 · 모의 연동) |
| 종목 · 행사 | 상품 · 딜 | 투자자 앱에서 증권은 "종목", 행사 내용은 "행사" |
| 가상 데이터 | 더미 · 샘플 · 테스트 | 화면의 회사 · 행사 · 수치 |
| 모의 연동 | 연동됨 · 실시간(외부 기관에) | DART · 예탁원 · 신탁 · 증권사 · 예매처 |
| AI 초안 | AI 작성 완료 · 자동 확정 | 사람 승인 전 |
| 사전 실행(배지) · 대체 기록(상태) | 시뮬레이션 · 녹화 · 리플레이 | 라이브 대신 미리 남긴 트랜잭션(게이트웨이 `source: "replay"`) |
| 대체 응답(배지) · 규칙 문장 | 기본 응답 · 오프라인 AI | STAR Agent 가 AI 대신 규칙으로 만든 문장(`agent.source: "fallback"`). AI 초안이라 부르지 않는다 |
| 캐시 응답 | 저장본 · 재사용 | 같은 입력의 이전 AI 응답(`agent.source: "cache"`) |
| 가상 원화(vKRW) | 원 · 원화 · 코인 · 포인트 | 분배에 쓰는 devnet 가상 원화 토큰. 실제 원화 아님. 금액 뒤 "vKRW" |
| 정산 원장 | 매출 장부 · 정산표 | 예매처 · PG 가상 매출이 쌓이는 백엔드 원장(S8 → S9 입력) |
| 가상 판매 배치 | 판매 시뮬레이션 · 자동 판매 | 가상 예매 데이터를 원장에 넣는 백엔드 일(S8). 화면 단추는 "가상 판매 넣기" |
| 허가 목록(KYC 화이트리스트) | 화이트리스트 단독 · 블랙리스트 | 이 종목을 주고받을 수 있는 지갑 목록. 제목은 "허가 목록", 설명 첫 번째에 "(KYC 화이트리스트)"를 한 번 붙인다(덱 08 과 잇기) |
| 계정 잠김(동결) | 계정 정지 · 차단 | KYC 승인 전 토큰 계정의 기본 상태(Token-2022 Default Frozen) |
| 증권신고서와 함께 공시 | 비공개 · 준비 중 · 추후 공개 | 승인 전 종목의 위험 숫자 자리(D-24) |
| 행사 홍보 · 투자 광고 · 반려 / 처리: 준법 심사 | 광고 승인 · 마케팅 OK | 홍보 문구 분류(D-11 기본안) |
| 적극추진 · 조건부추진 · 구조보완 · 보류 | 합격 · 불합격 · A등급 | STAR Score 판정 |
| 작성완료 · 확인필요 · 근거첨부 · 누락 | 완료 · 에러 | 신고서 항목 상태 |
| Maker · Checker | 담당자 · 결재자(섞어 쓰기) | 요청한 사람 · 승인할 사람(처리 주체 분리) |
| 탐색기 | 익스플로러 · 블록 스캔 | Solana Explorer(devnet) |
| Google 로 로그인 | 구글 연동 · 소셜 가입 | 투자자 로그인(D-31). 단추 글은 Google 이 그린 것 그대로 |
| 데모 투자자 | 테스트 계정 · 게스트 | 공개 데모 계정(투자자 A · B · X, D-26). "데모 투자자로 둘러보기" |
| 수탁형 지갑 | 내 코인 지갑 · 전자지갑 · 계좌 | BUSTAR 가 키를 암호화해 보관하는 Solana devnet 개인 지갑(D-31). 늘 "실제 자산 아님"과 함께 |
| 지갑 주소(공개키) | 지갑 번호 · 계좌번호 | 공개해도 되는 주소. 개인키 · 시드 문구는 어떤 화면에도 없다 |
| 투자자 확인(KYC) · 데모 KYC | 본인 인증 · 실명 인증 | 데모 KYC — 실제 신원 확인 아님. 운영자가 승인하면 허가 목록에 오른다 |
| 확인 대기 | 심사 중 · 검토 중(KYC 에) | KYC 신청 뒤 운영자 승인 전 |
| 청약금 · 신탁 보관(모의) | 입금 · 결제 · 예치금 | 청약할 때 내는 돈 — 데모 신탁에 보관(모의 연동, 실제 돈이 오가지 않음) |
| 안분 배정 | 추첨 · 당첨 · 비례 분배 | 초과청약이면 청약 수량 비율로 나눠 배정(1주 단위 버림, 덱 04② "1.3배 안분") |
| 환급 | 환불 · 반환금 | 배정되지 않은 청약금을 돌려줌(모의) |
| 토큰 받기 | 코인 지급 · 에어드롭 | 배정분을 devnet 에서 내 지갑으로 보냄 |
| 보내기 | 송금 · 이체 · 출금 | 내 지갑의 종목 토큰을 다른 지갑으로(devnet, 체인이 허가 목록을 검사) |
| 받은 분배 | 수익금 · 배당금 · 이자 | 정산 뒤 받은 가상 원화(vKRW) |

### 8.3 단추 문구

동사로 끝내고 2~6자: 청약하기 · 예매하기 · 공유하기 · 승인 · 반려 · 발행하기 · 배정 확정 · 분배 실행 · 소각 실행 · 다시 시도 · 근거 보기 · KYC 신청하기 · 보내기 · 다시 보내기 · 내 공유 링크 만들기 · 승인 · 철회(KYC). 금액 · 수량이 정해진 행동은 앞에 붙인다("520,000원 청약하기" · "10주 보내기"). 확인 창의 단추는 "확인" · "예" 단독으로 쓰지 않고 할 일을 적는다.

### 8.4 빈 상태 · 불러오는 중 · 오류

| 경우 | 꼴 | 예 |
|---|---|---|
| 빈 상태 | 무엇이 없다 + 언제 생긴다 + (행동) | "아직 공시가 없습니다. 판매율 · 수시공시가 올라오면 여기에 쌓입니다." |
| 불러오는 중 | 무엇을 + 불러오는 중 | "판매율을 불러오는 중" · "AI 가 신고서 초안을 쓰는 중(최대 30초)" |
| 오류(일반) | 무엇이 안 됐다 + 왜(아는 만큼) + 다음 행동 | "점수를 불러오지 못했습니다. 잠시 뒤 다시 시도해 주세요." [다시 시도] |
| 입력 오류 | 무엇이 + 어떻게 고치나 | "사업비는 0보다 큰 숫자로 적어 주세요." |
| 체인 실패 | 무엇이 실패 + 누가 거부(겹) + 사유 + 증거 | "비인가 지갑 전송 · 실패" / "허가 목록 거부 — 받는 지갑이 이 종목의 허가 목록(KYC 화이트리스트)에 없습니다." + 검사 순서 + 서명 · 탐색기(8.5) |
| 대체 경로 | 무엇을 대신 보였나 | "LLM 응답이 늦어 저장된 응답(캐시)을 보여 줍니다." + `FlagBadge cached` / "규칙 기반 대체 응답 — AI 응답 시간 초과" + `FlagBadge fallback` / "미리 실행해 devnet 에 남긴 기록입니다 — 방금 실행한 결과가 아닙니다." + `FlagBadge pre-executed` |
| 빈 차트 · 분배 전 | 무엇이 없다 + 무엇을 하면 생기나 | "아직 판매 기록이 없습니다. 가상 판매 배치를 돌리면 판매율이 쌓입니다." / "아직 분배 전입니다. 정산을 확정한 뒤 분배를 실행합니다." |
| 공시 전 숫자 | 무엇이 + 언제 공개되나 | "증권신고서와 함께 공시" + 설명 "손익분기 · 원금 손실 시작 판매율과 발행인 후순위 금액은 증권신고서가 승인되면 함께 공시합니다." |
| 로그인 필요(내 투자 · 내 지갑) | 무엇을 보려면 + 행동 | "로그인하면 내 청약 · 보유를 볼 수 있습니다." [로그인] |
| 지갑 만들기 | 무엇을 하는 중 / 실패 + 다음 행동 | "지갑을 만들고 있습니다" / "지갑을 만들지 못했습니다" + 백엔드 사유 [다시 시도] / "지금은 지갑을 더 만들 수 없습니다" + 사유 [다시 시도] + 데모 투자자 안내 |
| KYC 상태 | 지금 상태 + 다음에 무엇이 | 전: "청약하려면 투자자 확인(KYC)을 신청해 주세요. 데모 KYC 라 실제 신원을 확인하지 않고, 운영자가 승인하면 끝납니다." / 대기: "운영자가 확인하고 있습니다. 승인되면 내 지갑이 종목의 허가 목록(KYC 화이트리스트)에 오르고 토큰 계정 잠김이 풀립니다." / 반려 · 철회: 사유 + 다시 신청 |
| 빈 보유 · 청약 | 무엇이 없다 + 언제 생긴다 | "아직 청약한 종목이 없습니다. 모집중인 종목에서 청약하면 여기에 쌓입니다." / "아직 받은 분배가 없습니다. 행사가 끝나고 정산 · 분배가 되면 여기에 들어옵니다." |

### 8.5 체인 거부 문구

게이트웨이 `error.layer` · `error.code`(docs/chain-api.md §3.3)를 화면 문구로 바꾸는 표 — 문구의 정본은 이 표다(게이트웨이 `message` 는 표에 없는 코드일 때만). `@bustar/ui` 의 `describeChainRejection(layer, code, side)` 가 이 표를 구현한다.

| `layer` | `code` | 제목 | 설명 | 검사 순서 |
|---|---|---|---|---|
| token-2022 | `ACCOUNT_FROZEN` | KYC 전 — 계정 잠김 | 받는(보내는) 지갑의 토큰 계정이 잠겨 있습니다(KYC 승인 전 동결). Transfer Hook 까지 가지 않았습니다. — `error.frozen` 으로 받는 · 보내는 쪽을 고른다 | ① 거부 · ② 가지 않음 |
| token-2022 | `INSUFFICIENT_FUNDS` | 보유 수량 부족 | 보내는 지갑의 보유 수량이 모자랍니다. | ① 거부 · ② 가지 않음 |
| token-2022 | 그 밖 | Token-2022 거부 | 토큰 프로그램이 전송을 거부했습니다. 체인 로그를 확인해 주세요. | ① 거부 · ② 가지 않음 |
| hook | `RECIPIENT_NOT_WHITELISTED` | 허가 목록 거부 | 받는 지갑이 이 종목의 허가 목록(KYC 화이트리스트)에 없습니다. Transfer Hook 이 거부했습니다. | ① 통과 · ② 거부 |
| hook | `SENDER_NOT_WHITELISTED` | 허가 목록 거부 | 보내는 지갑이 이 종목의 허가 목록(KYC 화이트리스트)에 없습니다(KYC 철회 등). Transfer Hook 이 거부했습니다. | ① 통과 · ② 거부 |
| hook | `RECIPIENT_LIMIT_EXCEEDED` | 보유 한도 초과 | 전송 뒤 받는 지갑의 보유 수량이 한도를 넘습니다. Transfer Hook 이 거부했습니다. | ① 통과 · ② 거부 |
| hook | `SENDER_RESTRICTED` | 처분 제한 | 보내는 지갑의 보유분에 처분 제한이 걸려 있습니다. Transfer Hook 이 거부했습니다. | ① 통과 · ② 거부 |
| hook | `NOT_TRANSFERRING` | 우회 호출 차단 | 토큰 전송 밖에서 Transfer Hook 을 부른 시도를 막았습니다. | ① 통과 · ② 거부 |
| hook | `UNAUTHORIZED` | 권한 없음 | 권한자가 아닌 서명으로 허가 목록을 바꾸려 했습니다. | ① 통과 · ② 거부 |
| hook | 그 밖 | Transfer Hook 거부 | Transfer Hook 규칙이 전송을 거부했습니다. 체인 로그를 확인해 주세요. | ① 통과 · ② 거부 |
| associated-token · system · runtime | — | 체인 실행 실패 | 트랜잭션이 체인에서 실패했습니다. 체인 로그를 확인해 주세요. | 없음 |
| gateway | — | 체인에 보내지 못함 | 요청이 체인에 가기 전에 멈췄습니다. 서명은 없습니다. | 없음 |
| rpc | — | 체인 응답 없음 | 체인(RPC)이 응답하지 않아 결과를 확인하지 못했습니다. 같은 요청으로 다시 시도해 주세요. 서명은 없습니다. | 없음 |

- 제목은 단추 · 배지처럼 마침표 없이, 설명은 문장으로 마침표.
- 데모(S9)의 두 장면: 비인가 지갑 X → "허가 목록 거부"(① 통과 · ② 거부), KYC 전 지갑 → "KYC 전 — 계정 잠김"(① 거부 · ② 가지 않음). 발표 문구도 이 둘을 섞지 않는다.

## 9. 규제 표시 규칙

**규제 표시는 장식에 지지 않는다.** 지우거나 · 접거나 · 흐리게(투명도 · 비활성 색 · 12px 미만) 하지 않는다. 이미지로 넣지 않는다(낭독기 · 번역이 읽어야 한다).

| 무엇 | 어디에 | 어떻게 |
|---|---|---|
| **원금 비보장** | 투자자 앱 종목 페이지 첫 화면 안(히어로 바로 아래), **청약 단추 바로 위 한 줄**, 청약 시트 안(체크 확인, 미리 체크 금지), 바닥글 | `Alert variant="regulatory"` 제목 "원금이 보장되지 않습니다"(16px · 700 · `fg`), 본문 14px `fg`. 하단 고정 줄은 방패 아이콘 + 13px `fg` |
| **손실 시작 판매율 · 손익분기** | 종목 페이지 숫자 칸 · 판매율 막대, 콘솔 STAR Score 시뮬레이션, 신고서 요약 첫 장 | `StatTile`(손실 시작은 `tone="risk"`) + 막대 기준선 · 범례. **수익률이 보이는 화면에서는 같은 크기 · 같은 컴포넌트로 나란히**. 종목 페이지는 `RiskSummary` |
| **승인 전 위험 숫자(D-24)** | 공개 종목 페이지(로그인 없음) — 승인(⑤) 전 종목 | 손익분기 · 손실 시작 · 후순위 · 수익률 숫자를 싣지 않고 `RiskSummary state="pending"` — 칸마다 "증권신고서와 함께 공시". 원금 비보장 고지 상자 · 하단 고정 줄은 **그대로 둔다**(문구만 숫자 없는 꼴로). 판매율 막대는 기준선 없이 + 한 줄 "손익분기 · 원금 손실 시작 기준선은 증권신고서와 함께 공시합니다." |
| **STAR Score(D-25)** | 투자자 앱 · 공개 페이지에는 **두지 않는다** | 점수 · 판정 배지 · 10지표 · "보강 시 78점" 모두. 백오피스(발행사 · 운영 · 증권사 · 신탁)에서만 |
| **투자 위험 고지(투자 광고)** | STAR Stage 에서 "투자 광고"로 분류된 문구의 미리보기 · 게시본 | 문구 바로 아래 고지 상자(`Alert regulatory`). 행사 홍보 문구에는 붙이지 않는다(분류로 나눈다) |
| **혜택은 증권과 별도** | 종목 페이지 혜택 줄, 혜택 안내 | 라벨에 "(증권과 별도)"를 붙이고 한 줄 설명 "증권 권리가 아닌 별도 소비자 혜택입니다. 내용과 한도는 신고서에 적습니다." |
| **공유 보상은 예매에만** | 공유 단추 아래 · 공유 시트 | "공유 링크는 예매 · 방문에만 쓰이고, 청약을 권유한 대가는 없습니다." |
| **가상 데이터 · 모의 연동** | **모든 화면** 바닥글, 외부 기관 이름 옆 | `DataNotice` + `FlagBadge kind="virtual" / "mock"`("DART 제출" 옆 "모의 연동") |
| **AI 초안** | AI 가 쓴 문단 · 분류 · 근거 옆, 승인 전 | `FlagBadge kind="ai-draft"`, 승인 뒤에도 "AI 초안 · 승인 Checker" 이력 |
| **대체 경로** | 캐시 응답 · 대체 응답(규칙 문장) · 사전 실행 트랜잭션을 쓴 곳 | `FlagBadge kind="cached" / "fallback" / "pre-executed"`, TxSignature `source="replay"` |
| **가상 원화(vKRW)** | vKRW 금액이 보이는 모든 묶음(S9 정산 요약 · 분배 서명 목록 · 투자자 앱 분배 받은 칸) | `VirtualCurrencyNotice` — "가상 원화(vKRW) · 실제 원화 아님". 금액 단위는 "vKRW"("원" 금지) |
| **가상 판매 데이터** | S8 판매율 차트 · 정산 원장 | `FlagBadge virtual label="가상 예매 데이터"` + `FlagBadge mock label="예매처 · 모의 연동"` |
| **실제 행사명** | 파이프라인 · 예시 목록 | "예시" 꼬리표(불꽃축제 · BIFF · 부락페) |
| **데모 서비스(로그인)** | 투자자 로그인 화면 첫 화면 안 | `Alert regulatory` "데모 서비스입니다 — 실제 금융 계정이 아닙니다" + 본문(가상 데이터 · devnet · 원금 비보장) |
| **수탁형 지갑 · 실제 자산 아님** | 지갑 공개키가 보이는 모든 곳(내 지갑 · 첫 지갑 만들기 · 로그인 설명) | `CustodialWalletNotice`(line 14px `fg` / box). 키는 BUSTAR 가 암호화해 보관 · Solana devnet · 실제 자산 아님 |
| **데모 KYC** | KYC 칸 · KYC 신청 · 콘솔 KYC 대기 목록 | `FlagBadge mock "데모 KYC · 실제 신원 확인 아님"`. 실제 신원 정보를 받는 칸을 두지 않는다 |
| **청약금 신탁 보관(모의)** | 청약 시트 · 청약 결과 · 콘솔 배정 | 보관처 이름 + `FlagBadge mock`. 환급 옆 "(모의)" |

하지 않는 것: "연 20% 수익 기대" 같은 수익 강조 문구(반려 예시 PRM-032 를 보여 줄 때만 인용부호 안에), 큰 초록 % · 폭죽 · 반짝임, 수익률을 첫 화면 가장 큰 숫자로, 고지를 바닥에만, 고지 자리에 "자세히" 링크만.

## 10. 체인 표시 규칙

- **줄임:** 주소는 앞 4 · 뒤 4(`5Kx4…a9fQ`), 서명은 앞 6 · 뒤 6, 가운데 "…"(U+2026). 전체 값은 `title` · 복사 · 낭독기로 준다. 모노 글꼴.
- **복사:** 주소 · 서명 옆에 복사 단추, 결과는 낭독기("복사했습니다")와 아이콘(✓ 2초).
- **탐색기 링크:** Solana Explorer devnet(`https://explorer.solana.com/tx/<서명>?cluster=devnet`, 주소는 `/address/<주소>?cluster=devnet`), 새 창 + "(새 창)" 낭독 + 바깥 링크 아이콘. 링크 글자 "탐색기에서 보기".
- **상태:**

| 상태 | 색 · 아이콘 · 글자 | 칸 | 꼭 같이 |
|---|---|---|---|
| 성공 | success · CheckCircle2 · "성공" | 기본 테두리 | 서명 · 탐색기 |
| 실패 | danger · XCircle · "실패" | 위험 테두리 | **사유 — 체인 거부면 `ChainRejection`(누가 거부했나 · 8.5 문구 · 코드 · 체인 로그)** · 서명 · 탐색기 |
| 처리 중 | neutral · 도는 Loader · "처리 중" | 기본 테두리 | "체인 응답을 기다리는 중입니다." |
| 대체 기록 | warning · History · "대체 기록" | 경고 테두리 | 사유 + `FlagBadge pre-executed` · 원래 서명 · 탐색기 |

- **출처(`source`)는 상태와 따로 적는다.** 게이트웨이 `source: "replay"` 면 성공 · 실패는 체인 기록 그대로 두고 `FlagBadge` "사전 실행" + 안내 줄 + "기록 시각"을 더한다(테두리: 실패 = 위험, 그 밖 = 경고). `live` 는 아무 표시도 더하지 않는다.
- **거부는 두 겹으로.** `error.layer` 가 `token-2022` 면 "KYC 전 — 계정 잠김"(Transfer Hook 까지 가지 않음), `hook` 이면 "허가 목록 거부" 등 Hook 규칙. 둘을 한 문구로 뭉치지 않는다(8.5).
- 체인에 가지 않은 오류(`gateway` · `rpc`)는 서명 · 탐색기 칸 없이 "서명 없음"을 적는다 — 없는 서명을 지어내지 않는다.

- **네트워크:** 늘 "Solana devnet"을 적는다(메인넷처럼 보이지 않게). 보라 · 초록 점은 이 표식에만.
- **권리의 정본:** 체인 화면 · 발행 화면에 한 줄 — "권리의 정본은 전자등록 계좌부이고, 솔라나는 실행 · 투명성 기록입니다."(덱 08).
- **비밀:** 개인키 · 시드 문구 · 키 파일 경로 · 암호화된 키 · 키 버전을 어떤 화면에도 보이지 않는다. 수탁형 지갑(D-31)에는 "개인키 보기 · 내보내기" 기능을 두지 않는다. 입력 칸 도움말에 "개인키 · 시드 문구는 어디에도 넣지 마세요."
- **투자자가 보낸 전송도 두 겹으로.** 내 지갑 · 보내기의 결과는 콘솔과 같은 `TxSignature` + `ChainRejection`(8.5 문구 그대로). 허가 목록 밖 주소로 보내는 것을 화면이 미리 막지 않는다(체인이 거부한다) — 형식이 틀린 주소 · 자기 지갑 · 보유 수량 초과만 화면이 막는다.
- **읽은 곳 · 시각:** 지갑 · 보유 숫자에는 어디서 읽었는지(체인에서 읽은 값 · BUSTAR 원장 기준)와 시각(· slot)을 붙인다.

## 11. 모바일 웹뷰 규칙

- `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">`. 확대를 막지 않는다(`user-scalable=no` 금지). `theme-color #0b0b0d`.
- **안전 영역:** 머리말은 위(`pt-safe`), 하단 탭 · 하단 고정 행동 · 시트 · 토스트는 아래(`pb-safe` · `pb-safe-3`)를 비운다.
- **하단 고정 행동 줄:** 종목 페이지 · 청약 흐름. 불투명 `bg` + 위 1px 선, 좌우 16px, 단추 52px(`size="lg"`) 둘(예매하기 secondary · 청약하기 primary), **단추 바로 위에 원금 비보장 한 줄**. 하단 탭과 함께 두지 않는다. 내용 맨 아래에 이 줄 높이만큼 여백.
- **터치:** 44px 이상, 터치 사이 8px 이상. 예외 하나 — Google 이 그리는 "Google 로 로그인" 단추(GIS `size: "large"`)는 40px 로 고정이라 크기를 바꾸지 않고(브랜드 지침) 44px 자리 가운데 두고 위아래 8px 이상 띄운다(WCAG 2.5.8 의 24px 는 넘는다).
- **글자:** 본문 16px, 입력 글자 16px 이상(iOS 확대 방지), rem 단위.
- **폭:** 360~480px 기준, 넘으면 가운데 정렬(`max-w-app`). 가로 스크롤 금지(장면 탭 줄 · 표만 예외).
- **링크:** 바깥 링크(예매처 · 탐색기)는 새 창 아이콘, 웹뷰가 바깥 브라우저로 열 수 있다.
- **뒤로:** 머리말 뒤로와 기기 뒤로가 같은 곳으로 간다. 시트 · 확인 창은 기기 뒤로 · Esc 로 닫힌다.
- **불러오는 중:** 첫 화면은 같은 모양의 Skeleton, 3초 넘으면 글자 안내.

## 12. 화면 유형별 레이아웃 · 화면 명세

### 12.1 투자자 앱 — 틀

- 홈: `AppHeader brand` → 장면 `Tabs pill`(전체 · FESTIVAL · STAGE · POP-UP) → `EventCard` 목록(모집중 · 오픈 예정) → `DataNotice` → `BottomNav`(홈 · 내 투자 · 예매 · 내 지갑) [확정].
- 종목 페이지: 아래 명세. 하단 탭 없이 하단 고정 행동 줄.
- 청약 시트: `SubscriptionSheet`(12.9).
- **로그인이 필요한 곳**(D-30 · D-31): 내 투자 · 내 지갑 · 청약하기 · KYC 신청 · 내 공유 링크 만들기 · 보내기. 홈 · 종목 페이지 · 예매(가상)는 로그인 없이 연다(api.md §5.1). 로그인 전에 이 탭 · 단추를 누르면 로그인(12.8)으로 보내고, 로그인 뒤 보던 곳으로 돌아온다(`?next=`). 탭 화면에서는 빈 상태 "로그인하면 내 청약 · 보유를 볼 수 있습니다." + [로그인].
- 머리말 오른쪽(로그인 뒤): 사람 아이콘 `IconButton` "계정" → 시트(이메일 · 데모 표시 · 로그아웃). 홈 머리말에 KYC 배지를 두지 않는다(내 지갑 · 청약 시트에서).
- 투자자 앱 어디에도 STAR Score(점수 · 판정 · 지표)가 없다(D-25). 계정 · 지갑 · 청약 화면도 같다.

### 12.2 화면 명세 — 투자자 앱 WAVE-27 종목 페이지(모바일)

목적: 행사 랜딩처럼 보고 → 위험을 먼저 이해하고 → 예매하거나 청약한다(S6). 갤러리 「화면 조합 · 투자자 앱」이 이 명세의 예시다.

| 순서 | 블록 | 컴포넌트 | 내용(가상 데이터, concept.md §5.1) |
|---|---|---|---|
| 1 | 머리말 | `AppHeader app` + `IconButton` | 뒤로 · "WAVE-27" · 공유 |
| 2 | 히어로 | `EventCover hero` + `SceneBadge` + `DdayBadge` + 제목 + `FlagBadge virtual` | FESTIVAL · 광안리, 모집중 D-12, "광안리 썸머 웨이브 페스티벌 2027", 해변 음악 페스티벌 2일 |
| 3 | **위험 먼저** | `RiskSummary`(= `Alert regulatory` + `StatTile` ×3) | 원금이 보장되지 않습니다 / 손익분기 65.3% · 원금 손실 시작 37.5% 미만(risk) · 발행인 후순위 2억 원. 승인 전이면 `state="pending"`(D-24). 360 × 740 에서도 고지 상자가 첫 화면 안에 들어오도록 히어로 바로 아래 |
| 4 | 핵심 숫자 | `StatTile` ×4 | 모집 4억 원 · 1주 1만 원 · 모집 4만 주 · 청산 2027.09 |
| 5 | 판매율 공시 | `Card` + `ProgressBar`(기준선 둘) + `FlagBadge mock` | 티켓 판매율 81.4%(예매처 · 모의 연동), 협찬 확정 2.0억 / 2.0억 원 |
| 6 | 수시공시 | `Card` + 목록 + `Badge` | 07.14 헤드라이너 확정 |
| 7 | 혜택(증권과 별도) | `Card` | 선예매 · 굿즈 + 별도 혜택 설명 |
| 8 | 공연 알리기 | `ShareLinkCard`(12.13) | 내 공유 링크(로그인 뒤) · 친구에게 공연 알리기 + "청약을 권유한 대가는 없습니다" |
| 9 | 내 보유(로그인 · 보유가 있을 때만) | `Card` + `HoldingRow` + `ChainAddress copySize="md"` | 보유 40주 · 40만 원, 토큰 계정 풀림 · 허가 목록 등록, 근거 서명, 내 지갑(Solana devnet) → 내 지갑 탭 링크 |
| 10 | 바닥글 | `DataNotice` | 화면 예시 · 가상 데이터 · 모의 연동 · 원금 비보장 상품 |
| 고정 | 하단 행동 줄 | 고지 한 줄 + `Button lg` ×2 | 원금 비보장 · 37.5% 미만이면 원금 손실 / 예매하기 · 청약하기 |

- 이 화면에 STAR Score(점수 · 판정 · 지표)를 두지 않는다(D-25).

상태:
- 불러오는 중: 히어로 · 숫자 칸 · 막대 자리를 `Skeleton` 으로(같은 크기). 고지 상자는 정적 글이라 먼저 보인다.
- 오류: 숫자 칸 자리에 `Alert danger` "종목 정보를 불러오지 못했습니다" + 다시 시도. 청약하기는 비활성 + 이유.
- **승인 전(D-24 — 백엔드가 위험 숫자를 싣지 않은 종목):** 순서 3 = `RiskSummary state="pending"`(칸 셋 모두 "증권신고서와 함께 공시", 고지 상자는 숫자 없는 문구로 그대로), 순서 5 = 판매율 막대에 기준선 · 범례 없이 + 한 줄 "손익분기 · 원금 손실 시작 기준선은 증권신고서와 함께 공시합니다.", 하단 고정 줄 = "원금 비보장 · 손실 시작 판매율은 증권신고서와 함께 공시". 청약하기는 비활성 + "증권신고서 승인 뒤 청약할 수 있습니다". 수익률은 어디에도 없다. 갤러리 「화면 조합 · 투자자 앱」의 "승인 전" 전환이 예시다.
- 모집 전 · 마감: `DdayBadge upcoming / closed`, 청약하기 대신 "오픈 알림 받기"(다음 판) · 비활성 + "모집이 끝났습니다".
- 판매율 연동 지연: 막대 옆 마지막 갱신 시각 + `FlagBadge mock`.
- 체인 대기 · 실패(청약 뒤 토큰 수령): 내 보유 칸에 `TxSignature pending / failed`.

### 12.3 백오피스 — 틀

- `Sidebar`(232px: ISSUE — 행사 등록 · ① STAR Score · ② 구조 설계 · ③ 증권신고서 · ④ 광고 심사 · ⑤ 승인 · 제출 / OPERATE — KYC · 청약 · 배정 · 매출 연동 · 정산 · 분배 · 공시) + `AppHeader console`(화면 제목 · 종목 · 오른쪽 행동) + 본문(12단, 최대 1200px) + `DataNotice` 바닥글.
- 앞 단계 승인 전의 메뉴는 `status="locked"` + 이유("⑤ 승인 뒤에 열립니다").
- `ToastViewport placement="console"`(오른쪽 아래, 최대 400px).
- 화면별 주요 컴포넌트: ③ 신고서 = `Checklist` + 본문 + `DiffBlock` + `FlagBadge ai-draft` + 승인 `ConfirmDialog` / ④ 광고 심사 = `AdReviewItem` 목록 + `Textarea` 즉석 분류 / STAR Launch(S7 · S9, T13) = `TxSignature` 목록(mint · 인가 전송 성공 · **비인가 전송 실패 — `rejection` hook "허가 목록 거부"** · (선택) KYC 전 전송 실패 — `rejection` token-2022 "KYC 전 — 계정 잠김" · 분배 · 소각) + `ChainAddress`, 대체했으면 같은 칸에 `source="replay"` / 운영 = `ApprovalItem` + `ReconcileSummary`.

### 12.4 화면 명세 — 발행 콘솔 ① STAR Score 72점(데스크톱)

목적: 이 행사가 증권이 되는지 점수와 손실 시작점으로 판단하고, 보강 장치를 켜 재채점한다(S2). 갤러리 「화면 조합 · 발행 콘솔」이 예시다.

| 자리 | 블록 | 컴포넌트 | 내용 |
|---|---|---|---|
| 왼쪽 7단 | 점수 | `Card` + `ScoreDial lg` | 72 · 조건부추진, 자산안정성 20/35 · 구조화 28/35 · 실행가능성 24/30, 보강 시 78점 |
| | 10지표 | `IndicatorGroup` ×3 + `IndicatorBar` ×10 | concept.md §3.1 표, 현금흐름 6/15 약한 지표 |
| | 보강 시뮬레이션 | `Card inset` + `Toggle` ×3 | 발행인 후순위 2억(기본 구조에 반영 · 잠김), 우천 취소보험 가입, 협찬 선입금 1.5억 확정 → 둘 다 켜면 현금흐름 +4 · 신용보강 +2 → 78 |
| 오른쪽 5단 | 판매율 시뮬레이션 | `Card` + `Slider`(기준선 37.5 · 65.3) + 구간 `Badge` | 기본 85% |
| | 위험 기준 | `StatTile` ×2 | 손익분기 65.3% · 원금 손실 시작 37.5% 미만(risk) |
| | 판매율 민감도 | `Table`(기본 행 selected) | 100 · 85(기본) · 60 · 30%, 손실 행 "원금 손실" 배지 — 수익률 값은 D-18 결정값 |
| 아래 12단 | 신고서 초안 요약 | `ChecklistSummary` + `Checklist` + `DiffBlock` | 8개 항목(이해상충 · 후순위 누락), 정정 diff v2 → v3 |

상태: 불러오는 중(점수판 · 막대 `Skeleton`), 재채점 중(점수 옆 `Spinner` "다시 채점하는 중", 이전 값 유지), LLM 근거 대기 · 캐시(`FlagBadge cached`), 채점 오류(`Alert danger` + 다시 시도), 70점 미만(판정 배지 "구조보완" + 다음 단계 단추 대신 "구조 보완 항목 보기").

### 12.5 화면 명세 — 발행 콘솔 ③ 신고서 · ④ 광고 심사 · ⑤ 승인(S3 · S4 · S5, 데스크톱)

| 화면 | 자리 | 컴포넌트 | 내용 · 규칙 |
|---|---|---|---|
| ③ 신고서(S3) | 왼쪽 7단 | `Card` + `ChecklistSummary total failed` + `Checklist` · `ChecklistItem no meta` | 목차 8개, 누락 "이해상충 · 발행인 후순위 투자" 굵게. 문단 출처 배지(ai-draft · fallback "규칙 문장") |
| | 오른쪽 5단 | `Card` + 본문 + 필수 점검 목록 + 고칠 칸(`Checkbox`) | 고른 항목의 문단(첫 문단은 규칙 문장 — 37.5% · 65.3% · 2억), 실패 점검의 `message` + 고치는 칸 |
| | 아래 12단 | `DiffBlock from to counts` + `DiffSection` + `DiffLine` + `DiffMark` | 정정 diff v2 → v3: "− 기본 판매율 가정 95%" / "+ 기본 판매율 가정 85%"(근거: 전년 동급 행사 판매율) / "+ 판매율 37.5% 미만 시 원금 손실 문구" |
| ④ 광고 심사(S4) | 왼쪽 7단 | `Card` + `AdReviewItem` ×3(+ 즉석 1) | PRM-031 행사 홍보 · PRM-032 반려(`quote`) · PRM-033 투자 광고 · 준법 심사(`riskNotice` 투자 위험 고지), 출처 배지 |
| | 오른쪽 5단 | `Card` + `Field` · `Textarea` + `Button` "분류하기" | 즉석 문구 → `AdReviewItem kind="pending"` → 결과. 이 화면의 primary 는 "분류하기" 하나 |
| ⑤ 승인(S5) | 가운데 8단 | `Card` + `ApprovalItem`(Maker 발행사 → Checker 증권사, `detail` 신고서 v3 · 필수 점검 통과, `time`) + `ConfirmDialog` "승인" | 발행사 로그인: 단추 없음 + `actionNote`. 증권사 로그인: "승인" primary + 확인 창(제목 "증권신고서 v3 를 승인할까요?", 본문 "승인하면 공개 종목 페이지에 손익분기 · 원금 손실 시작 판매율이 공시되고 발행할 수 있습니다."). 승인 뒤: 상태 "승인" + `Alert success` + 다음 단계(STAR Launch 발행) 링크 |

공통 상태: 불러오는 중 `Skeleton`, AI 대기("AI 가 신고서 초안을 쓰는 중(최대 1분)"), 대체 응답 `FlagBadge fallback`, 409 `FILING_INCOMPLETE` → `Alert danger` + 실패 점검 목록, 409 `MAKER_CHECKER` → `actionNote` 문구.

### 12.6 화면 명세 — S8 판매율 공시(콘솔 데스크톱 · 투자자 앱 모바일)

목적: 가상 판매 배치가 돌 때마다 판매율이 오르는 것을 손익분기 65.3% · 원금 손실 시작 37.5% 선과 함께 본다(R4.3). S9 정산의 입력(원장)이 쌓이는 것을 보인다(R4.4).

| 앱 | 블록 | 컴포넌트 | 내용 · 규칙 |
|---|---|---|---|
| 콘솔 | 머리 행동 | `Button` "가상 판매 넣기"(primary 하나) + `FlagBadge virtual` | 백엔드 배치 한 번. 처리 중 `loading` |
| 콘솔 | 판매율 차트(8단) | `Card` + `SellThroughChart size="md"` | 점 = §5.6 `history[]`(label · shortLabel D-45 · sellThrough.pct), 기준선 둘 늘, `meta` = 가상 예매 데이터 · 예매처 모의 연동, `status` = `ZoneBadge zone={sales.zone}`, `footnote` = 판매 매수 · 배치 `batchesDone`/`batchesTotal` · 다음 배치 |
| 콘솔 | 옆 칸(4단) | `StatTile` ×4 | 티켓 판매율(13,600장 / 16,000장) · 손익분기 판매율 65.3%(`risk`) · 원금 손실 시작 37.5% 미만(`risk`) · 정산 원장 합계(정확한 금액) — 모두 백엔드 값(§5.6 `sellThrough` · `breakEven` · `lossStart` · `revenue`), 위험 칸은 판매율 칸과 같은 크기 |
| 투자자 앱 | 판매율 공시 카드(12.2 순서 5) | `Card` + `SellThroughChart size="sm"` 또는 `ProgressBar` | 승인 뒤 = 기준선 둘, **승인 전 = `markersWithheld`**(선 · 범례 없이 한 줄), 수익률 없음 |

상태: 판매 기록 없음(`emptyText`), 불러오는 중(`Skeleton` 같은 높이), 배치 실패(`Alert danger` + 다시 시도, 차트는 이전 값 유지).

### 12.7 화면 명세 — S9 정산 · 분배 · 소각(콘솔 데스크톱)

목적: 정산 원장 합계에서 투자자 배분이 정해지고, 보유자별 분배 서명이 devnet 에 남고, 소각으로 공급량이 0 이 되는 것을 한 장으로 본다(R4.5 · R3.4 · R3.5). 갤러리 「화면 조합 · S8 · S9」가 예시다.

| 자리 | 블록 | 컴포넌트 | 내용 |
|---|---|---|---|
| 머리 | 화면 제목 · 행동 | `AppHeader console` + `Button` "분배 실행" 또는 "소각 실행"(단계에 맞는 primary 하나 — 되돌릴 수 없으니 `ConfirmDialog tone="danger"`) | 정산 · 분배 · 소각 |
| 본문 8단 | 정산 요약 | `SettlementSummary` | ① 원장 합계(§5.7 `revenue` · `projectCost` · `operatingProfit`) → ② 투자자 배분(`investor`) → ③ 분배 전 잔량 소각(`preBurn`) · 1주당 vKRW · 보유자별 분배 서명(`distribution.holders`) · 체인 밖 배정분(`offChain`, 원 · 모의) → ④ 소각 · 공급량 → 0(devnet 체인 위 40주 → 0, `supply`) |
| 본문 4단 | 증거 | `Card` + `ChainAddress`(mint · 분배 기록 계정) + 권리의 정본 한 줄(10장) + `ReconcileSummary`(있으면) | |
| 바닥 | 고지 | `DataNotice` + 9장 가상 원화 | |

상태: 분배 전(③ 빈 상태 + "분배 실행"), 분배 중(`TxSignature pending` "체인 응답을 기다리는 중입니다."), 분배 일부 실패(그 줄 상태 "실패" + 다시 시도 — 같은 요청 키로 이어 한다), 대체 기록(줄마다 "사전 실행"), 소각 전(④ 빈 상태 + "소각 실행").

### 12.8 화면 명세 — 투자자 앱 로그인 · 첫 지갑 만들기(모바일, D-31 · D-26)

목적: Google 로 들어오거나 데모 투자자로 둘러보고, 첫 로그인에 내 수탁형 지갑이 생기는 것을 쉬운 말로 본다. 갤러리 「화면 조합 · 투자자 계정」(`?screen=investor-login` · `?screen=investor-onboard`)이 예시다.

로그인(`/login`, 하단 탭 없음):

| 순서 | 블록 | 컴포넌트 | 내용 · 규칙 |
|---|---|---|---|
| 1 | 머리말 | `AppHeader app` + 뒤로 | "로그인" |
| 2 | 머리 | `Wordmark` + h1 + 한 줄 | "BUSTAR 투자자 로그인" / "부산의 공연 · 행사 종목을 보고 데모로 청약 흐름을 해 볼 수 있습니다." — 수익 · 기회 같은 말 없음 |
| 3 | 데모 고지 | `Alert regulatory` | 제목 "데모 서비스입니다 — 실제 금융 계정이 아닙니다" / 본문 "종목 · 수치는 가상 데이터이고, 지갑은 Solana devnet(시험용 네트워크)에 만들어집니다. 투자계약증권은 원금이 보장되지 않습니다." |
| 4 | Google 로 로그인 | `GoogleSignInSlot` | GIS 가 그린 공식 단추(`GOOGLE_BUTTON_OPTIONS`) + 안내 "Google 이 확인한 이메일로 데모 투자자 계정을 만듭니다. Google 비밀번호는 BUSTAR 에 오지 않습니다." **`google.enabled: false` 면 4 · 5 를 통째로 빼고 6 만** |
| 5 | 가름 | `AuthDivider` | 또는 |
| 6 | 데모 투자자 | `DemoAccountList` | 데모 투자자 A(KYC 완료 · "청약 · 배정 · 분배를 받은 투자자") · B(KYC 완료 · "보내기를 받을 수 있는 지갑") · X(KYC 전 · "허가 목록 밖 — 보내면 체인이 거부") — 공개 비밀번호로 바로 로그인(D-26) |
| 7 | 지갑 설명 | `CustodialWalletNotice variant="box"` | 로그인하면 devnet 에 내 지갑이 만들어진다 · 키는 BUSTAR 가 암호화해 보관 · 개인키를 보이거나 내보내지 않음 · 실제 자산 아님 |
| 8 | 바닥글 | `DataNotice` | 화면 예시 · 가상 데이터 · 모의 연동 · Solana devnet |

- 이 화면의 첫 행동은 Google 단추 하나다. 핑크 primary 를 두지 않는다(Google 단추와 무게를 다투지 않게). 데모 목록 단추는 테두리 줄.
- 상태: GIS 불러오는 중(같은 높이 `Skeleton`), GIS 실패(`GoogleSignInSlot state="error"` — 데모 목록은 그대로), 데모 로그인 중(줄에 도는 아이콘, 다른 줄 비활성). `POST /auth/google` 오류는 4 위에 `Alert live`(api.md §5.3.1):

| 코드 | 상자 | 글 |
|---|---|---|
| 401 `GOOGLE_TOKEN_INVALID` | danger | "Google 계정을 확인하지 못했습니다. 다시 시도해 주세요." |
| 403 `GOOGLE_EMAIL_UNVERIFIED` | danger | "Google 에서 이메일 확인을 마친 계정만 쓸 수 있습니다." |
| 503 `GOOGLE_UNAVAILABLE` | warning | "Google 확인 서버에 닿지 못했습니다. 잠시 뒤 다시 시도해 주세요." |
| 503 `GOOGLE_NOT_CONFIGURED` | — | Google 자리를 빼고 데모 목록만(설정이 없는 것과 같다) |
| 429 `SIGNUP_LIMIT_REACHED` | warning | "오늘은 새 계정을 더 만들 수 없습니다. 데모 투자자로 둘러볼 수 있습니다." + (`details.resetAt` 있으면) "○시 뒤 다시" — 이미 가입한 계정은 로그인된다 |
| 429 `RATE_LIMITED` | warning | "요청이 많습니다. ○초 뒤 다시 시도해 주세요."(`Retry-After`) |

첫 지갑 만들기(`/onboarding/wallet`, Google 첫 로그인 직후 — 데모 투자자는 지갑이 이미 있어 건너뛴다):

| 순서 | 블록 | 컴포넌트 | 내용 · 규칙 |
|---|---|---|---|
| 1 | 머리 | h1 + 한 줄 | "내 지갑을 만들고 있습니다" → (완료) "내 지갑이 생겼습니다" |
| 2 | 단계 | `StepList` | ① Google 계정 확인(완료 · 이메일) ② 지갑 키 만들기 · 암호화 보관(진행 중 `busy`) ③ 지갑 주소 받기 |
| 3 | 지갑 | `WalletCard state` | creating → ready(공개키 줄임 · 복사 44px · 탐색기 · Solana devnet · 수탁형 고지) / failed · limited(사유 + 다시 시도) |
| 4 | 다음 | `Button primary block`(ready 일 때만) | "KYC 신청하러 가기"(KYC 전) 또는 "홈으로"(완료) + `ButtonLink secondary` "내 지갑 보기" |

- 지갑은 백엔드가 Google 첫 로그인 응답(`created: true` · `wallet`)과 함께 만든다. `wallet.status` 가 ready 면 바로 완료 화면, pending 이면 화면이 `POST /me/wallet` 을 한 번 부르고 그동안 creating(`toWalletState(code, { busy: true })`). 응답 201 · 200 → ready, 429 `WALLET_LIMIT_REACHED` → limited(사유 + `details.resetAt` "○시 뒤 다시" + "데모 투자자로 둘러보기"), 503 `CHAIN_UNAVAILABLE` · `CHAIN_FAILED` → failed(다시 시도). 요청이 30초 넘게 걸리면 "시간이 걸리고 있습니다. 잠시 뒤 내 지갑에서 확인할 수 있습니다." 한 줄을 더한다.
- 실패 · 상한 초과에서도 로그인은 살아 있다 — 홈 · 종목 보기는 되고, 청약 · 보내기만 지갑이 생긴 뒤에.

### 12.9 화면 명세 — 투자자 앱 KYC 신청 · 대기 · 완료, 청약하기 → 청약 접수 → 배정 결과(모바일)

KYC(내 지갑 탭 위 칸 · 청약하기를 KYC 전에 누르면 이 칸이 있는 시트):

| 상태 | 컴포넌트 | 내용 · 행동 |
|---|---|---|
| KYC 전 | `KycStatus status="none"` + `Checkbox` + `Button primary` | 확인 체크 "데모 KYC 임을 확인했습니다 — 실제 신원 정보를 넣지 않습니다"(미리 체크 금지) → "KYC 신청하기". 이름 · 생년월일 · 신분증 칸을 두지 않는다 |
| 확인 대기 | `KycStatus status="pending" requestedAt` | ② 운영자 확인 진행 중. 청약하기는 비활성 + "KYC 가 승인되면 청약할 수 있습니다." |
| KYC 완료 | `KycStatus status="verified" limitWon decidedAt` + (있으면) `SignatureLine`(허가 목록 등록 서명) | 투자한도 500만 원(데모). ③ 허가 목록 등록 · 계정 잠김 풀림 완료 |
| 반려 | `KycStatus status="rejected"`(api `revoked` + 승인 전이었음 → `toKycStatus(code, { previous: "pending" })`, 또는 백엔드 `rejected`) + "다시 신청하기" | "신청이 반려되었습니다 · 다시 신청할 수 있습니다". 보유 제한 문장 없음 |
| 철회 | `KycStatus status="revoked"` + "다시 신청하기" | 승인되었던 KYC 가 철회 — 보유 줄의 허가 목록이 "없음"(`whitelisted: false`)으로 바뀌고, 다시 승인될 때까지 보내거나 받을 수 없다 |
| 신청 불가 | 409 `KYC_LOCKED`(데모 투자자 X) | 확인 체크 · 단추 대신 `Alert info` "이 데모 계정은 허가 목록 밖 시연용이라 KYC 를 신청할 수 없습니다." |

청약하기(종목 페이지 하단 "청약하기" → `SubscriptionSheet`):
- 로그인 전 → 로그인(12.8, `next` 로 돌아옴). KYC 전 · 대기 → 시트 대신 KYC 칸(위 표). 승인 전 종목(D-24) → 단추 비활성 + "증권신고서 승인 뒤 청약할 수 있습니다." 모집 상태가 아니면(409) → 비활성 + "지금은 청약 기간이 아닙니다."
- 시트: 7.6 `SubscriptionForm` 순서 그대로. 기본 수량은 빈칸(미리 채우지 않음 — 데모 녹화용 52주는 사람이 친다). `lossStartText` 는 공시된 값이 있을 때만(승인된 종목이라 있다).
- 보내는 중: 단추 `loading` · 양식 비활성. 오류는 양식 아래 `Alert danger`(api.md §5.3.4): 409 `DUPLICATE` "이 종목에는 이미 청약했습니다. 내 투자에서 확인해 주세요." · 409 `WALLET_PENDING` "지갑이 아직 만들어지지 않았습니다." + [지갑 다시 만들기](`details.retryPath`) · 409 `SUBSCRIPTION_CLOSED` "배정을 시작해 청약을 더 받지 않습니다." · 409 `STATE_CONFLICT` "지금은 청약 기간이 아닙니다." · 403 `KYC_REQUIRED` → KYC 칸으로 · 422 → 백엔드 `message`.
- **청약 접수(201)**: 시트 제목 "청약을 접수했습니다" + `SubscriptionCard status="applied"`(청약 52주 · 520,000원 · 데모 신탁 보관(모의) · 단계 ① 완료 ② 진행 중) + 행동 "내 투자에서 보기" · 닫기. 토스트 "청약을 접수했습니다"는 덧붙임일 뿐(화면에 남긴다).
- **배정 결과**: 내 투자의 `SubscriptionCard status="allocated"` — 배정 40주 · 400,000원 / 환급(모의) 120,000원 / 안분 배정 · 76.9% / ③ 토큰 받기 `TxSignature`(처리 중 → 성공 · 실패 두 겹 · 사전 실행). 전액 환급이면 `status="refunded"`.
- 수익률 · 기대 수익을 시트 · 결과 어디에도 두지 않는다. 결과 화면에 축하 그림 · 폭죽 없음(원칙 ②).

### 12.10 화면 명세 — 투자자 앱 내 지갑 · 보내기(모바일, 하단 탭 "내 지갑")

| 순서 | 블록 | 컴포넌트 | 내용 · 규칙 |
|---|---|---|---|
| 1 | 머리말 | `AppHeader app` | "내 지갑" + 오른쪽 `IconButton` "새로 읽기"(RefreshCw) |
| 2 | 지갑 | `WalletCard` | 이메일(또는 데모 투자자 이름) · 공개키 줄임 + 복사 44px + 탐색기 · Solana devnet · 수탁형 고지 · "체인에서 읽은 값 · 01:20 · slot …" · 행동 `Button secondary` "보내기"(Send — **KYC 완료 + 보유가 있을 때만**, 아니면 비활성 + 이유 한 줄 "KYC 가 승인되면 보낼 수 있습니다." / "보낼 종목 토큰이 없습니다." — api §5.3.6 은 KYC 완료만 받는다. 받는 쪽이 허가 목록 밖인 것은 막지 않는다) · `custody` demo 면 데모 지갑 고지 |
| 3 | KYC | `KycStatus`(12.9) | KYC 완료면 접어서 한 줄(`KycBadge` + 투자한도)로 둘 수 있다 — 데모 KYC 표시는 남긴다 |
| 4 | 보유 종목 | `Card` + `HoldingRow` 목록 | WAVE-27 40주 · 40만 원 · 토큰 계정 풀림 · 허가 목록 등록 · 근거 서명. 없으면 `EmptyState` "아직 보유한 종목 토큰이 없습니다. 청약이 배정되면 여기에 들어옵니다." |
| 5 | 받은 분배 | `Card` + `VkrwBalance` | 큰 숫자 = 이 종목 이번 분배 456,800 vKRW(1주당 11,420 × 40주) · 아래 작게 지갑 vKRW 잔고(체인, 지난 시연 회차 포함) · 분배 서명 · 가상 원화 고지(늘) |
| 6 | 정본 한 줄 | 글 | "권리의 정본은 전자등록 계좌부이고, 솔라나는 실행 · 투명성 기록입니다." |
| 7 | 바닥글 | `DataNotice` + `BottomNav` | |

보내기(`TransferSheet`):
- 데모 지갑 빠른 고르기 둘: "데모 투자자 B — 허가 목록 등록" · "데모 투자자 X — 허가 목록 밖"(`address` 는 공개키 또는 데모 지갑 이름 `investor-b` · `investor-x` — api 가 둘 다 받는다). 다른 주소는 붙여 넣기.
- 결과 셋을 같은 모양으로 남긴다: ① 성공 — `TxSignature success` + 받는 지갑 잔고 전 → 후(있으면 `children`) ② **Hook 거부** — `TxSignature failed rejection={{ layer: "hook", code: "RECIPIENT_NOT_WHITELISTED", log }}` "허가 목록 거부"(① 통과 · ② 거부) ③ 동결 거부 — `layer: "token-2022"` "KYC 전 — 계정 잠김"(① 거부 · ② 가지 않음). 거부도 서명 · 탐색기 링크가 있다.
- 거부 뒤 보유 줄은 그대로(잔고 변화 없음)임을 다시 읽어 보인다. 결과 행동 "다시 보내기" · 닫기.
- 상태: 지갑 불러오는 중(`WalletCard` 자리 Skeleton), 체인 읽기 실패(api `balances.source: "ledger"` — `Alert warning` "체인에서 잔고를 읽지 못했습니다. BUSTAR 원장 기준 값을 보여 줍니다." + `basis="ledger"`, `readAt` = `balances.asOf`), 보내는 중(시트 단추 `loading` + 기다림 글), 게이트웨이 503(`rejection layer="rpc"` — "서명 없음"), 429 `TRANSFER_LIMIT_REACHED`(양식 아래 `Alert warning` "오늘 보낼 수 있는 횟수를 넘었습니다. 내일 다시 보낼 수 있습니다."), 409 `WALLET_PENDING`(12.8 다시 만들기로).
- 값 짝(api.md §5.3.2): `holdings[].units` · `amount` · `whitelisted` · `lastTransfer`(→ `evidence`, `at` → `time`) · `source`(→ `basis`), 토큰 계정 잠김은 api 에 칸이 없으면 `frozen` 을 넘기지 않는다(그 줄을 그리지 않는다). 받은 분배: `amount` = `distributions[]` 의 이 종목 `amount`(= `perUnitPayout` × `units`) · 서명, `walletBalance` = `balances.vkrw.amount`(지난 회차 포함 체인 잔고). 분배가 여러 종목이면 종목마다 한 칸.

### 12.11 화면 명세 — 투자자 앱 내 투자(모바일, 하단 탭 "내 투자")

| 순서 | 블록 | 컴포넌트 | 내용 |
|---|---|---|---|
| 1 | 머리말 | `AppHeader app` | "내 투자" |
| 2 | 고르기 | `Tabs pill` | 보유 · 청약 |
| 3 | 보유 | `HoldingRow` 목록(종목 링크) | 수량 · 원화 환산 · 계정 상태 · 근거 서명. 평가손익 · 수익률 없음 |
| 4 | 청약 | `SubscriptionCard` 목록(최근 것부터) | 청약 접수 · 배정 완료 · 전액 환급 |
| 5 | 위험 고지 | `Alert regulatory` | "원금이 보장되지 않습니다" + "판매율에 따라 손익이 달라집니다. 종목별 손익분기 · 원금 손실 시작 판매율은 종목 페이지에서 확인해 주세요." |
| 6 | 바닥글 | `DataNotice` + `BottomNav` | |

빈 상태: "아직 청약한 종목이 없습니다. 모집중인 종목에서 청약하면 여기에 쌓입니다." [종목 보러 가기]. 로그인 전: 12.1 빈 상태.

### 12.12 화면 명세 — 투자자 앱 예매(가상 예매처 · 모의 연동, 하단 탭 "예매")

| 순서 | 블록 | 컴포넌트 | 내용 · 규칙 |
|---|---|---|---|
| 1 | 머리말 | `AppHeader app` | "예매" + `FlagBadge mock "가상 예매처 · 모의 연동"` |
| 2 | 고지 | `Alert info` | "가상 예매처입니다. 실제 표가 발권되지 않고 결제도 없습니다. 예매 수는 판매율 공시 데모에 쓰입니다." |
| 3 | 종목 고르기 | `Card` + 행사 요약(`EventCover` 작은 것 · `SceneBadge` · 이름 · 날짜) | `?event=WAVE-27` 이면 그 행사 |
| 4 | 매수 | `Field` + −/+ + `Input` 뒤 "장" | 1~4장(가상) |
| 5 | 공유 경유 | 한 줄(`Link2`) | 공유 링크로 들어왔으면 "공유 링크로 들어왔습니다 — 이 예매는 공유한 분의 예매 · 방문 집계에만 쓰이고, 청약 보상은 없습니다." |
| 6 | 행동 | `Button primary block lg` | "2장 예매하기" |
| 7 | 결과 | `Alert success` + 예매 번호(모노) + `FlagBadge virtual "가상 예매 데이터"` | "가상 예매를 마쳤습니다." |

- 예매는 로그인 없이 된다(api.md §5.3 `POST /public/bookings`). 예매 화면에 청약 · 수익 · 원금 문구를 섞지 않는다(행사 홍보와 투자 광고를 나눈다 — D-11).

### 12.13 화면 명세 — 공유 링크(종목 페이지 블록 8 · 내 투자)

- `ShareLinkCard`: 로그인 전 = `action` "로그인하고 링크 만들기"(secondary) + 고지, 로그인 뒤 = "내 공유 링크 만들기" → 링크 칸(복사 44px) + "친구에게 공연 알리기"(Web Share, 안 되면 복사 + 토스트 "링크를 복사했습니다") + 고지 + "이 링크로 예매 3건 · 5장"(가상 — `stats.bookings` · `tickets`).
- 고지 문장은 늘 보인다: "공유 링크는 예매 · 방문에만 쓰이고, 청약을 권유한 대가는 없습니다."(백엔드 `reward.note` 가 오면 그 글). 공유되는 글(Web Share `text`)에도 수익 · 청약 권유를 넣지 않는다 — 행사 이름 · 날짜 · 장소만.
- 공유 링크로 들어온 종목 페이지는 보통 종목 페이지와 같다(보상 · 추천인 배지를 보이지 않는다).

### 12.14 화면 명세 — 콘솔 KYC 대기 · 승인/철회, 청약 · 배정(Maker/Checker)(데스크톱)

목적: 데모 KYC 신청을 운영자가 승인(체인 허가 목록 + 동결 해제)하거나 철회하고, 모집이 끝나면 증권사가 배정을 요청 → 운영자 · 신탁이 승인해 배정분을 devnet 으로 보낸다(R4.9 · R4.10). 갤러리 「화면 조합 · 콘솔 KYC · 배정」(`?screen=console-kyc` · `?screen=console-allocation`)이 예시다.

KYC 대기(OPERATE · KYC, 운영자):

| 자리 | 블록 | 컴포넌트 | 내용 · 규칙 |
|---|---|---|---|
| 머리 | 제목 · 종목 | `AppHeader console` + 종목 고르기 | "KYC · 허가 목록" · WAVE-27 · `FlagBadge mock "데모 KYC · 실제 신원 확인 아님"` |
| 본문 8단 | 대기 목록 | `Table density="compact"` | 신청 시각 · 투자자 · 지갑(한 칸 — 이름 위, `ChainAddress` 아래. **Google 계정은 백엔드가 가린 그대로 "홍** · gi***@gmail.com"**, 데모 계정은 이름) · 상태(`KycBadge`) · 투자한도(원) · 행동(`Button sm` "KYC 승인" primary + "반려" secondary — 반려도 api 는 revoke). 승인된 줄: "철회"(danger) · 비인가(데모 투자자 X): 단추 없이 "신청 없음 · 비인가 지갑" |
| 본문 4단 | 체인 결과 | `TxSignature` 목록 | KYC 승인(허가 목록 추가 · 계정 잠김 풀림) · 철회(허가 목록 제거 · 다시 잠금) 서명. 처리 중 "체인 응답을 기다리는 중입니다." |

- 승인 · 철회는 체인에 쓰므로 `ConfirmDialog`: "이 투자자의 KYC 를 승인할까요?" / 본문 "승인하면 발행된 종목마다 이 지갑이 허가 목록에 오르고 토큰 계정 잠김이 풀립니다(Solana devnet). 청약 중인 종목은 배정분을 보낼 때 올립니다." + 투자한도(데모) `Input sm` 뒤 "원"(기본 5,000,000 → api 본문 `limitWon`) / 단추 "KYC 승인" · 취소(처음 초점은 취소). 철회는 `tone="danger"`, "KYC 철회"(api `freeze` 는 고르지 않고 기본).
- 표 아래 한 줄: "Google 계정의 이름 · 이메일은 가려서 보입니다(데모 비밀번호가 공개라서)."
- 화면당 primary 하나 — 표 안의 승인 단추는 `sm` 으로 하고, 표 밖에 primary 를 따로 두지 않는다.
- 상태: 대기 없음(`EmptyState` "확인을 기다리는 KYC 신청이 없습니다."), 비인가 지갑 승인 422 → 줄 아래 `Alert danger` 백엔드 글.

청약 · 배정(OPERATE · 청약 · 배정):

| 자리 | 블록 | 컴포넌트 | 내용 · 규칙 |
|---|---|---|---|
| 머리 | 숫자 칸 ×4 | `StatTile` | 청약 합계 52,000주(5.2억 원) · 모집 수량 40,000주 · 경쟁률 1.3배 · 배정 비율 76.9% — 모두 백엔드 값 |
| 본문 8단 | 청약자 표 | `Table density="compact"` | 투자자 · 청약(주) · 배정(주) · 배정 금액(원) · 환급(원) · 토큰(전송 상태 배지). 숫자 칸 오른쪽 정렬, 열 머리에 단위. 실제 청약(`items[]`) 줄 아래 **"가상 청약(다른 채널 · 모의)" 한 줄**(api `book.virtual` — 체인 밖, `FlagBadge mock "계좌부 · 모의"`) |
| 본문 4단 | 결재 | `ApprovalItem`(`code` APR-0419 · "배정 확정 · 초과청약 1.3배 안분" · Maker 증권사 → Checker 운영자 · 신탁 · `detail` "청약 52,000주 → 배정 40,000주 · 환급 1.2억 원(모의)") + `ConfirmDialog tone="danger"` "배정 확정" | 증권사 로그인: "배정 확정 요청"(primary) / 운영자 · 신탁 로그인: "승인" · "반려" / 요청자와 같은 계정: `actionNote` |
| 아래 12단 | 배정분 전송 | `TxSignature` 목록(투자자마다) + `ReconcileSummary` | 체인 위 배정분 전송 서명(성공 · 실패 두 겹 · 사전 실행), 그 뒤 3자 대사(계좌부 · Solana 공급량 · 신탁 청약금) |

- 배정 결과는 데모 반드시 경로에서 시드다(R4.10, api.md §5.3.5 — A 52주 시드 청약 + 가상 청약으로 52,000주) — 시드여도 같은 화면, 시드 표시는 `FlagBadge virtual`.
- 장부 상태(api `book.status`): not_open "청약 전" · open "청약 접수 중"(증권사: "배정 요청" primary) · requested "배정 요청 — Checker 승인 대기"(운영자 · 신탁: 승인 · 반려) · confirmed "배정 확정"(운영자: 발행 뒤 "배정분 보내기" primary). 상태 배지는 결재 칸 머리에.
- 배정분 보내기(`POST /allocation/deliver`): 줄마다 KYC 승인 + 전송 두 트랜잭션(3~8초) — 진행 "○/○줄 보냄" + 줄마다 `TxSignature`. 줄 결과 `delivered` "전송 완료"(success) · `already` "이미 전송됨"(neutral) · `failed` "체인 거부"(danger, 두 겹 · 다시 부르면 남은 줄만) · `skipped` "건너뜀"(warning + `reason`). 503 이면 그 자리에서 멈추고 "다시 보내기"(이어서).
- 신탁 금액 · 환급은 모의 — 금액 옆 `FlagBadge mock "신탁 · 모의 연동"`.
- 하지 않는 것: 화면에서 안분 수량을 계산하기, 운영자 혼자 요청 · 승인하기(백엔드 409 `MAKER_CHECKER` 를 `actionNote` 로).

## 13. 쓰는 법

```css
/* 앱의 CSS 입구 */
@import "tailwindcss";
@import "@bustar/ui/styles.css"; /* 글꼴 · 토큰 · Tailwind 테마 · 바탕 규칙 · 라이브러리 클래스 */
```

```tsx
import { Button, StatTile, Alert, formatWon } from "@bustar/ui";
```

```tsx
// 라우터 링크 주입 — 앱 뿌리에 한 번(react-router). 라이브러리 링크가 SPA 로 이동한다
import { Link } from "react-router";
import { UIProvider, type LinkComponentProps } from "@bustar/ui";

function RouterLink({ href, ref, ...rest }: LinkComponentProps) {
  return <Link ref={ref} to={href} {...rest} />;
}

<UIProvider linkComponent={RouterLink}>{/* 앱 */}</UIProvider>
```

- Tailwind 의 기본 팔레트 · 글자 크기 · 반경 · 그림자 · 흐림은 지워 두었다. 쓸 수 있는 클래스: 색 `bg-surface` `text-fg-muted` `border-line-strong` `bg-accent-fill` `text-danger` … / 글자 `text-md` `text-h2` `font-bold` `tracking-tight` / 반경 `rounded-md` `rounded-lg` / 그림자 `shadow-overlay` / 폭 `max-w-app` `max-w-content` `max-w-toast`.
- `bg-[#…]` · `text-[13px]` 같은 임의 값을 쓰지 않는다(디자인 리뷰에서 grep 으로 찾는다). 필요한 값이 없으면 이 문서를 먼저 고친다.
- 갤러리 미리보기: `cd frontend && npm run dev -w apps/design -- --host 0.0.0.0 --port 3063 --strictPort`(터널 뒤에서는 `VITE_ALLOWED_HOSTS` · `VITE_HMR_CLIENT_PORT`).
- 확인: `npm run typecheck && npm run lint && npm run build -w packages/ui -w apps/design`.

## 14. 토큰 정본

아래 블록이 원본이다. `frontend/packages/ui/src/tokens.css` 는 이 블록과 글자 그대로 같다. Tailwind 테마(`src/theme.css`)는 이 변수만 가리킨다.

<!-- tokens:start -->
```css
/* BUSTAR 디자인 토큰 — 정본은 /workspace/bustar/design.md 「14. 토큰 정본」.
   이 파일은 그 블록과 글자 그대로 같아야 한다(npm run typecheck -w packages/ui 가 대조한다).
   값을 바꾸려면 design.md 를 먼저 고치고 변경 기록을 남긴다. */

/* 색 — 다크(기본, 두 앱 모두) */
:root,
[data-theme="dark"] {
  color-scheme: dark;

  /* 중립: 바탕에서 위로 갈수록 밝아진다 */
  --bx-bg: #0b0b0d;
  --bx-surface: #141418;
  --bx-surface-2: #1b1b21;
  --bx-surface-3: #26262e;
  --bx-line: #2a2a33;
  --bx-line-strong: #6e6e7a;
  --bx-fg: #f4f4f6;
  --bx-fg-body: #c9c9d2;
  --bx-fg-muted: #9a9aa6;
  --bx-fg-disabled: #5d5d68;
  --bx-scrim: rgb(0 0 0 / 0.64);
  --bx-shadow-overlay: 0 18px 40px rgb(0 0 0 / 0.45);

  /* 포인트: 행동 · 강조 자리에만 */
  --bx-accent: #fc2088;
  --bx-accent-text: #ff5aa8;
  --bx-accent-soft: rgb(252 32 136 / 0.14);
  --bx-accent-fill: #d6136f;
  --bx-accent-fill-hover: #b80f5f;
  --bx-on-accent: #ffffff;
  --bx-focus: #fc2088;

  /* 의미색: 항상 글자 · 아이콘과 함께 */
  --bx-success: #3ddc84;
  --bx-success-soft: rgb(61 220 132 / 0.14);
  --bx-warning: #ffb84d;
  --bx-warning-soft: rgb(255 184 77 / 0.14);
  --bx-danger: #ff5d6c;
  --bx-danger-soft: rgb(255 93 108 / 0.14);

  /* 3 Scenes: 배지의 점 · 자리 표시 그림에만 */
  --bx-scene-festival: #ff8a5b;
  --bx-scene-stage: #5ea2ff;
  --bx-scene-popup: #3cd3c8;

  /* 솔라나: 체인 표시에만 */
  --bx-sol-purple: #9945ff;
  --bx-sol-purple-text: #b48aff;
  --bx-sol-green: #14f195;
}

/* 색 — 라이트(예비). <html data-theme="light"> 로 바꾼다 */
[data-theme="light"] {
  color-scheme: light;

  --bx-bg: #f5f5f7;
  --bx-surface: #ffffff;
  --bx-surface-2: #f0f0f3;
  --bx-surface-3: #e3e3e9;
  --bx-line: #e2e2e8;
  --bx-line-strong: #85858f;
  --bx-fg: #131316;
  --bx-fg-body: #33333b;
  --bx-fg-muted: #5e5e69;
  --bx-fg-disabled: #a3a3ad;
  --bx-scrim: rgb(19 19 22 / 0.48);
  --bx-shadow-overlay: 0 18px 40px rgb(19 19 22 / 0.16);

  --bx-accent: #c2116a;
  --bx-accent-text: #b00e5b;
  --bx-accent-soft: rgb(194 17 106 / 0.12);
  --bx-accent-fill: #d6136f;
  --bx-accent-fill-hover: #b80f5f;
  --bx-on-accent: #ffffff;
  --bx-focus: #c2116a;

  --bx-success: #0b6e3d;
  --bx-success-soft: rgb(11 110 61 / 0.12);
  --bx-warning: #8f5200;
  --bx-warning-soft: rgb(143 82 0 / 0.12);
  --bx-danger: #bf2133;
  --bx-danger-soft: rgb(191 33 51 / 0.1);

  --bx-scene-festival: #b9471a;
  --bx-scene-stage: #2b67cc;
  --bx-scene-popup: #0a7a74;

  --bx-sol-purple: #7a2fe0;
  --bx-sol-purple-text: #7a2fe0;
  --bx-sol-green: #087a49;
}

/* 테마와 무관한 값 */
:root {
  /* 글꼴 */
  --bx-font-sans:
    "Pretendard Variable", Pretendard, -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo",
    "Noto Sans KR", "Malgun Gothic", sans-serif;
  --bx-font-mono:
    ui-monospace, "SF Mono", Menlo, Consolas, "Roboto Mono", "Pretendard Variable", monospace;

  /* 글자 크기 · 줄 간격 */
  --bx-fs-hero: 3.5rem;
  --bx-lh-hero: 1;
  --bx-fs-display: 2.5rem;
  --bx-lh-display: 1.1;
  --bx-fs-h1: 1.75rem;
  --bx-lh-h1: 1.3;
  --bx-fs-h2: 1.375rem;
  --bx-lh-h2: 1.35;
  --bx-fs-h3: 1.125rem;
  --bx-lh-h3: 1.45;
  --bx-fs-md: 1rem;
  --bx-lh-md: 1.6;
  --bx-fs-sm: 0.875rem;
  --bx-lh-sm: 1.55;
  --bx-fs-xs: 0.8125rem;
  --bx-lh-xs: 1.5;
  --bx-fs-2xs: 0.75rem;
  --bx-lh-2xs: 1.4;

  /* 굵기 · 자간 */
  --bx-fw-regular: 400;
  --bx-fw-medium: 500;
  --bx-fw-semibold: 600;
  --bx-fw-bold: 700;
  --bx-ls-tight: -0.02em;
  --bx-ls-eyebrow: 0.16em;

  /* 간격: 4px 한 칸 */
  --bx-space-unit: 0.25rem;

  /* 반경 */
  --bx-radius-sm: 6px;
  --bx-radius-md: 10px;
  --bx-radius-lg: 14px;
  --bx-radius-xl: 20px;
  --bx-radius-full: 9999px;

  /* 움직임 */
  --bx-dur-fast: 120ms;
  --bx-dur-base: 200ms;
  --bx-dur-slow: 320ms;
  --bx-ease-out: cubic-bezier(0.2, 0.8, 0.2, 1);
  --bx-ease-in-out: cubic-bezier(0.4, 0, 0.2, 1);

  /* 크기 · 배치 */
  --bx-touch: 44px;
  --bx-header-h: 56px;
  --bx-bottomnav-h: 64px;
  --bx-app-max: 480px;
  --bx-sidebar-w: 232px;
  --bx-content-max: 1200px;
  --bx-toast-max: 400px;

  /* 층 */
  --bx-z-sticky: 20;
  --bx-z-nav: 30;
  --bx-z-overlay: 50;
  --bx-z-toast: 60;
}
```
<!-- tokens:end -->

## 15. 변경 기록

| 날짜 | 무엇 | 이유 | 영향 화면 |
|---|---|---|---|
| 2026-12-03 | 최초 작성: 컨셉 · 원칙 8 · 색(다크 기본 + 라이트 예비) · 대비 표 · 글자 · 숫자 표기 · 간격 · 움직임 · 컴포넌트 40여 개 · 문구 · 규제 · 체인 · 웹뷰 규칙 · 화면 명세 2 · 토큰 | 데모데이(12-15) 화면 작업 시작(12-04) 전 기준 | 전체 |
| 2026-12-03 | 덱에서 바꾼 것: 채움 단추 `#fc2088` → `accent-fill #d6136f`, 바닥글 `--dim` → `fg-muted`, 고지 10.5px → 14px, 손익 초록 · 빨강 → 부호 + 글자, 단추 "투자하기" → "청약하기" | 대비 기준(3.68:1 · 3.03:1), 규제 표시 규칙, 국내 시세 색 관습, 법적 용어 | 투자자 앱 종목 페이지 · 홈, 콘솔 STAR Score |
| 2026-12-03 | `ButtonLink` · `buttonClass` 추가(7.1), TxSignature 대체 기록에 "사전 실행" 배지 자동(7.4), 비활성 토글 · 체크 라벨 `fg-disabled` → `fg-muted`(읽혀야 하는 이유 글자), 투자자 종목 페이지 블록 순서: 위험 먼저 → 핵심 숫자(12.2) | `<a>` 안 `<button>` 금지(HTML 규칙) · 규제 표시 규칙 9 · 360 × 740 첫 화면에 고지 상자가 들어오도록 | 투자자 앱 종목 페이지 · 예매 이동, 콘솔 체인 결과 칸 · 보강 시뮬레이션 |
| 2026-12-05 | **D-24** `StatTile withheld`(값 자리 "증권신고서와 함께 공시") · `RiskSummary`(고지 + 칸 셋, `state` pending · disclosed) 추가, 9장에 "승인 전 위험 숫자" 줄, 12.2 승인 전 상태 · 블록 3 을 `RiskSummary` 로 | 사용자 결정 D-24(공개 페이지는 승인 전 위험 숫자 · 수익률을 숨기고 신고서와 함께 공시) — 칸이 비어 보이지 않고 이유가 읽히게, 승인 전 · 뒤 칸 수가 같게 | 투자자 앱 종목 페이지(공개) |
| 2026-12-05 | **D-25** STAR Score 는 투자자 앱에 두지 않음 — 1장 표 · 4.2 `text-display` · 7.3 머리말 · `ScoreDial size` 설명 · 9장 · 12.2 | 사용자 결정 D-25(점수 · 판정이 등급 · 권유로 읽힐 수 있음) | 투자자 앱 전체(점수 없음 확인), 콘솔은 그대로 |
| 2026-12-05 | 체인 거부 두 겹 표시: `ChainRejection` · `describeChainRejection` · 8.5 문구 표, `TxSignature` 에 `rejection` · `source`("replay" → 사전 실행 배지 + 안내 줄 + 기록 시각) · `replayNotice` 더함, 10장 상태 표 · 12.3 STAR Launch, 용어(허가 목록 · 계정 잠김 · 증권신고서와 함께 공시) | docs/chain-api.md §3.3 `error.layer`(token-2022 · hook) · §3.8 `source: replay` — Token-2022 동결 거부를 Transfer Hook 거부로 잘못 말하지 않게, 사전 실행을 라이브로 보이지 않게(T13 대비) | 백오피스 STAR Launch(S7 · S9), 투자자 앱 내 보유(체인 대기 · 실패) |
| 2026-12-05 | 라우터 링크 주입 `UIProvider linkComponent` · `AppLink` · `LinkComponentProps`, ButtonLink · BottomNav · Sidebar · EventCard 안쪽 링크가 주입 컴포넌트로 | 두 앱이 문서 전체 클릭 가로채기(`useSpaLinks`)로 우회하던 것을 없애려고. 바깥 링크는 그대로 새 창 | 두 앱의 모든 라이브러리 링크 |
| 2026-12-05 | 토큰 `--bx-toast-max: 400px`(Tailwind `max-w-toast`) 추가, `ToastViewport placement` app · console, 5장 토스트 자리 | 백오피스에서 토스트가 화면 가운데 아래 480px 로 떠 사이드바 · 표를 가로질렀다 | 백오피스 전체 토스트 |
| 2026-12-05 | `IndicatorBar change` 음수 = "↓−2"(U+2212 · `fg-body`) + 낭독기 "내림", `changeLabel` 더함 | 값이 내려가도 위쪽 화살표가 나오던 결함(원칙 ③ — 방향을 글자 · 기호로) | 콘솔 ① STAR Score 보강 비교 |
| 2026-12-06 | **더하기만**(기존 속성 그대로): `FlagBadge kind="fallback"` "대체 응답", `ChecklistItem no · meta` · `ChecklistSummary total · failed` · `toChecklistStatus`, `DiffBlock from · to · counts · emptyText` · `DiffSection` · `DiffMark`, `AdReviewItem format · quote · riskNotice · actions · kind="pending"`, `ApprovalItem code 선택 · detail · time · actionNote`, `TxSignature commitment · slot · repeated · children`, `ProgressBar markersWithheld` | api.md §5.2 · §5.4 · §6.1 · §6.5 응답 꼴과 맞추려고(fe 가 앱 안에 임시로 둔 FallbackBadge 를 없애려고), 9장 — 투자 광고에만 위험 고지 · 반려 문구는 인용 | 콘솔 ③ 신고서 · ④ 광고 심사 · ⑤ 승인 · STAR Launch, 투자자 앱 판매율 카드 |
| 2026-12-06 | **새 컴포넌트** `SellThroughChart`(판매율 시계열 · 기준선, 승인 전 선 없음) · `SettlementSummary`(정산 → 배분 → 분배 서명 → 소각 · 공급량) · `VirtualCurrencyNotice`, `formatVkrw`, 4.5 vKRW 표기 · 9장 가상 원화 · 가상 판매 데이터 줄, 용어(대체 응답 · 가상 원화 · 정산 원장 · 가상 판매 배치), 대비 표 차트 4줄, 화면 명세 12.5 · 12.6 · 12.7, 7.6 에서 차트 · 정산 요약 뺌 | 1차 제출(12-08) 범위 A 의 S8 · S9(plan §1.1) — 백엔드 값만 그리고, 가상 원화가 실제 원화로 읽히지 않게 | 콘솔 S8 판매율 공시 · S9 정산 · 분배 · 소각, 투자자 앱 판매율 · 분배 받은 칸 |
| 2026-12-06 | api.md §5.5 · §5.6 · §5.7 · §6.6 응답 꼴에 다시 맞춤(**더하기만**): `ZoneBadge` · `sellThroughZone`(판매율 구간 — profit 은 neutral), `SellThroughPoint.shortLabel`, 차트 기준선 글자를 선 위 · 오른쪽(md)으로, `DiffBlock fromLabel · toLabel · counts.changed · added · removed` · `DiffLine kind` 에 op(added · removed · same) · `DiffSection meta`, `AdReviewItem kind="unreviewed" · matched · suggestion` · `toAdClass`(좁은 폭 2줄 배치), `ChecklistItem meta` 자리를 이름 아래로, `SettlementRow.deduct` · `SettlementSummary perUnit · preBurn · offChain`(vKRW 표 밖 한 줄) · `SettlementTx` · `burn.supplyExplorerUrl` | 백엔드가 준 이름 그대로 넘기게(화면에서 바꿔 적는 코드 줄이기), 체인 밖 배정분(원)과 vKRW 를 한 표에 섞지 않으려고, 좁은 폭에서 문구가 세로로 세워지던 것 | 콘솔 ③ 신고서 diff · ④ 광고 심사 · S8 · S9 |
| 2026-12-06 | **투자자 M4 — 새 컴포넌트(더하기만)**: `StepList` · `WalletCard`(ready · creating · failed · limited) · `CustodialWalletNotice` · `HoldingRow`(토큰 계정 · 허가 목록 두 겹 상태) · `VkrwBalance` · `SignatureLine` · `KycBadge` · `KycStatus` · `toKycStatus` · `SubscriptionForm` · `SubscriptionSheet` · `SubscriptionCard` · `checkSubscriptionUnits` · `toSubscriptionStatus` · `allocationMethodLabel` · `ShareLinkCard` · `TransferForm` · `TransferSheet` · `checkTransfer` · `isSolanaAddress` · `GoogleSignInSlot` · `GOOGLE_BUTTON_OPTIONS` · `AuthDivider` · `DemoAccountList`. 기존에 더함: `CopyButton size` · `ChainAddress copySize`(md 44px). 7.6 신설 · "아직 없는 것" 7.7 로(공유 링크 칸 뺌). 1장 로그인 줄, 3.7 대비 5줄(카드 위 계정 상태 · 단계 아이콘 · 근거 서명 탐색기), 8.2 용어 13개, 8.3 · 8.4, 9장 4줄(데모 서비스 · 수탁형 지갑 · 데모 KYC · 신탁 보관 모의), 10장(키 비공개 · 투자자 보내기 두 겹 · 읽은 곳 · 시각), 11장 Google 단추 40px 예외, 12.1 로그인 필요한 곳 · 12.2 블록 8 · 9, 화면 명세 12.8~12.14 | 사용자 결정 D-30(투자자 로그인 · 지갑 · KYC · 청약 · 배정 · 예매 · 공유까지 1차) · D-31(Google 로그인 · 수탁형 개인 지갑 · 키 암호화 보관 — 아이디 · 비밀번호 가입 양식은 뺌). 지갑 · KYC · 신탁이 실제 금융 계정 · 신원 확인 · 실제 돈으로 읽히지 않게, 투자자가 보낸 전송의 거부도 콘솔과 같은 두 겹으로, Google 단추는 Google 이 그린 그대로 | 투자자 앱 로그인 · 첫 지갑 · 내 지갑 · 보내기 · 내 투자 · 예매 · 종목 페이지(공유 · 내 보유 · 청약 시트), 콘솔 KYC · 청약 · 배정 |
| 2026-12-06 | `AdReviewItem` 배치: 넓은 폭에서도 배지 줄은 첫 줄(접수번호 옆), 문구 · 이유 · 투자 위험 고지는 둘째 줄 전체 폭(들여쓰기 92px). 속성 그대로 | 첫 관통(S4) 결함 — 배지 셋(AI 초안 · 캐시 응답 · 분류)이 폭을 차지해 PRM-033 의 투자 위험 고지 상자가 약 230px 로 눌림(규제 고지가 장식에 지면 안 된다 — 9장) | 콘솔 ④ 광고 심사, STAR Stage 홍보 센터 |
| 2026-12-06 | api.md §5.3 구현판에 맞춤(**더하기만**): `WalletCard custody`("demo" → `DEMO_WALLET_TEXT`) · `toWalletState`(ready · pending + 오류 코드), `checkTransfer allowed`(데모 지갑 이름 받기 — TransferForm · TransferSheet 가 `suggestions` 주소를 넘김), `ShareLinkCard tickets`(예매 "건" · 표 "장"). 화면 명세 12.8 Google 오류 코드 표 · 지갑 만들기 흐름, 12.9 KYC 반려 · 철회 = none · `KYC_LOCKED` · 청약 오류 코드, 12.10 보내기는 KYC 완료만 · 값 짝, 12.13 집계, 12.14 이름 가림 · 가상 청약 줄 · 장부 상태 · 배정분 보내기. KYC 배지 글은 "확인 대기" 그대로(백엔드 "심사 중"을 넘기지 않음) | 백엔드가 §5.3 을 구현판으로 고침 — 응답 꼴 · 오류 코드를 화면 글과 짝지으려고. "심사"는 증권신고서 · 광고 심사의 말이라 KYC 와 섞지 않는다(8.2) | 투자자 앱 로그인 · 첫 지갑 · 내 지갑 · 보내기 · 청약 시트 · 공유 링크, 콘솔 KYC · 청약 · 배정 |
| 2026-12-06 | 결함 고침(속성 그대로): `Input` 이 flex 줄에서 줄어들지 않던 것(`min-w-0` — 청약 · 예매 수량 칸이 360px 에서 + 단추를 밀어냄), `ApprovalItem` 내용 칸 `min-w-48`(좁은 4단에서 글이 한 글자 폭으로 세로로 서던 것 — 배지 줄이 다음 줄로 내려감), `ConfirmDialog` 처음 초점을 "취소"로(`showModal` 이 닫기 X 로 옮기던 것 — 7.x "초점은 처음에 취소") | 갤러리 M4 스크린샷 확인 중 발견 | 모든 수량 입력, 콘솔 결재 칸, 모든 확인 창 |
| 2026-12-06 | **더하기만**: `VkrwBalance walletBalance · balanceNote`(큰 숫자 = 이번 분배, 지갑 vKRW 잔고는 아래 작게 "지난 시연 회차 포함"), `toKycStatus(code, { previous })`(api `revoked` + 승인 전 → rejected). KycStatus 반려 · 철회 글을 나눔(반려 = 다시 신청 · 보유 제한 문장 없음) | 실제 devnet 한 바퀴(m4 r74) — vKRW 는 소각되지 않아 체인 잔고 1,346,560 이 "1주당 11,420 × 28주"(319,760) 바로 위에 크게 나와 숫자가 안 맞아 보임, 신청 반려가 철회 글("보내거나 받을 수 없습니다")로 나옴 | 투자자 앱 내 지갑 받은 분배 · KYC 칸 |
