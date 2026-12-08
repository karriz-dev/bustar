<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/karriz-dev/bustar/main/frontend/packages/ui/src/assets/brand/bustar-logo-dark-bg-216.png">
    <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/karriz-dev/bustar/main/frontend/packages/ui/src/assets/brand/bustar-logo-light-bg-216.png">
    <img alt="BUSTAR" src="https://raw.githubusercontent.com/karriz-dev/bustar/main/frontend/packages/ui/src/assets/brand/bustar-logo-light-bg-216.png" width="420">
  </picture>
</p>

# BUSTAR — 부산의 축제를 금융으로, 투자자를 관객으로

BUSTAR는 축제 전체가 아니라 축제를 더 크게 만드는 층(Upside)만 떼어 내 1만 원 단위 투자계약증권으로 만듭니다. 관객은 앱에서 위험부터 확인하고 청약합니다. 모인 돈은 신탁에 맡겨 두고 마일스톤마다 꺼내 쓰며, 판매에서 정산 · 분배 · 소각까지는 Solana devnet에서 이어집니다.

예산은 축제의 뼈대(**Baseline**)를 지키고, 투자는 스케일(**Upside**)을 끌어올립니다.

Busan Blockchain Hackathon 2026 · Track 01 Busan RWA · 데모 시나리오 **BRF-27 — 부산국제록페스티벌 2027 글로벌 스테이지(예시)**

> **데모입니다.** 화면에 나오는 행사 · 회사 · 금액 · 판매 데이터는 모두 가상입니다. 신탁 · 증권사 · 전자등록 계좌부 · 예매처 · 공시 시스템은 모의 연동이라 **실제 원화가 오가지 않고**, 분배도 devnet 가상 원화 토큰(vKRW)으로 합니다. 체인은 Solana devnet만 씁니다. 투자계약증권은 **원금이 보장되지 않습니다.**
>
> 부산국제록페스티벌(부락페)과 부산국제영화제는 설명을 위한 예시일 뿐, 주최 측이나 부산광역시와 협의된 상품이 아닙니다(**예시 · 주최 측과 협의된 상품 아님**). 발행인(SPC) · 증권사 · 신탁사 · 금융사 · 운영사 · 예매처도 모두 가상 이름이고 실존 기업과 관계없습니다.

---

## 피치덱 영상 (1분 30초)

<a href="https://youtu.be/KUgcSG0lh90"><img src="https://img.youtube.com/vi/KUgcSG0lh90/maxresdefault.jpg" alt="BUSTAR 피치덱 영상 — 유튜브에서 보기" width="640"></a>

**https://youtu.be/KUgcSG0lh90** — 피치덱을 90초로 줄인 소개 영상입니다. 왜 축제를 증권으로 만드는지, 돈이 어떤 순서로 나뉘는지를 다룹니다. 실제로 조작하는 화면은 바로 아래 시연 영상에 있습니다. 영상 속 서비스 화면은 devnet에서 가상 데이터로 돌린 실제 구현이고, 축제 장면 일부는 AI로 만든 연출이라 실제 행사 장면이 아닙니다.

| 시각 | 장면 |
|---|---|
| [0:00](https://youtu.be/KUgcSG0lh90) | 문제 — 관객이 낸 돈과 축제의 성과를 잇는 통로가 없다 |
| [0:20](https://youtu.be/KUgcSG0lh90?t=20) | 구조 — 행사 1건 = 종목 1개 |
| [0:49](https://youtu.be/KUgcSG0lh90?t=49) | 원칙 — 발행 게이트 · 후순위 먼저 · Transfer Hook |
| [1:12](https://youtu.be/KUgcSG0lh90?t=72) | 연간 사이클 — 청약부터 다음 해까지 |

## 시연 영상 (2분 56초)

<a href="https://youtu.be/1rc4XOaOZlg"><img src="https://img.youtube.com/vi/1rc4XOaOZlg/maxresdefault.jpg" alt="BUSTAR 시연 영상 — 유튜브에서 보기" width="640"></a>

**https://youtu.be/1rc4XOaOZlg** — 콘솔과 휴대폰 화면을 실제로 조작하며 녹화했습니다. 토큰 발행 · 전송 · 분배 · 소각은 그때 devnet에서 실제로 실행한 것입니다(아래 [BRF-27 회차 기록](#brf-27-회차-기록)).

| 시각 | 장면 |
|---|---|
| [0:00](https://youtu.be/1rc4XOaOZlg) | ① 발행 — STAR Score 발행 게이트, AI 증권신고서 초안 · 누락 점검, 증권사 승인, 승인본 Word · PDF 내려받기 |
| [0:36](https://youtu.be/1rc4XOaOZlg?t=36) | ② 투자 — 1만 원부터 청약, 안분 배정, 신탁 계좌, devnet 발행 · 배정분 전송 |
| [1:24](https://youtu.be/1rc4XOaOZlg?t=84) | 허가 목록 밖 전송 거부(Transfer Hook) · 사업비 마일스톤 인출 |
| [1:44](https://youtu.be/1rc4XOaOZlg?t=104) | ③ 환매 — 매출금 신탁 집계, 정산 요청 · 확정, 1주당 11,848원 |
| [2:10](https://youtu.be/1rc4XOaOZlg?t=130) | ④ 분배금 입금 — devnet 가상 원화 분배 · 신탁 지급 |
| [2:31](https://youtu.be/1rc4XOaOZlg?t=151) | ⑤ 소각 — 공급량 0, Solana Explorer로 확인 |

## 바로 보기

| | 주소 | 여기서 보는 것 |
|---|---|---|
| **투자자 앱**(모바일 웹) | https://bustar.carl-lee.dev | 홈 · 종목 페이지(위험이 첫 칸) · 청약 · 예매 · 내 지갑 · 내 투자. 휴대폰이나 좁은 창으로 보세요 |
| **운영 콘솔** | https://bustar-admin.carl-lee.dev | **ISSUE**(행사 등록 → STAR Score · 발행 게이트 → 증권신고서 → 광고 심사 → 승인 → STAR Launch), **OPERATE**(KYC · 청약 · 배정 · 매출 연동 · 정산 · 분배 · 소각), **TRUST · 신탁**(신탁 계좌 · 사업비 인출 · 정산 확정) |
| **증권신고서 예시** | [PDF](docs/examples/brf27-securities-filing-v3-sample.pdf) · [Word(.docx)](docs/examples/brf27-securities-filing-v3-sample.docx) | 콘솔에서 내려받은 BRF-27 증권신고서 승인본(v3, A4 11쪽). 아래에 설명이 있습니다 |

<a href="docs/examples/brf27-securities-filing-v3-sample.pdf"><img src="docs/examples/brf27-securities-filing-v3-p1.png" alt="BRF-27 증권신고서 예시 PDF 첫 쪽" width="360" align="right"></a>

**증권신고서 예시** — 오른쪽 그림을 누르면 PDF 전체(11쪽)가 열립니다. 같은 판을 고쳐 쓸 수 있는 [Word 파일](docs/examples/brf27-securities-filing-v3-sample.docx)도 있습니다. 표 20개가 모두 Word 표로 들어가 있습니다.

시연 영상과 같은 순서를 밟아 만들었습니다. 채점 → 구조 확정 → STAR Agent 초안 v2 → 이해상충 기재 보완 v3 → 광고 심사 → 증권사 A 승인을 거친 뒤, 콘솔 **ISSUE → 증권신고서 → 승인본 내려받기**에서 Word(.docx · 수정 가능)와 PDF(인쇄본)로 받은 파일 그대로입니다.

표지, 핵심 투자위험, 목차, 본문 8항목, 판매율 민감도, 가상 발행인(SPC) 개요, 재무상태표, 추정 손익, 사업비 집행, 마일스톤 인출, 자금 흐름(신탁), 필수 기재 점검, 정정 대비표(v2 → v3)가 들어 있습니다.

본문 문장은 STAR Agent(Claude)가 썼고 영상 속 v3와 글자까지 같습니다. 숫자와 표는 백엔드가 계산한 값입니다. 발행인(SPC) · 신탁사 · 금융사 · 운영사와 재무 수치는 모두 가상이고, 쪽마다 "가상" 표시가 있습니다. 실제 증권신고서가 아닙니다.

<br clear="right">

### 데모 계정 — 비밀번호는 모두 공개 값 `bustar-demo-2026`

콘솔은 로그인 화면에서 역할 카드를 고르고 **로그인**만 누르면 됩니다. 비밀번호는 미리 채워져 있습니다. 투자자 앱은 **데모 계정으로 둘러보기**를 누르세요.

| 앱 | 아이디 | 화면의 역할 이름 | 이 계정으로 하는 일 |
|---|---|---|---|
| 콘솔 | `issuer` | **발행인(SPC) · 삼락글로벌스테이지(가상)** | 행사 등록 · 채점 · 구조 설계 · 증권신고서 · 광고 심사로 보내기 · **사업비 인출 요청** · **정산 요청**(모두 Maker) |
| 콘솔 | `broker` | **증권사 A (가상)** | 광고 · 신고서 **승인**(Checker) · **청약 열기** · **배정 확정 요청**(Maker) |
| 콘솔 | `trustee` | **신탁사 A (가상)** | 청약금 · 출자금 · 매출금 보관(모의), **배정 승인** · **사업비 인출 승인** · **정산 확정**(모두 Checker) |
| 콘솔 | `operator` | **플랫폼 운영자(BUSTAR)** | 체인 실행(**발행 · 배정분 전송 · 분배 · 소각**) · KYC 승인 · 가상 판매 배치 · **데모 리셋**(왼쪽 위 로고 아래) |
| 투자자 앱 | `investor-a` | 데모 투자자 A(KYC 완료) | 청약을 열면 65주 시드 청약이 함께 들어가는 투자자 |
| 투자자 앱 | `investor-b` | 데모 투자자 B(KYC 완료) | 직접 청약해 보는 투자자(시연 영상의 휴대폰). 보내기를 받을 수 있는 지갑 |
| 투자자 앱 | `investor-x` | 데모 투자자 X(KYC 전 · 허가 목록 밖) | 이 지갑으로 보내면 체인이 거부합니다 |

- 계정이 없는 주체도 있습니다. **기획사 A (가상)는 SPC가 아니라 위탁 운영사**여서 사업비 인출금과 운영사 성과보수를 받는 곳으로만 나옵니다. 후순위 출자자인 금융사 A (가상)와 부산 축제기금(가상)도 계정이 없습니다.
- **Google 계정으로도 가입할 수 있습니다.** 처음 로그인하면 계정과 함께 Solana devnet **수탁형 지갑**이 생깁니다. 지갑 키는 체인 게이트웨이만 다루고, DB에는 AES-256-GCM 암호문으로만 남깁니다. Google 비밀번호는 BUSTAR로 넘어오지 않습니다. 가입한 뒤 앱에서 **내 지갑 › KYC 신청하기**를 누르면 콘솔의 `operator`가 승인합니다. 데모 KYC라 **실제 신원 확인은 하지 않습니다.** 수탁형 지갑(투자자 키 보관)과 신탁(돈 보관)은 서로 다른 것입니다.
- **Maker/Checker** — 요청한 계정이 스스로 승인하려 하면 서버가 막습니다(409 `MAKER_CHECKER`). 그래서 화면에 "증권사로 바꿔 승인" · "신탁사로 바꿔 승인" · "신탁사로 바꿔 확정" · "발행인(SPC)으로 바꿔 요청" · "플랫폼 운영자로 바꿔 이어 하기" 단추를 두었습니다. 누르면 로그아웃되고 그 계정이 골라진 로그인 화면으로 가며, 로그인하면 보던 화면으로 돌아옵니다.
- 공개 데모라서 누구나 같은 계정으로 들어오고 데모 리셋도 할 수 있습니다. 화면이 이 문서와 다르면 `operator`로 **데모 리셋**을 해 주세요. 한 계정으로 창을 여러 개 띄우면 실시간 알림이 잠깐 끊길 수 있는데, 새로고침하면 맞춰집니다.

---

## 문제와 해법

같은 내용을 [피치덱 영상](#피치덱-영상-1분-30초)으로 90초 안에 볼 수 있습니다.

### 문제: 축제가 잘될수록 부산시의 부담이 커진다

- 글로벌 헤드라이너나 큰 무대 같은 **성장 비용은 먼저 들어가는데, 재원은 매년 예산 협상**으로 정해집니다. 성장을 보여 줘야 지원이 오는데, 성장하려면 돈이 먼저 있어야 합니다.
- **후원은 매년 사라지는 돈**입니다. 특히 금융사 후원사는 현장에서 팔 것이 없어서 대가라고 해야 로고 노출뿐입니다.
- **관객은 이미 먼저 냅니다**(라인업 확정 전 얼리버드 결제). 그런데 축제가 잘돼도 돌아오는 건 할인뿐입니다.
- 먼저 돈을 내는 쪽(부산시 · 후원사 · 관객)과 축제의 성과를 잇는 통로가 없습니다.

### 해법: 뼈대는 예산으로, 스케일만 증권으로

| | **UPSIDE — 투자로 키우는 층** | **BASELINE — 예산으로 지키는 층** |
|---|---|---|
| 무엇 | 글로벌 헤드라이너 2팀 · 서브 2팀, 글로벌 스테이지 · 확장 존, 해외 마케팅 · 공연 취소보험 | 메인 스테이지 · 기본 라인업, 무료 프로그램 · 시민 행사, 장소 · 안전 · 교통 |
| 누구 돈 | **관객 선순위 16억**(1만 원 × 16만 주) + **금융사 후순위 8.32억** = 사업비 **24.32억** | 시비 · 국비, 현장 판매 업종 협찬, 기본 입장권 |
| 수익원 | **글로벌 스테이지 업그레이드권**(8만 원, 매출 100% SPC) + 확장 존 F&B 입점수수료 · MD 마진 | 증권과 무관 |
| 두 층 사이 | 초과이익의 **50%가 부산 축제기금으로** 내려가 다음 해 Baseline이 됩니다 | |

1. **기본 경험은 투자와 무관합니다.** 투자가 부진해도 축제는 열립니다(축제의 하방 방어). 다만 **투자 원금은 보장되지 않습니다.**
2. **증권은 더하는 만큼만 만듭니다.** "있으면 축제가 커지는 것"만 공동사업으로 묶습니다.
3. **성공은 뼈대로 돌아갑니다.** 잘될수록 다음 해 Baseline이 두꺼워집니다.

### 구조 — 손실을 먼저 지는 쪽이 심사한다

| 주체(데모 이름) | 역할 · 조건 |
|---|---|
| **관객 · 선순위** | 1만 원 × 16만 주 = 16억, 목표수익 15%. 워터폴에서 가장 먼저 원금을 돌려받습니다. **체인 위 토큰은 이 층뿐**입니다 |
| **금융사 · 후순위** — 금융사 A (가상) | 8.32억, 목표수익 25%. **손실을 먼저 흡수합니다**(보증이 아닙니다). 후원사가 출자자가 됩니다 |
| **발행인 · SPC** — 삼락글로벌스테이지(가상) | Upside 사업 주체. 청약금 · 출자금 · 매출금은 SPC가 직접 갖지 않고 **신탁**에 둡니다 |
| **신탁사** — 신탁사 A (가상) | 청약금 · 후순위 출자금 · 매출금 보관, 마일스톤(M1~M4)별 사업비 인출 승인, 정산 확정 · 신탁 지급(데모에서는 모두 모의) |
| **증권사** — 증권사 A (가상) | 증권신고서 · 광고 승인, 청약 · 배정(모의) |
| **부산광역시** | Baseline 예산과 **비금전 보강**(장소 · 안전 · 교통 · 다년 개최 협약 · 홍보), 감독을 맡습니다. **금전 보증이나 손실보전은 하지 않습니다.** 받는 것은 로열티 3%와 초과이익 기금 50%입니다 |
| **위탁 운영사** — 기획사 A (가상) | SPC가 아닙니다. 정액 용역 + 성과보수(잔여이익 10%, 상한 1억) |
| **플랫폼** — BUSTAR | 심사 도구(STAR Score · STAR Agent), 청약 페이지, devnet 발행 · 분배 · 소각 실행 |

이해상충은 세 가지로 막습니다. 부산시와 위탁 기획사는 SPC 주체가 아닙니다. SPC 출자사의 이해관계 업체는 MD · F&B 계약에서 빠집니다. 부산시는 비금전 보강만 합니다.

**돈의 길(신탁 계좌 · 모의)** — 청약금 · 후순위 출자금 → 신탁 보관 → 사업비 마일스톤 인출 M1~M4(발행인(SPC) 요청 → 신탁 승인) → 매출금 신탁 집계 → D+45 워터폴 정산(발행인(SPC) 요청 → 신탁 확정) → 신탁 지급 · 관객 분배(devnet) · 토큰 소각 · 청산. BRF-27 기본 흐름에서 신탁 잔액은 **24.32억 → 0 → 3,279,647,727원 → 1,895,770,739원 → 90,739원**(끝전) 순으로 움직입니다.

**워터폴(회수재원 배분 순서)** — 회수재원 = 업그레이드권 순매출 − 예매처 수수료 4% − 부산시 로열티 3%(총판매 기준) + 확장 존 F&B · MD

1. 관객 원금 16억 → 2. 금융사 원금 8.32억 → 3. 운영사 성과보수 → 4. 관객 목표수익(15%까지) → 5. 금융사 목표수익(25%까지) → 6. 초과이익: **50% 부산 축제기금** / 50% 관객 · 금융사 반분

### 숫자 — 모두 설명용 가정 · 축제 1회차 정산 기준(연환산 아님)

판매율은 업그레이드권 판매율입니다(2일 × 일 2.5만 명 = 최대 5만 장 대비). 헤드라이너 개런티는 공개되지 않아 추정치를 썼습니다.

| 판매율 | 사업 손익 | 관객(선순위) | 금융사(후순위) | |
|---|---|---|---|---|
| **85%(기본)** | +7.5억 | **+18.5%** | **+31.7%** | 부산시 환원 **2.14억**(로열티 1.02억 + 축제기금 1.12억). 부산시는 Upside에 0원 |
| **65.1%** | 0 | 0% | 0% | **손익분기** — 이 아래면 이익 분배 없음 |
| 50% | −5.6억 | 0% | −67.6% | 금융사가 손실 흡수 |
| **42.8%** | −8.3억 | 0% | −100% | **관객 원금 손실 시작** — 후순위가 소진된 뒤 |
| 30% | −13.1억 | **−29.9%** | −100% | 관객 원금 손실 |

**발행 게이트 — 숫자가 안 맞으면 발행하지 않습니다.** 손익분기 판매율이 **80% 이하**일 때만 발행합니다. 기본 가정은 손익분기가 65.1%라 **발행 적합**입니다. 개런티를 올린 보수 가정(헤드라이너 7억 · 서브 2.5억 · 업그레이드권 7만 원 · 관객 모집 20억)은 손익분기가 91.1%여서 **발행하지 않음**으로 나오고, 서버도 이 상태에서는 구조 확정과 발행을 거부합니다.

숫자는 전부 백엔드가 계산하고, 화면은 다시 계산하지 않습니다. 덱 시뮬레이터 식을 원 단위 정수 계산으로 옮겼고(`backend/internal/score`), 시험으로 값을 고정해 두었습니다. 1주당 지급액은 원 단위 아래를 버리고, 남는 돈은 끝전(dust)으로 따로 적습니다. 판매율 85%면 1주당 11,848원, 끝전은 90,739원입니다. 2026-12-07 v7 · 신탁(D-49) 코드에서 백엔드 시험이 이 숫자로 모두 통과했습니다.

### 네 엔진

| 엔진 | 하는 일 | 데모에서 |
|---|---|---|
| **STAR Score** · 진단 | 개런티 · 가격 · 수용 인원으로 손익분기 · 손실 시작 판매율을 구하고, 10개 지표 100점 채점과 **발행 게이트**를 합니다. 프리셋은 기본 · 보수 · 낙관입니다 | 동작(콘솔). 투자자 앱에는 점수를 보이지 않습니다 |
| **STAR Agent** · 서류 | AI(Claude)가 투자계약증권 신고서 초안을 쓰고, 규칙이 필수 기재 누락을 점검하고, 사람이 승인합니다. 홍보 문구는 **행사 홍보 / 투자 광고 / 반려**로 분류합니다. 수익률을 말하는 문구는 투자 광고로 보고 위험 고지를 붙여 준법 심사로 보냅니다 | 동작(콘솔) |
| **STAR Launch** · 발행 · 정산 | Token-2022 + Transfer Hook으로 KYC 된 지갑만 보유하게 합니다. 판매 매출을 신탁에 집계하고, 워터폴 정산(신탁 확정) → 분배 → 소각으로 이어집니다 | **Solana devnet** 실제 트랜잭션(신탁은 모의) |
| **STAR Stage** · 청약 · 홍보 | 청약 페이지가 곧 축제 홍보 페이지입니다. 모집률은 라인업 수요 신호, 판매율은 공시입니다. 공유 보상은 **예매에만** 걸립니다(청약 전환에는 없음) | 투자자 앱 + 모의 연동(예매처) |

권리의 정본은 **전자등록 계좌부**입니다. 솔라나는 분배와 공시를 자동으로 처리하고 그 과정을 투명하게 보여 주는 실행 레이어입니다.

---

## 데모 따라 하기

제출 시점의 데모는 리셋 프리셋 **`default`** 상태입니다. BRF-27을 등록만 하고 아직 채점하지 않은 상태라, 투자자 앱의 BRF-27은 "준비 중"으로 뜨고 투자 숫자 없이 소개만 보입니다. 위험 숫자와 수익률은 증권신고서가 승인되면 공시됩니다. BIFF-27은 "오픈 예정" 카드입니다(금액은 예시).

단계 이름은 시연 영상과 같습니다. **① 발행 → ② 투자 → ③ 환매(정산) → ④ 분배금 입금 → ⑤ 소각**

- devnet mint는 서버에서 배정이 확정된 다음에 일어나서 ② 투자에 넣었습니다.
- ③의 "환매"는 축제가 끝난 뒤의 정산 · 상환입니다. **만기 전에 되사 주는 기능은 없습니다.**
- 신탁 단계(인출 · 정산)는 **발행인(SPC)이 요청하고 신탁사가 승인**합니다.
- 체인 단계(발행 · 전송 · 분배 · 소각)는 **플랫폼 운영자**가 실행합니다.

### 처음부터 끝까지 (콘솔 ↔ 투자자 앱)

| # | 어디서 | 계정 | 누를 것 | 여기서 볼 것 |
|---|---|---|---|---|
| | **① 발행** | | | |
| 1 | 콘솔 | `operator` | (상태가 다르면) 왼쪽 위 **데모 리셋** → "처음부터(S1 행사 등록)" → **데모 리셋** | BRF-27 등록 · 채점 기록 없음, BIFF-27 오픈 예정 |
| 2 | ISSUE › 행사 등록 | `issuer` | 시드된 BRF-27을 그대로 엽니다(새로 등록하지 않음) | "종목 구조 — 예산은 뼈대를, 투자는 스케일을": Upside / Baseline, 업그레이드권 8만 원 · 2일 × 2.5만 명 = 5만 장, Upside 사업비 24.32억 = 관객 선순위 16억 + 금융사 후순위 8.32억(계좌부 · 신탁 모의) |
| 3 | ① STAR Score | `issuer` | **채점하기** → 발행 게이트의 보수 · 기본 카드를 눌러 비교 → 업그레이드권 판매율 슬라이더 | "이 라인업이면 증권이 되는가": **기본 65.1% 발행 적합 / 보수 91.1% 발행하지 않음**(기준 80%) · 낙관. 10지표 점수(기본 83점 조건부추진, 보수 69점 구조보완). 85%에서 관객 +18.5% · 금융사 +31.7%, 판매율 민감도 표, 사업비와 조달 |
| 4 | ① STAR Score | `issuer` | 기본 시나리오로 **구조 설계 확정** → 확인 창 **구조 설계 확정** | 보수 시나리오에서는 단추가 꺼지고, 서버도 거부합니다(409 `ISSUE_GATE_FAILED`) |
| 5 | ③ 증권신고서 | `issuer` | **신고서 초안 만들기**(STAR Agent) → "필수 기재 누락 점검" → "기재 사항 보완" 체크 → **기재 사항 반영해 새 판 만들기** → **PDF로 저장** | 목차 · 누락 점검(규칙) · 판 사이 정정 diff. 인쇄본 예시는 [docs/examples](docs/examples/brf27-securities-filing-v3-sample.pdf). 인쇄본 첫 장에 손실 시작 42.8% · 손익분기 65.1%가 있고, **가상 발행인(SPC) 개요 · 재무상태표 · 추정 손익 · 사업비 집행 · 자금 조달 표**, 이해상충 3원칙, 투자위험(출연 취소 → 취소보험 · 대체 출연 · 수시공시)이 들어갑니다. 매 쪽에 "가상" 표시가 있습니다 |
| 6 | ④ 광고 심사 | `issuer` | (심사 전이면) **분류하기**. 직접 한 줄 써서 **더하고 분류하기** → **광고 심사로 보내기** | 행사 홍보 / 투자 광고(위험 고지 · 준법 심사) / 반려(예: "수익 확정") |
| 7 | ⑤ 승인 · 제출 | `broker`("증권사로 바꿔 승인") | **승인** → 확인 창 **승인** | Maker 발행인(SPC) → Checker 증권사 A (가상). 승인한 뒤에야 투자자 앱에 위험 숫자가 공시됩니다. 공시 시스템 제출은 모의입니다. 승인 뒤 ③ 증권신고서 화면의 **승인본 내려받기**에서 신고서를 **Word**(.docx, 고칠 수 있음)와 **PDF**로 받습니다 |
| 8 | OPERATE › 청약 · 배정 | `broker` | **청약 열기** | 모집 중. 데모 투자자 A의 65주 시드 청약이 함께 들어가고, 청약금은 신탁 보관(모의)으로 잡힙니다 |
| | **② 투자** | | | |
| 9 | 투자자 앱 | `investor-b`(데모 계정으로 둘러보기) 또는 Google 가입 | 홈 BRF-27 카드 → 종목 페이지 → **청약하기 · 1만 원부터** → 수량 → 위험 확인 체크 → **청약하기** | **종목 첫 칸 = 위험**: "원금이 보장되지 않습니다", 42.8% 미만이면 원금 손실, 금융사 후순위 8.3억("보증이 아닙니다"). 청약 시트에 "청약금은 신탁 보관(모의)" · "신탁사 A (가상) · 모의 연동"이 나옵니다. 선예매 · 굿즈 혜택은 증권 밖입니다. Google 가입 계정은 먼저 **내 지갑 › KYC 신청하기** → 콘솔 `operator` **OPERATE › KYC · 허가 목록**에서 **KYC 승인**을 거칩니다 |
| 10 | OPERATE › 청약 · 배정 | `broker` → `trustee` | **배정 확정 요청** → "신탁사로 바꿔 승인" → "배정 확정" 카드의 **승인** → 확인 창 **배정 확정** | 안분 배정(배정 비율 76.9% — 65주 → 50주, 환급 150,000원). 경쟁률을 재현하는 다른 채널 청약은 가상입니다 |
| 11 | TRUST › 신탁 계좌 | `trustee` | 열어 보기 | "BRF-27 관리신탁 계좌(모의)": 지금 잔액 **2,432,000,000원**(= 사업비). 원장 줄에 청약금 입금 · 초과 청약 환급 · 금융사 후순위 출자금 입금 832,000,000원이 있고, 원장 대사 "관객 선순위 청약 확정액 + 금융사 후순위 출자 = 사업비"가 일치로 나옵니다 |
| 12 | ISSUE › STAR Launch → 청약 · 배정 | `operator` | **발행하기** → "청약 · 배정으로" → **배정분 전송** → 확인 창 **배정분 전송** | devnet mint 160,000주(Token-2022: Default Frozen · Metadata · Transfer Hook · Permanent Delegate). 배정 투자자마다 허가 목록 등록과 잠김 풀기를 한 뒤 전송합니다. 서명과 탐색기 링크가 나오고, 투자자 앱 **내 지갑**에 50주가 들어옵니다 |
| 13 | STAR Launch "비인가 지갑 전송" | `operator` | **전송하기**(issuer → investor-x 10주) | **Transfer Hook이 거부합니다**(`RECIPIENT_NOT_WHITELISTED`, 6001). 실패 카드는 거부한 층을 나눠 보입니다(Transfer Hook 허가 목록 / Token-2022 잠긴 계정). 실패도 devnet에 남습니다 |
| 14 | TRUST › 사업비 인출 | `issuer` → `trustee` | M1 "근거 확인" 모두 체크 → **인출 요청** → "신탁사로 바꿔 승인" → **인출 승인** → 확인 창 **인출 승인**. M2 · M3 · M4도 같은 순서 | M1 8,000만 · M2 8.17억 · M3 2.75억 · M4 12.6억 = **24.32억**. 받는 곳은 "기획사 A (가상) · 공급사(모의)"이고, 공동 확인 "금융사 A 확인(모의)"이 붙습니다. 신탁 잔액 24.32억 → **0**. 앞 단계가 승인되기 전에는 잠겨 있습니다(서버 409 `MILESTONE_ORDER`) |
| | **③ 환매(정산)** | | | |
| 15 | OPERATE › 매출 연동 | `operator` | **가상 판매 배치 — n차** 네 번 | 판매율 29.8% → 55.3% → 72.3% → 85%(42,500 / 50,000장). 판매율 막대 위에 **손실 시작 42.8% · 손익분기 65.1% 두 기준선**이 있습니다. 투자자 앱 종목 페이지에도 판매율이 공시되고, 공유 링크로 업그레이드권을 예매해 볼 수 있습니다(예매처 모의) |
| 16 | TRUST › 신탁 계좌 | `trustee` | 열어 보기 | 매출금 집계로 잔액 **3,279,647,727원**(= 회수재원 3,177,647,727 + 로열티 102,000,000). 대사 "매출금 집계 = 판매 원장"이 일치로 나옵니다 |
| 17 | TRUST › 정산 확정 | `issuer` → `trustee` | "판매 마감을 확인했습니다" 체크 → **정산 요청** → "신탁사로 바꿔 확정" → **정산 확정** → 확인 창 **정산 확정** | 요청하면 "서버가 확인한 근거(요청 때)" 세 줄(판매 마감 · 배치 4/4 / 사업비 인출 M1~M4 완료 / 신탁 매출금 집계 = 판매 원장)과 워터폴 미리보기(저장 안 함)가 나옵니다. 신탁사 화면에도 확정 전에 같은 미리보기(1주당 11,848원)가 보입니다. 확정하면 워터폴은 관객 원금 16.0억 · 금융사 원금 8.3억 · 운영사 성과보수 0.7억 · 관객 수익 3.0억 · 금융사 수익 2.6억 · 부산 축제기금 1.1억(로열티 1.0억은 별도)입니다. "정산 지급 — 신탁 원장" 네 줄은 로열티 · 금융사 후순위 · 운영사 성과보수 · 부산 축제기금이고, 신탁 잔액은 **1,895,770,739원**(관객 몫)이 됩니다 |
| 18 | OPERATE › 정산 · 분배 | `trustee` 또는 `operator` | 열어 보기 | "① 정산 원장 합계"의 사업 손익은 +745,647,727원입니다. "② 투자자 배분": 관객 선순위 수익률 +18.5% · **1주당 지급액 11,848원**(원 단위 버림 · 나머지 90,739원) |
| | **④ 분배금 입금** | | | |
| 19 | OPERATE › 정산 · 분배 | `operator` | **분배 실행** → 확인 창 **분배 실행** | "분배 — 보유자별 서명": 분배 전 발행인 잔량 소각 → 1주당 11,848 vKRW를 보유자별 서명으로 보냅니다. 체인 밖 배정분은 "계좌부 · 신탁 지급(모의)"입니다. "워터폴 결과 — 누가 받나"에서 금융사 · 운영사 · 부산시 몫은 신탁 지급(모의)입니다. TRUST › 신탁 계좌의 마지막 줄 "관객 선순위 분배" 뒤 잔액은 **90,739원**(끝전)이고, 대사 "청산 뒤 잔액 = 끝전(dust)"이 일치로 나옵니다 |
| 20 | 투자자 앱 › 내 지갑 · 내 투자 | 청약한 계정 | 열어 보기(안 바뀌었으면 "새로 읽기") | 분배 카드 "정산 분배 · 1주당 11,848 × 50주" **592,400 vKRW** + 서명 · 탐색기 링크. 내 투자 **+18.5%**("축제 1회차 정산 기준 · 연환산 아님"), 부산시 환원(로열티 1.02억 + 초과이익 기금 1.12억), BRF-28 우선 청약권(표시만) |
| | **⑤ 소각** | | | |
| 21 | OPERATE › 정산 · 분배 | `operator` | **소각 실행** → 확인 창 **소각 실행** | 소각(Permanent Delegate): 소각 뒤 공급량 **0주**, "공급량 0 — 모든 토큰이 소각되어 종목이 종료되었습니다" |
| 22 | Solana Explorer | — | 아래 "devnet 주소"의 authority 링크 | 방금 실행한 서명들. 맨 위가 소각이고, Transfer Hook 거부는 Failed로 보입니다 |

투자자 앱의 **내 지갑 › 보내기**로 "데모 투자자 X(허가 목록 밖)"에게 보내 봐도 체인이 막습니다. 투자자가 직접 보낼 때도 마찬가지입니다.

### 빠른 길 — 데모 리셋 프리셋

콘솔에서 `operator`로 왼쪽 위 **데모 리셋**을 누르고, 어디서부터 시작할지 고릅니다. 리셋은 종목 기록(DB)만 되돌립니다. devnet은 그대로 두기 때문에 다음 발행 때는 새 mint가 생깁니다.

| 리셋 창의 이름(`preset`) | 시작 상태 | 이어서 할 것 |
|---|---|---|
| 처음부터(S1 행사 등록) (`default`) | BRF-27 등록 · 채점 기록 없음, BIFF-27 오픈 예정. 신탁 원장은 비어 있습니다 — **제출 상태** | 위 표 2번부터 |
| 채점 상태(녹화용) (`scored`) | BRF-27이 기본 프리셋으로 채점됨(83점 · 발행 적합) | 3번의 기본 ↔ 보수 게이트 비교 → 4번 구조 설계 확정부터 |
| 승인 상태(S7 STAR Launch부터) (`approved`) | 채점 → 구조 설계(기본) → 시드 신고서 3판 · 광고 심사 → 승인. 투자자 앱은 "청약 예정"이고 숫자가 공시됩니다 | 8번 청약 열기부터. STAR Launch에서 청약 없이 바로 발행하는 이전 흐름도 되지만, 그때는 신탁 원장이 비어 사업비 인출 단계가 없습니다 |
| 청약 중(새 투자자 청약 · 배정부터) (`subscription`) | 승인 + 청약 열림 + 데모 투자자 A 65주 시드 청약. 신탁 원장에는 청약금 650,000원 한 줄이 있습니다. 투자자 앱은 "모집 중"(덱의 첫 화면)입니다 | 9번(투자자 앱 청약)부터 |

발행 이후 상태의 프리셋은 없습니다. 발행하려면 devnet mint가 있어야 해서 DB 시드만으로는 만들 수 없습니다.

---

## 무엇이 진짜로 동작하고, 무엇이 모의 · 설계인가

| 구분 | 무엇 |
|---|---|
| **실제 동작**(백엔드 계산 · DB 기록 · 화면) | 행사 등록 · 입력 수정 · STAR Score 채점(룰 엔진 10지표) · 발행 게이트 · 프리셋 기본 / 보수 / 낙관 · 판매율 시뮬레이션 · 판매율 민감도 표 · 워터폴 · 구조 설계 확정(게이트 실패면 서버 거부). 증권신고서 AI 초안(Claude — 문장만 AI, 숫자 · 표는 백엔드 계산값) · 필수 기재 누락 점검(규칙) · 정정 diff · 가상 발행인(SPC) 재무 표 · 인쇄 화면 → PDF · 승인본 Word(.docx) 내려받기. 홍보 문구 3분류. 역할별 Maker/Checker(광고 심사 → 증권사 승인, 배정 요청 → 신탁 승인, 사업비 인출 요청 → 신탁 승인, 정산 요청 → 신탁 확정). Google 로그인 · 가입, 데모 KYC 신청 · 승인, 청약, 안분 배정. **신탁 계좌 원장** — 모의 신탁의 장부를 백엔드가 기록 · 계산합니다(줄마다 잔액, 원장 대사 5줄). 가상 판매 집계 · 판매율 공시, 실시간 알림(SSE), 내 투자 |
| **Solana devnet 실제 트랜잭션** | Token-2022 종목 mint(Transfer Hook · Default Account State · Metadata Pointer · Permanent Delegate + 메타데이터), KYC 승인(허가 목록 등록 + 잠김 풀기), 배정분 전송, **Transfer Hook 비인가 전송 거부**, 사용자 수탁 지갑 생성 · 보내기, 분배 전 발행인 잔량 소각, Anchor 분배 프로그램으로 vKRW 분배, Permanent Delegate 전량 소각(공급량 0) |
| **모의 연동 · 가상 데이터** | **모든 회사가 가상입니다** — 발행인(SPC) 삼락글로벌스테이지 · 증권사 A · 신탁사 A · 금융사 A · 기획사 A · 예매처 A. **신탁은 모의입니다**: 청약금 · 출자금 · 매출금 보관, 사업비 인출, 신탁 지급, "금융사 A 확인(모의)"은 원장 기록뿐이고 신탁 계좌는 없습니다. **증권사도 모의입니다**: 계좌관리기관 · 공시 시스템 제출. **원화도 모의입니다**: 원화는 오가지 않고, 분배 자산 vKRW는 devnet 가상 토큰입니다. 그 밖에 전자등록 계좌부, 예매처 판매 데이터(가상 판매 배치), 실제 신원 확인 없는 데모 KYC, 경쟁률을 재현하는 다른 채널 청약도 모의 · 가상입니다. **체인 위 토큰은 관객 선순위뿐**이고, 금융사 후순위 · 부산 축제기금 · 운영사 몫은 신탁 지급(모의) 기록으로만 보입니다. 사업비 인출과 신탁 지급에는 체인 서명이 없습니다 |
| **대체 경로**(쓰면 화면에 배지로 표시) | AI가 늦거나 실패하면 캐시 · 규칙 기반 대체 응답을 씁니다. devnet RPC가 막히면 미리 실행해 검증해 둔 서명(사전 실행)을 씁니다. 아래 BRF-27 회차 기록은 모두 실제 실행(live)입니다 |
| **표시만**(글자 · 배지만, 뒤에 기능 없음) | BRF-28 우선 청약권, 정산보고서(콘솔 정산 요약과 분배 서명 탐색기 링크로 대신), BIFF-27(오픈 예정 카드 — 금액은 예시) |
| **설계만**(콘솔 메뉴는 자리표시) | OPS › 3자 대사(일 1회 계좌부 · 솔라나 공급량 · 신탁 대사 — 신탁 계좌 화면의 "원장 대사"는 신탁 원장 안의 맞춤 확인이고, 체인 공급량과 맞추는 3자 대사가 아닙니다), OPS › 결재함(결재는 각 화면 안에서 합니다), STAR STAGE › 홍보 센터, ISSUE › ② 구조 설계 화면(확정은 ① STAR Score에서), 부산시 다년 협약 · 금융사 라인업 심사권 · 축제 파이프라인 |
| **하지 않음** | 메인넷, 실제 원화 결제 · 송금, 실제 신탁사 · 증권사 · 예매처 · 공시 시스템 연동, 투자자가 직접 키를 가진 지갑(브라우저 지갑 확장), 공개 신고서 사례 검색(RAG), 투자설명서 초안(증권신고서만 만듭니다), 축제 가정값(개런티 · 가격 · 수용 인원)을 화면에서 직접 고치는 입력(프리셋으로만 비교 — API는 받습니다), 만기 전 환매, 투자자 앱에 STAR Score 노출(의도적으로 콘솔에만), 실제 행사 주최 측 · 부산광역시와의 협의 |

### 알려진 한계 (데모 · devnet 수준)

- **수탁형 지갑**: 투자자 키는 체인 게이트웨이가 만들고 서명합니다. 투자자가 키를 갖거나 내보낼 방법은 없습니다. 암호화 열쇠도 HSM · KMS가 아니라 서버 환경변수 하나에 들어 있습니다.
- 체인의 모든 권한(mint · 동결 · Hook 설정 · Permanent Delegate · 분배)이 **authority 키 하나**에 몰려 있습니다. Maker/Checker 결재는 백엔드에만 있고 체인에는 없습니다.
- 신탁 원장 · 마일스톤 인출 · 정산 결재는 **백엔드 기록**입니다. 실제 신탁 계좌도, 원화 이동도, 금융사의 공동 확인도 없습니다.
- 데모에서 다시 발행해야 해서 mint 권한을 거두지 않았습니다. 그래서 소각 뒤 공급량 0이 체인에서 영구히 잠기지는 않습니다.
- Transfer Hook의 보유 한도는 **주식 수 기준**뿐입니다. 원화 기준 투자한도는 체인에 없습니다.
- 정산액은 체인이 아니라 백엔드가 계산합니다. 체인은 받은 금액을 보유 비율대로 나눌 뿐이고, 지급 자산 vKRW는 **실제 원화가 아닌 devnet 가상 토큰**입니다.
- 데모 리셋은 devnet을 되돌리지 않습니다. 지난 회차에 받은 vKRW는 지갑에 그대로 쌓입니다. 내 투자 화면에서는 예수금으로 잡히고 종목 수익률에는 들어가지 않습니다.
- STAR Score 10개 지표의 배점은 덱 시나리오를 재현하도록 데모용으로 정한 규칙이고, 실제 심사 기준이 아닙니다.

---

## 구조

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/karriz-dev/bustar/main/docs/diagrams/architecture-dark.png">
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/karriz-dev/bustar/main/docs/diagrams/architecture-light.png">
  <img alt="BUSTAR 구조: 투자자 앱과 운영 콘솔 → Cloudflare Tunnel → nginx 빌드본 → bustar-api(Go · Fiber v3). bustar-api는 Anthropic Claude(STAR Agent)를 부르고, 외부 기관은 모의 연동(백엔드 기록만)이다. 내부망의 PostgreSQL과 bustar-chain 게이트웨이를 거쳐 Solana devnet(Token-2022 종목 mint · bustar_hook · bustar_distribution · vKRW)에서 실행한다." src="https://raw.githubusercontent.com/karriz-dev/bustar/main/docs/diagrams/architecture-light.png" width="100%">
</picture>

그림 원본은 [`docs/diagrams/architecture.html`](docs/diagrams/architecture.html)입니다(design.md 토큰, 다시 뽑기는 `docs/diagrams/render.sh`).

<details>
<summary>글자로 된 구조도</summary>

```
 투자자 앱(모바일 웹)                  운영 콘솔
 bustar.carl-lee.dev                  bustar-admin.carl-lee.dev
 frontend/apps/web                    frontend/apps/admin
          └──────────────┬──────────────────┘
               nginx 빌드본(deploy/static) — 같은 출처 /api/v1
                         │
            bustar-api  (Go · Fiber v3)  ────────► Anthropic Claude (STAR Agent)
            STAR Score 룰 엔진 · 워터폴 · 원장 · 신탁 원장(모의) · 인증(JWT · Google ID 토큰)
              │ GORM                          │ HTTP(내부망 · 토큰)
              ▼                               ▼
       PostgreSQL                     bustar-chain (Node · TS 체인 게이트웨이)
       계좌부 · 신탁 원장(모의),         서명 키는 여기에만 · 멱등 키 · 사전 실행 기록
       수탁 지갑 암호문                         │ @solana/web3.js · spl-token · Anchor 클라이언트
                                              ▼
                                  Solana devnet
                                  Token-2022 종목 mint + bustar_hook(Transfer Hook · 화이트리스트)
                                  bustar_distribution(분배) · vKRW(가상 원화)
```

</details>

- 브라우저는 백엔드만 부릅니다. 체인 게이트웨이와 DB는 바깥에 열지 않습니다.
- 업무 규칙(점수 · 시뮬 · 승인 · 신탁 · 상태 전이)은 백엔드에만, 체인 규칙(화이트리스트 · 동결 · 소각)은 프로그램에만 있습니다. 화면은 받은 값을 그리기만 합니다.
- 권리 구조: **전자등록 계좌부(권리의 정본)** ⇄ 일 1회 3자 대사(설계) ⇄ **Solana(실행 · 투명성 레이어)**.

더 볼 문서: [`docs/architecture.md`](docs/architecture.md) · API 계약 [`docs/api.md`](docs/api.md)(신탁 · SPC는 §0.15) · 체인 계약과 devnet 기록 [`docs/chain-api.md`](docs/chain-api.md) · 상품 정리 [`docs/concept.md`](docs/concept.md) · 디자인 기준 [`design.md`](design.md)

## 기술 스택

| 층 | 쓰는 것 |
|---|---|
| 프런트 | React 19 · TypeScript · Vite 8 · Tailwind CSS 4 · Zustand · TanStack Query · React Router · lucide, npm workspaces, Biome, Vitest. 컴포넌트 라이브러리 `@bustar/ui` |
| 백엔드 | Go 1.26 · Fiber v3 · GORM(pgx) · PostgreSQL · JWT, Google Identity Services ID 토큰 검증, 실시간 알림 SSE |
| AI | Anthropic Claude(`claude-sonnet-5-5`). 백엔드에서만 호출하고, 같은 입력은 캐시합니다. 키가 없으면 규칙 기반 대체 응답을 씁니다 |
| 체인 | Solana **devnet** · Token-2022(Transfer Hook · Default Account State · Metadata Pointer · Permanent Delegate) · Anchor 1.2.2 · Agave 4.1.2 · Node 24 게이트웨이(`@solana/web3.js` 1.99 · `@solana/spl-token` 0.4.15) |
| 실행 · 배포 | Docker Compose, nginx(빌드본 서빙), Cloudflare Tunnel |

## 폴더 구조

```
backend/            Go API — cmd/api, internal/(score · festival · filing · agent · alloc · settle · chain · store · api …),
                    migrations/(기동 때 적용), seed/(데모 계정 · BRF-27 · BIFF-27), vendor/
chain/              programs/bustar_hook · bustar_distribution(Anchor), gateway/(TS 체인 게이트웨이),
                    scripts/(빌드 · 배포 · e2e), records/(devnet 실행 기록), TOOLCHAIN.md(고정한 판)
frontend/           npm workspaces — apps/web(투자자 앱) · apps/admin(운영 콘솔) · apps/design(컴포넌트 갤러리) · packages/ui(@bustar/ui)
deploy/dev/         개발용 compose(bustar-api · bustar-chain)
deploy/static/      빌드본 nginx 서빙 · 전환 · 화면 smoke 시험
docs/               architecture · api · chain-api · concept · diagrams/(구조도 원본) · examples/(증권신고서 예시) · research/(부산 리서치 · 이미지 출처)
design.md           디자인 기준
pmo/                계획 · 덱 주장 추적 · 결정 · 위험
video/              시연 영상 구성(글 · 도구 · 녹화 회차 서명 — 녹화 · 렌더 결과물은 저장소에 없음)
scripts/git-hooks/  커밋 전 비밀값 검사
```

## 로컬에서 실행

먼저 알아 둘 것:

- 이 저장소의 compose는 데모 서버 환경을 기준으로 짰습니다. PostgreSQL은 외부 Docker 망 `cws-shared`에 있고, devnet 키 디렉터리는 저장소 밖에 둡니다. **새 PC에서 처음부터 띄우는 절차는 따로 시험해 보지 않았습니다.** 아래 순서는 데모 서버 설정을 옮겨 적은 것입니다.
- 비밀값 파일(`deploy/dev/.env` · `ai.env` · `chain.env`)은 저장소에 없습니다. 예시 파일도 두지 않았고, 필요한 이름만 아래 표에 적었습니다.
- 체인 게이트웨이까지 돌리려면 자기 devnet 지갑과 SOL이 있어야 합니다. 이 저장소로 배포한 프로그램과 mint 권한 키는 공개하지 않습니다. 다른 키로 쓰려면 프로그램을 새 ID로 배포해야 합니다(`chain/TOOLCHAIN.md`).
- Google 로그인 클라이언트 ID는 데모 주소에서만 허용됩니다. 로컬에서는 데모 투자자 계정으로 들어가세요(자기 `GOOGLE_CLIENT_ID`를 넣으면 켜집니다).

필요한 환경변수는 아래 표와 같습니다. 값은 직접 만들어 넣으세요. compose가 세 파일을 모두 읽기 때문에 파일은 있어야 합니다(선택 값은 비워 두면 됩니다).

| 파일 | 이름 | 뜻 |
|---|---|---|
| `deploy/dev/.env` | `DATABASE_URL` | PostgreSQL 접속 주소 |
| | `BUSTAR_JWT_SECRET` | 32바이트 이상 무작위 값 |
| | `BUSTAR_CHAIN_TOKEN` | 백엔드 ↔ 체인 게이트웨이 내부 토큰(`chain.env`와 같은 값) |
| | `GOOGLE_CLIENT_ID` | (선택) Google 로그인 |
| `deploy/dev/ai.env` | `ANTHROPIC_API_KEY` | (선택) STAR Agent — 없으면 규칙 기반 대체 응답 |
| `deploy/dev/chain.env` | `BUSTAR_CHAIN_TOKEN` | 위와 같은 값 |
| | `BUSTAR_WALLET_ENCRYPTION_KEY` | 수탁 지갑 암호화 열쇠(base64 32바이트) |
| | `SOLANA_RPC_URL` | (선택) devnet RPC — 비우면 공용 devnet |

```sh
git clone https://github.com/karriz-dev/bustar.git && cd bustar

# 1) 백엔드 API — 기동할 때 마이그레이션을 적용하고, 데모 모드(BUSTAR_DEMO=1)면 데모 계정 · BRF-27 · BIFF-27 시드를 넣습니다
docker network create cws-shared            # compose 가 외부 망으로 기대함
docker compose -f deploy/dev/docker-compose.yml up -d --build bustar-api
curl http://127.0.0.1:18400/api/v1/health

# 2) 체인 게이트웨이 — compose 의 키 디렉터리 볼륨(/root/.config/bustar/solana)을 자기 경로로 바꾼 뒤
docker compose -f deploy/dev/docker-compose.yml up -d --no-deps --build bustar-chain

# 3) 프런트(Node 22.12 이상) — 개발 서버가 /api 를 127.0.0.1:18400 으로 넘깁니다
cd frontend && npm ci
npm run dev -w apps/web       # 투자자 앱 http://localhost:3061
npm run dev -w apps/admin     # 운영 콘솔 http://localhost:3062
```

시험:

```sh
# 백엔드(Go 를 설치하지 않고 컨테이너로 — 의존성은 vendor/)
docker run --rm --network none -v "$PWD/backend":/src:ro -w /src \
  -e GOFLAGS=-mod=vendor -e GOPROXY=off golang:1.26.8-alpine3.24 go test ./...

# 프런트
cd frontend && npm test && npm run typecheck && npm run lint && npm run build
```

2026-12-07 v7 · 신탁(D-49) 코드로 돌린 결과입니다.
- 백엔드: gofmt 깨끗, `go vet` · `go test ./...` 통과, PostgreSQL 통합 시험 통과.
- 프런트: typecheck · lint · build 오류 0, 시험 통과(admin 109 · web 108 · ui 119).
- 데모 주소: https 화면 smoke 117/117 통과(`deploy/static/smoke.sh`).

체인 프로그램 빌드, 로컬 validator 시험, devnet 배포 방법은 [`chain/TOOLCHAIN.md`](chain/TOOLCHAIN.md)에 있습니다(개발 이미지 `bustar-solana-dev:a1.2.2-agave4.1.2`, 호스트에는 아무것도 설치하지 않음). 데모 주소의 빌드본 서빙은 [`deploy/static/README.md`](deploy/static/README.md)를 보세요.

---

## devnet 주소

클러스터는 **devnet만** 씁니다. 탐색기 링크는 브라우저로 여세요(탐색기는 스크립트 요청을 막습니다).

| 무엇 | 주소 |
|---|---|
| Transfer Hook 프로그램 `bustar_hook` | [`igLsyugv3Pf9tuijnfjMQyHNFh148ETGKrSzikkMbTa`](https://explorer.solana.com/address/igLsyugv3Pf9tuijnfjMQyHNFh148ETGKrSzikkMbTa?cluster=devnet) |
| 분배 프로그램 `bustar_distribution` | [`FHB8U6LFR2f4miNNZjTEveiWXpsQyY9vh4dZs9TUc1fH`](https://explorer.solana.com/address/FHB8U6LFR2f4miNNZjTEveiWXpsQyY9vh4dZs9TUc1fH?cluster=devnet) |
| Hook Config(화이트리스트 권한자) | [`6hHJi2iKaf8QxN8Cd89rmofCbSZMSpTRJQnnpdbSK2Jf`](https://explorer.solana.com/address/6hHJi2iKaf8QxN8Cd89rmofCbSZMSpTRJQnnpdbSK2Jf?cluster=devnet) |
| vKRW — 분배용 가상 원화(실제 원화 아님) | [`7qAUNPbvzPCCTasYsJbDqQeLmzrwQMug3iybYAMskJh6`](https://explorer.solana.com/address/7qAUNPbvzPCCTasYsJbDqQeLmzrwQMug3iybYAMskJh6?cluster=devnet) |
| authority(권한 · 수수료 지불 — 모든 서명이 여기 쌓임) | [`3FPa6eidnYAjtFc3um6MK1aBiFYBX1isudtg3Jc2UjL8`](https://explorer.solana.com/address/3FPa6eidnYAjtFc3um6MK1aBiFYBX1isudtg3Jc2UjL8?cluster=devnet) |
| issuer(발행인(SPC) 지갑 — 발행분을 처음 받음) | [`Ff7UNND2HSiLfKN5nVit9wcxyyn5dHrqP7Gag4sjVEK9`](https://explorer.solana.com/address/Ff7UNND2HSiLfKN5nVit9wcxyyn5dHrqP7Gag4sjVEK9?cluster=devnet) |
| investor-a · investor-b(KYC 완료) | [`6oMQ6S35NtNLfeYhTt6hXUY8dhwKGV6yB5wsuU8RsPKN`](https://explorer.solana.com/address/6oMQ6S35NtNLfeYhTt6hXUY8dhwKGV6yB5wsuU8RsPKN?cluster=devnet) · [`6LRDxK89bj9P1LDix41TxWsoZiVtpDgE24mFUDVHdz8g`](https://explorer.solana.com/address/6LRDxK89bj9P1LDix41TxWsoZiVtpDgE24mFUDVHdz8g?cluster=devnet) |
| investor-x(허가 목록 밖) | [`ALRdkSv6wgCdpkhnfrhgZMV5mN5nK9Ssa75xwoZQuUr9`](https://explorer.solana.com/address/ALRdkSv6wgCdpkhnfrhgZMV5mN5nK9Ssa75xwoZQuUr9?cluster=devnet) |
| treasury(vKRW 분배 원천) | [`4wy3cB4KDyZ1jmFFwvtYvq51KPNdjUGsNfZLtFMh7MEG`](https://explorer.solana.com/address/4wy3cB4KDyZ1jmFFwvtYvq51KPNdjUGsNfZLtFMh7MEG?cluster=devnet) |

데모 리셋을 할 때마다 발행은 **새 mint**를 만듭니다. 콘솔 STAR Launch와 투자자 앱 내 지갑에 그 회차의 mint · 서명 · 탐색기 링크가 나옵니다.

### BRF-27 회차 기록

2026-12-07 데모 주소에서 `default`부터 시연 영상 녹화 흐름 전체(위 표 1~22번)를 한 번에 실행했고, 실패 없이 끝났습니다. 모든 체인 단계가 실제 실행(live)이었습니다. 실행 뒤 데모 상태는 `default`로 되돌렸습니다.

- 이 회차의 mint: [`3A1hwosPCb1dkZSvGQfgdu5AMB1vRgzA2PHzbbs8F6Ys`](https://explorer.solana.com/address/3A1hwosPCb1dkZSvGQfgdu5AMB1vRgzA2PHzbbs8F6Ys?cluster=devnet)
- 소각 뒤 공급량: RPC `getTokenSupply` = 0

| 장면 | 서명 |
|---|---|
| 발행(mint) · Token-2022 · 관객 선순위 160,000주 | [`uQMQkb5y…`](https://explorer.solana.com/tx/uQMQkb5yNNWTzabV3qS7446EbsgMhNFvyTLdQp8QTYss5RHZkEakiBzdzBPKjHJg2SjZpdwaVu5siByMprdeSAJ?cluster=devnet) |
| KYC 승인(허가 목록 등록 · 잠김 풀기) · investor-a | [`3V7WXvRd…`](https://explorer.solana.com/tx/3V7WXvRdrsZjhhFkign4n6U6J5moQWAncfDgCcvit6EqZWftJ31BhSHmyPTt3daYpfpCAhCunCBzo587UBX91esy?cluster=devnet) |
| 배정분 전송 · investor-a 50주 — **Transfer Hook 통과**(로그 `BUSTAR_HOOK_PASS`) | [`f2Ry3GBv…`](https://explorer.solana.com/tx/f2Ry3GBvCJkQjLGjVmWihmJSjWGeAZ2qXeyAdt2Wq3iKCkjTLbzBy6ARp9EJAqbYV2ig23H68CkTU7gaHZcvL2k?cluster=devnet) |
| KYC 승인(허가 목록 등록 · 잠김 풀기) · investor-b | [`52gNgC8G…`](https://explorer.solana.com/tx/52gNgC8G4eCNThbNzXGafK8pxSPL7TkW3Vhsm5GP4a1ieFKRQ1uEEUPak9EUCbV7Z4s1GMg437doXPF1jtif2Pgv?cluster=devnet) |
| 배정분 전송 · investor-b 50주 | [`5EkDywFR…`](https://explorer.solana.com/tx/5EkDywFRsRC64RpMhhmQDmmJgxMFXxGW5PNdTuuABet1Zb7QVujxU9QmTH56UuD3Vqg5AJ9Vo34a1uxsGpUdFdnp?cluster=devnet) |
| **비인가 전송 거부** issuer → investor-x 10주 — **Transfer Hook `RECIPIENT_NOT_WHITELISTED`(6001)** | [`3zWTE7gv…`](https://explorer.solana.com/tx/3zWTE7gvitorEXL2UUCyck9gY5Up4r1CdM9kjrzfA8EmT6WZaCevB6KdyuheYdvbGsJAa8wfNr5L1PdC3oSohfZn?cluster=devnet) |
| 분배 전 발행인 잔량 소각 159,900주(160,000 → 100) | [`4iPHZ5X9…`](https://explorer.solana.com/tx/4iPHZ5X9y8x2rFpchAxckeKUqBnY4s6YdWzbPJRV3fRwmdtE1KsCFgpbsUaPXAbcY7M8iE8h6vrBBTkoJgTGznLH?cluster=devnet) |
| 분배 · investor-a 50주 × 11,848 = 592,400 vKRW | [`3VxNEEgX…`](https://explorer.solana.com/tx/3VxNEEgX6k2xWBgUUBhMU7nhrakC6oCvDADgQRSvZaky8drNLP9GRNCkcNmCnCHTF7nhJbFTgDQ8AcrHEyZWzqYF?cluster=devnet) |
| 분배 · investor-b 50주 × 11,848 = 592,400 vKRW | [`5zAANNsQ…`](https://explorer.solana.com/tx/5zAANNsQWxXDAjCwG2HEde9uaabL3jcn2S3Y5QLyQyFzRQa5JR7h63veoE843Hqf94gsiynuTEBLhBCNnR2JENkU?cluster=devnet) |
| 분배 기록(체인 분배 계정) | [`5pbv81Qi…`](https://explorer.solana.com/tx/5pbv81QipnGJb2NdsQ6a2mxEVF45CRGQwWPwdhHhJKcRzDJ3AyebFTofDw6sAnxbW7xNcxktSkeGDFLHLF7HiZdt?cluster=devnet) |
| 최종 소각(Permanent Delegate) 100주 → **공급량 0** | [`G5sDo5iU…`](https://explorer.solana.com/tx/G5sDo5iUY42efySde1hgrk2ojM8nxfyzGmJNAr9V9v32o4KM7CC4LDD5gTMyA2QZfYwVpUN9YcchmAjdSGJBEkz?cluster=devnet) |

- 사업비 인출 M1~M4 · 정산 확정 · 신탁 지급은 모의 연동이라 체인 서명이 없습니다(신탁 원장 기록만 있습니다).
- 전체 서명 목록은 [`video/bustar-demo/recording/signatures.md`](video/bustar-demo/recording/signatures.md)에 있습니다.
- KYC 전 잠긴 계정을 Token-2022가 먼저 거부하는 장면(`ACCOUNT_FROZEN`, 17)은 이 회차에 없습니다. 같은 프로그램으로 개발 중 남긴 기록이 [`docs/chain-api.md`](docs/chain-api.md) §2에 있습니다.

---

## 규제 · 데이터 표시

- **모든 데이터는 가상입니다.** 행사 · 회사 · 접수번호 · 금액 · 판매 데이터는 데모용입니다. 신탁 · 증권사 · 계좌부 · 예매처 · 공시 시스템 연동은 모의이고 원화는 오가지 않습니다. 실제 기관에 제출하거나 연동하지 않습니다.
- **투자계약증권은 원금이 보장되지 않습니다.** 금융사 후순위는 손실을 먼저 흡수할 뿐 보증이 아닙니다. 부산광역시는 금전 보증이나 손실보전을 하지 않습니다(가정 시나리오). 신탁 보관과 마일스톤 인출도 손실 가능성을 줄이는 구조일 뿐 원금을 보장하지는 않습니다.
- 화면은 **위험을 수익보다 먼저, 같은 크기로** 보여 줍니다. 수익률 옆에는 "축제 1회차 정산 기준 · 연환산 아님", 수치 옆에는 "설명용 가정"을 붙입니다.
- 투자자 혜택(선예매 · 굿즈)은 **증권 밖**입니다. 공유 보상은 **예매에만** 걸리고 청약 전환에는 보상이 없습니다. 수익률을 말하는 홍보 문구는 투자 광고로 분류해 위험 고지를 붙입니다.
- 실제 행사명(부산국제록페스티벌 · 부산국제영화제)은 **예시 · 주최 측과 협의된 상품 아님**입니다. 부산 축제기금 환원도 부산광역시와 협의한 것이 아니라 가정입니다.
- 발행인(SPC) 삼락글로벌스테이지 · 증권사 A · 신탁사 A · 금융사 A · 기획사 A · 예매처 A는 모두 **가상 이름**이고 실존 기업과 관계없습니다. 실제 후원사나 아티스트 이름, 공식 로고 · 포스터 · 아티스트 사진은 쓰지 않았습니다.
- 법 · 제도 일정(2027년 개정 전자증권법 · 토큰증권 제도 시행 등)은 설명용 가정입니다. 실제 발행은 협의와 심사 결과에 따릅니다.

## 이미지 출처

| 파일(`frontend/apps/web/public/media/events/`) | 출처 · 라이선스 | 화면 표기 |
|---|---|---|
| `brf-27/hero` · `brf-27/card` | AI 생성 이미지(Codex CLI 이미지 생성 도구, 2026-12-07). 실존 인물 · 로고 · 글자가 없고, 실제 무대 위치가 아닌 분위기 예시입니다 | 예시 이미지 · AI 생성 |
| `biff-27/hero` · `biff-27/card` | AI 생성 이미지(같은 도구). 해운대를 닮은 가상 풍경입니다 | 예시 이미지 · AI 생성 |
| `brf-27/photo-2016-crowd-card` | [Busan International Rock Festival.jpg](https://commons.wikimedia.org/wiki/File:Busan_International_Rock_Festival.jpg) — 저작자 **부산광역시**, Wikimedia Commons, **[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.ko)**. 잘라 썼습니다(축제 · 협찬 로고와 크게 나온 연주자 화면을 잘라 냄). 이 파일도 CC BY-SA 4.0입니다 | 종목 페이지 "지난 축제": 사진: 부산광역시 · Wikimedia Commons · CC BY-SA 4.0 (잘라 씀) |
| `brf-27/day` | AI 생성 이미지(같은 도구) | 저장소에 있지만 지금 화면에서는 쓰지 않습니다 |

화면 표기는 API(`festival.media`)가 주는 글자 그대로입니다. 출처, 손본 부분, 생성 프롬프트는 [`docs/research/brf/credits.md`](docs/research/brf/credits.md)에 자세히 적었습니다.

## 팀

토큰증권 실무자 셋이 만들었습니다. 이름 대신 역할만 적습니다.

| | 역할 |
|---|---|
| 기획자 1 · PM | 상품 구조화 · 규제 · 증권신고서 |
| 기획자 2 · Service | 플랫폼 · 업무 프로세스 · UX(Maker/Checker 결재, 투자자 앱 · 콘솔 설계) |
| 개발자 1 · Build | 토큰증권 플랫폼 · Solana · AI Agent |

## 라이선스

저장소 라이선스는 정하지 않았습니다. 따로 적지 않은 코드와 문서는 저작권자가 모든 권리를 가집니다(All rights reserved). 이미지 `brf-27/photo-2016-crowd-card`는 위 CC BY-SA 4.0을 따르고, `backend/vendor/`의 외부 패키지는 각자의 라이선스를 따릅니다.
