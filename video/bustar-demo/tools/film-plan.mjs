// BUSTAR 시연 영상 v7 본편 계획 — 장면 · 녹화 구간 · 강조 상자 · 확대 · 내레이션 자리.
// 시각은 모두 녹화 파일 안의 초(events.json 의 t − videoStartT)이고, 내레이션 `at` 만 장면 안의 초다.
// 상자 · 확대 자리(r)는 녹화 화면의 CSS px(콘솔 1440×810, 휴대폰 390×844). 상자 자리는 녹화기의 box 기록이나
// 녹화 프레임에서 잰 값이다(rec/v7/<take>/<shot>/events.json, 프레임은 ffmpeg 로 뽑아 봄).
// 빌더: tools/film-build.mjs. 대본: SCRIPT-v7.md(장면 #0~#17).

// ---- 꼬리표(SCRIPT-v7.md 표기 규칙) ----
export const TAG = {
  REAL: "실제 화면 · 가상 데이터",
  DEVNET: "devnet 실제 실행",
  AI: "AI 초안 · STAR Agent · 캐시 응답",
  EVENT: "부산국제록페스티벌 2027 · 예시 · 주최 측과 협의된 상품 아님",
  BUSAN: "가정 시나리오 · 부산시와 협의된 것 아님",
  VKRW: "가상 원화 · 실제 원화 아님",
  EXPLORER: "Solana Explorer(devnet)",
  MOCK: (x) => `모의 연동(${x})`,
  TRIAL: "시험 스택에서 녹화(12-08)", // v1.3: 운영에 오르기 전 기능(승인본 내려받기)을 시험 스택(Vite 3082 → API 18401)에서 찍음
};
export const GUARD = {
  SENIOR: "하방 방어 · 관객 선순위",
  TRUST: "하방 방어 · 신탁 보관",
  DRAW: "하방 방어 · 마일스톤 인출",
};
const ROLE = {
  SPC: "발행인(SPC)",
  SPC_REQ: "발행인(SPC) · 요청",
  BROKER_REQ: "증권사 A · 요청",
  BROKER_OK: "증권사 A · 승인",
  BROKER: "증권사 A",
  TRUSTEE: "신탁사 A",
  TRUSTEE_OK: "신탁사 A · 승인",
  OP: "플랫폼 운영자(BUSTAR)",
  INV: "투자자 B",
};

// ---- 자리(CSS px) ----
const R = {
  PROCURE: { x: 250, y: 632, w: 1164, h: 116 }, // t1 4.5: 조달 구조 · 관객 선순위 16억 · 금융사 후순위 8.3억
  GATE1: { x: 280, y: 211, w: 366, h: 279 }, // t1 9.0: 기본 65.1 · 발행 적합
  GATE2: { x: 655, y: 211, w: 366, h: 279 }, // t1 21.5: 보수 91.1 · 발행하지 않음
  MISS1: { x: 966, y: 152, w: 424, h: 150 }, // t2 15.0: 누락 1건
  MISS0: { x: 966, y: 264, w: 424, h: 106 }, // t2 22.5: 필수 기재 누락이 없습니다
  MAKER: { x: 282, y: 222, w: 560, h: 80 }, // t3-issuer 10.5: Maker 발행인(SPC) → Checker 증권사 A · 보낸 사람은 승인 못 함
  APPROVED: { x: 282, y: 316, w: 620, h: 104 }, // t3-broker 4.5: 승인했습니다
  PH_BAR: { x: 12, y: 748, w: 366, h: 28 }, // t4: 고정 줄 "원금 비보장 · 42.8% 미만이면 원금 손실"
  PH_SUB: { x: 16, y: 406, w: 358, h: 106 }, // t4 7.0(스크롤 501): 금융사 후순위 출자 8.3억
  PH_LOSS: { x: 196, y: 364, w: 178, h: 108 }, // t4 12.0(스크롤 429): 관객 손실 시작 42.8% 미만
  PH_CUSTODY: { x: 20, y: 368, w: 350, h: 80 }, // t4 17.6: 청약금 650,000원 · 보관 신탁사 A (가상)
  PH_APPLIED: { x: 30, y: 356, w: 345, h: 90 }, // t4 25.5: 청약 65주 · 650,000원 · 신탁 보관
  BROW: { x: 284, y: 403, w: 713, h: 54 }, // t5-trustee 기록: B 65 → 50 · 환급
  // v1.3 안분 배정 설명(rec/v7/t5/snaps 1440×810 에서 잼): 위 카드 넷은 증권사 · 신탁사 화면이 같은 자리
  TOP_TOTAL: { x: 258, y: 79, w: 282, h: 108 }, // 청약 합계 208,000주
  TOP_OFFER: { x: 549, y: 79, w: 282, h: 108 }, // 모집 수량 160,000주
  TOP_RATIO: { x: 1131, y: 79, w: 282, h: 108 }, // 배정 비율 76.9%
  B65: { x: 576, y: 409, w: 54, h: 38 }, // 데모 투자자 B 청약(주) 65
  B50: { x: 764, y: 409, w: 46, h: 38 }, // 배정(주) 50
  BREF: { x: 812, y: 409, w: 76, h: 38 }, // 환급(원) 150,000
  FUNDIN: { x: 474, y: 384, w: 184, h: 66 }, // t5-trustee 12.5: 금융사 후순위 출자금 · 들어옴 832,000,000원
  BAL5: { x: 284, y: 577, w: 363, h: 93 }, // t5-trustee 기록: 지금 잔액 2,432,000,000
  LEDGER5: { x: 280, y: 380, w: 380, h: 294 },
  CHECK5: { x: 284, y: 406, w: 1104, h: 64 }, // t5-trustee 기록: 대사 일치 · 잔액 = 사업비
  SUPPLY160: { x: 280, y: 280, w: 180, h: 36 }, // t6 13.8: 발행 수량 160,000주
  MINT: { x: 752, y: 290, w: 636, h: 112 }, // t6 13.8: 이 종목의 mint
  ISSUE: { x: 276, y: 276, w: 1116, h: 130 },
  DROW_B: { x: 284, y: 400, w: 716, h: 56 }, // t6 29.5: 데모 투자자 B 50주 · 전송 완료
  PH_50: { x: 24, y: 313, w: 62, h: 46 }, // t6-phone 기록: 50주
  CARD7: { x: 752, y: 164, w: 636, h: 333 }, // t7: 실패 카드
  L6001: { x: 766, y: 276, w: 612, h: 116 }, // t7 9.5: Transfer Hook 오류 6001 · 두 층
  SIG7: { x: 766, y: 236, w: 300, h: 34 }, // t7 9.5: 실패 서명 3zWTE7
  BAL8: { x: 1046, y: 270, w: 360, h: 40 }, // t8 기록: 신탁 잔액
  APPR8: { x: 878, y: 386, w: 112, h: 37 }, // t8-trustee 기록: M1 승인됨 · 인출
  P85: { x: 1040, y: 316, w: 372, h: 106 }, // t9 14.2: 지금 판매율 85%
  BAL9: { x: 282, y: 575, w: 367, h: 97 }, // t9-trustee 기록: 지금 잔액 3,279,647,727
  PREUNIT: { x: 276, y: 641, w: 244, h: 38 }, // t10-trustee 기록: 1주당 11,848원(미리보기)
  UNIT: { x: 318, y: 463, w: 681, h: 58 }, // t10-trustee 기록: 1주당 지급액 11,848
  DROW: { x: 318, y: 391, w: 681, h: 55 }, // t11 기록: B 50주 · 592,400 · 서명
  OFFCHAIN: { x: 1054, y: 500, w: 344, h: 306 }, // t11 27.5: 금융사 · 기획사 · 부산시 환원 신탁 지급(모의)
  PH_DIST: { x: 24, y: 270, w: 342, h: 176 }, // t11-phone 42.5: 받은 분배 592,400 vKRW · 서명
  PH_PRIN: { x: 32, y: 298, w: 258, h: 80 }, // t11b 5.0: 분배금(확정) 592,400원 · 1주 11,848원 · 투자원금 500,000원(v1.0.1: 잘라 낸 창 x 24~295 안으로 좁힘)
  // v1.0.1: t11b 는 소각 뒤에 찍은 "내 투자"라 카드 제목 줄에 "소각 · 종료" 칩(CSS 87,229,80,20)과 "정산 · 소각이 끝난 종목" 글이 있다.
  // #15 소각보다 앞에 나오므로 그 줄들이 틀 밖으로 나가게 고정 확대한다: CSS 창 왼쪽 위 (24, 252)부터 ×1.44 → 보이는 자리 x 24~295 · y 252~838.
  CROP_T11B: { x: 24, y: 252, z: 1.44 },
  CROP_DL: { x: 720, y: 40, z: 2.0 },
  CROP_UNIT: { x: 260, y: 140, z: 1.5 }, // t10-trustee 22~24: 워터폴 3~8행 · 관객 선순위 합계 · 1주당 지급액 11,848(318~999 × 463~521) // t13: 오른쪽 위 "승인 완료 · 승인본 내려받기 · v3" 카드(944~1412 × 82~310)가 크게 보이게
  DL_LINE: { x: 950, y: 268, w: 276, h: 30 }, // t13 2.5: "증권신고서_BRF-27_v3.docx 을 내려받았습니다."
  SUP0: { x: 1056, y: 222, w: 340, h: 124 }, // t11 59.0: SUPPLY · 공급량 0주
  EXROW: { x: 236, y: 682, w: 984, h: 58 }, // t12 8.0: 맨 위 줄 G5sDo5 · Burn Checked
  EXHOOK: { x: 741, y: 353, w: 663, h: 43 }, // t12b 기록: BUSTAR_HOOK_REJECT 로그
};

// 구간 = { shot, from, to, role, role2?, phone?, tags, boxes:[{r, at, until}], zooms:[{r, at, until, z}] }
// 인서트 = { mg, dur }
// 장면 = { id, name, step, layout(C|P|S), guard?, items[], narr:[{sid, at}] }
export const SCENES = [
  { id: "s00", name: "#0 시작 · BRF-27", step: 1, layout: "C",
    items: [
      { mg: "mg0", dur: 1.5 },
      { shot: "t1-console", from: 0.8, to: 6.6, role: ROLE.SPC, tags: [TAG.REAL, TAG.EVENT],
        boxes: [{ r: R.PROCURE, at: 3.75, until: 5.6 }], zooms: [{ r: R.PROCURE, at: 3.6, until: 5.65, z: 1.2 }] },
    ],
    narr: [{ sid: "s0", at: 1.8 }] },
  { id: "s01", name: "#1 STAR Score · 발행 게이트", step: 1, layout: "C",
    items: [
      // v1.3: 보수 시나리오(91.1% · 발행하지 않음) 구간과 문장을 뺐다(사용자 12-08). 기본 시나리오 카드 뒤에 채점이 끝난 같은 자리 1초를 붙인다
      { shot: "t1-console", from: 6.6, to: 10.1, role: ROLE.SPC, tags: [TAG.REAL],
        boxes: [{ r: R.GATE1, at: 7.75, until: 9.5 }], zooms: [{ r: R.GATE1, at: 7.6, until: 9.55, z: 1.35 }] },
      { shot: "t1-console", from: 18.35, to: 18.95, role: ROLE.SPC, tags: [TAG.REAL] },
    ],
    narr: [{ sid: "s1a", at: 0.0 }] },
  { id: "s02", name: "#2 신고서 초안 · 누락 점검", step: 1, layout: "C",
    items: [
      { shot: "t2-console", from: 3.5, to: 5.4, role: ROLE.SPC, tags: [TAG.REAL] },
      { shot: "t2-console", from: 9.9, to: 11.4, role: ROLE.SPC, tags: [TAG.REAL, TAG.AI] },
      { shot: "t2-console", from: 14.2, to: 16.9, role: ROLE.SPC, tags: [TAG.REAL, TAG.AI],
        boxes: [{ r: R.MISS1, at: 14.45, until: 16.35 }], zooms: [{ r: R.MISS1, at: 14.3, until: 16.4, z: 1.5 }] },
      { shot: "t2-console", from: 18.1, to: 19.75, role: ROLE.SPC, tags: [TAG.REAL, TAG.AI] },
      { shot: "t2-console", from: 21.95, to: 23.2, role: ROLE.SPC, tags: [TAG.REAL, TAG.AI],
        boxes: [{ r: R.MISS0, at: 22.05, until: 23.0 }] },
    ],
    narr: [{ sid: "s2", at: 0.4 }] },
  { id: "s03", name: "#3 광고 심사 · 승인 · 청약 열기", step: 1, layout: "C",
    items: [
      { shot: "t3-issuer", from: 4.6, to: 6.2, role: ROLE.SPC_REQ, tags: [TAG.REAL] },
      { shot: "t3-issuer", from: 7.6, to: 10.7, role: ROLE.SPC_REQ, tags: [TAG.REAL],
        boxes: [{ r: R.MAKER, at: 9.25, until: 10.55 }] },
      { shot: "t3-broker", from: 1.5, to: 4.5, role: ROLE.BROKER_OK, tags: [TAG.REAL],
        boxes: [{ r: R.APPROVED, at: 3.65, until: 4.4 }] },
      // v1.2: 청약 열기는 커서가 단추에 닿은 뒤(8.7)부터 열린 상태 1초까지만 — 아래 PDF 인서트 자리를 낸다
      { shot: "t3-broker", from: 8.7, to: 10.05, role: ROLE.BROKER_OK, tags: [TAG.REAL] },
      // v1.3 승인본 내려받기(t13, 시험 스택 12-08): Word 단추로 가서 누르고 → "…docx 을 내려받았습니다." 한 줄까지. PDF 는 이어지는 mgpdf 가 보인다
      { shot: "t13-console", from: 1.45, to: 3.45, role: ROLE.BROKER, tags: [TAG.REAL, TAG.TRIAL], crop: R.CROP_DL,
        boxes: [{ r: R.DL_LINE, at: 2.55, until: 3.35 }] },
      // v1.2 증권신고서 PDF(v7/src/mg-pdf.html, 10박). v1.3 은 내려받기 문장이 이 위로 이어진다
      { mg: "mgpdf", dur: 5.0 },
    ],
    narr: [{ sid: "s3a", at: 0.2 }, { sid: "s3b", at: 4.35 }, { sid: "s3c", at: 8.85 }] },
  { mgOnly: true, id: "c2", mg: "mgc2", dur: 1.0 },
  { id: "s04", name: "#4 투자자 앱 · 위험 먼저", step: 2, layout: "P", guard: GUARD.SENIOR,
    items: [
      // v1.4(사용자 12-08): 손실 설명(s4b · 금융사 후순위 · 손실 시작 구간)을 빼고 "원금은 보장되지 않습니다." 만 남긴다
      { shot: "t4-phone", from: 2.0, to: 7.0, role: ROLE.INV, tags: [TAG.REAL],
        boxes: [{ r: R.PH_BAR, at: 3.9, until: 5.5 }] },
    ],
    narr: [{ sid: "s4a", at: 1.7 }] },
  { id: "s05", name: "#5 청약하기 · 청약금 신탁", step: 2, layout: "P", guard: GUARD.TRUST,
    items: [
      { shot: "t4-phone", from: 14.7, to: 19.8, role: ROLE.INV, tags: [TAG.REAL, TAG.MOCK("신탁 계좌")],
        boxes: [{ r: R.PH_CUSTODY, at: 17.4, until: 19.7 }] },
      { shot: "t4-phone", from: 23.9, to: 25.9, role: ROLE.INV, tags: [TAG.REAL, TAG.MOCK("신탁 계좌")],
        boxes: [{ r: R.PH_APPLIED, at: 24.6, until: 25.8 }] },
    ],
    narr: [{ sid: "s5", at: 1.5 }] },
  { id: "s06", name: "#6 배정 · 신탁 계좌", step: 2, layout: "C", guard: GUARD.TRUST,
    // v1.3(사용자 12-08 "65주가 왜 갑자기 50주가 돼?"): 초과 청약 → 같은 비율 안분 → B 65 → 50 · 환급 15만 원을 녹화 런 API 값으로 말한다
    // (rec/v7/t5/api 02-POST allocation_approve: 청약 합계 208,000 · 모집 160,000 · 비율 76.9% · B 65 → 50 · 환급 150,000).
    // 신탁사 구간은 승인 → 배정 확정 → 신탁 계좌로 넘어가는 0~14.1초를 끊지 않고 쓴다
    items: [
      { shot: "t5-broker", from: 0.2, to: 4.9, role: ROLE.BROKER_REQ, tags: [TAG.REAL, TAG.MOCK("신탁 계좌")],
        boxes: [{ r: R.TOP_OFFER, at: 0.75, until: 1.9 }, { r: R.TOP_TOTAL, at: 1.95, until: 4.1 }] },
      { shot: "t5-trustee", from: 0.3, to: 14.1, role: ROLE.TRUSTEE_OK, tags: [TAG.REAL, TAG.MOCK("신탁 계좌")],
        boxes: [{ r: R.TOP_RATIO, at: 0.35, until: 2.05 },
          { r: R.B65, at: 3.9, until: 5.3 }, { r: R.B50, at: 6.2, until: 7.3 }, { r: R.BREF, at: 7.35, until: 8.45 },
          { r: R.FUNDIN, at: 11.45, until: 12.4 }, { r: R.BAL5, at: 12.5, until: 13.55 }],
        zooms: [{ r: R.BROW, at: 3.75, until: 8.5, z: 1.4 }, { r: R.LEDGER5, at: 11.4, until: 13.6, z: 1.6 }] },
      { shot: "t5-trustee", from: 18.3, to: 20.15, role: ROLE.TRUSTEE_OK, tags: [TAG.REAL, TAG.MOCK("신탁 계좌")],
        boxes: [{ r: R.CHECK5, at: 18.45, until: 20.05 }] },
    ],
    narr: [{ sid: "s6r", at: 0.3 }, { sid: "s6c", at: 8.6 }, { sid: "s6b", at: 15.15 }] },
  { id: "s07", name: "#7 devnet 발행 · 배정분 전송", step: 2, layout: "S",
    items: [
      { shot: "t6-console", phone: "t6-phone", from: 2.7, to: 4.4, role: ROLE.OP, role2: ROLE.INV, tags: [TAG.DEVNET] },
      { shot: "t6-console", phone: "t6-phone", from: 12.3, to: 15.3, role: ROLE.OP, role2: ROLE.INV, tags: [TAG.DEVNET],
        boxes: [{ r: R.SUPPLY160, at: 12.55, until: 13.5 }, { r: R.MINT, at: 13.6, until: 14.75 }],
        zooms: [{ r: R.ISSUE, at: 12.35, until: 14.8, z: 1.25 }] },
      { shot: "t6-console", phone: "t6-phone", from: 19.0, to: 21.0, role: ROLE.OP, role2: ROLE.INV, tags: [TAG.DEVNET] },
      { shot: "t6-console", phone: "t6-phone", from: 27.9, to: 30.4, role: ROLE.OP, role2: ROLE.INV, tags: [TAG.DEVNET],
        boxes: [{ r: R.DROW_B, at: 28.15, until: 29.7 }], zooms: [{ r: R.DROW_B, at: 28.0, until: 29.75, z: 1.4 }] },
    ],
    narr: [{ sid: "s7", at: 0.3 }] },
  { id: "s08", name: "#8 지갑에 50주", step: 2, layout: "P",
    items: [
      { mg: "mg2", dur: 3.0 },
      { shot: "t6-phone", from: 30.1, to: 32.9, role: ROLE.INV, tags: [TAG.DEVNET],
        boxes: [{ r: R.PH_50, at: 30.6, until: 32.45 }] },
    ],
    narr: [{ sid: "s8", at: 3.2 }] },
  { id: "s09", name: "#9 Transfer Hook 거부", step: 2, layout: "C",
    items: [
      { shot: "t7-console", from: 2.5, to: 4.9, role: ROLE.OP, tags: [TAG.DEVNET] },
      { mg: "mg3", dur: 3.0 },
      // v1.3: 실패 카드가 녹화 6.95초에 그려지므로 MG 교차(0.45초 앞당김) 동안 카드가 이미 보이게 7.35초부터 쓴다(길이는 그대로)
      { shot: "t7-console", from: 7.35, to: 11.0, role: ROLE.OP, tags: [TAG.DEVNET],
        boxes: [{ r: R.L6001, at: 7.4, until: 8.75 }, { r: R.SIG7, at: 8.85, until: 10.4 }],
        zooms: [{ r: R.CARD7, at: 7.38, until: 10.45, z: 1.45 }] },
    ],
    narr: [{ sid: "s9a", at: 1.2 }, { sid: "s9b", at: 5.55 }] },
  { id: "s10", name: "#10 사업비 인출 M1~M4", step: 2, layout: "C", guard: GUARD.DRAW,
    items: [
      { shot: "t8-issuer", from: 0.3, to: 1.9, role: ROLE.SPC_REQ, tags: [TAG.MOCK("신탁 · 사업비 인출")],
        boxes: [{ r: R.BAL8, at: 0.45, until: 1.35 }], zooms: [{ r: R.BAL8, at: 0.35, until: 1.4, z: 1.6 }] },
      { shot: "t8-issuer", from: 6.0, to: 9.0, role: ROLE.SPC_REQ, tags: [TAG.MOCK("신탁 · 사업비 인출")] },
      { shot: "t8-trustee", from: 19.1, to: 22.3, role: ROLE.TRUSTEE_OK, tags: [TAG.MOCK("신탁 · 사업비 인출")],
        boxes: [{ r: R.APPR8, at: 21.0, until: 22.2 }] },
      // v1.4(사용자 12-08 "환매로 넘어갈 때 부자연스러움"): mgT 뒤 1.5초 실제 화면(확대가 들어갔다 나오자마자 장 전환)을 빼고,
      // mgT 끝 그림이 콘솔 틀로 바뀌어 C3 가 같은 틀에서 이어 받는다(mgpdf → C2 와 같은 방식)
      { mg: "mgt", dur: 3.5 },
    ],
    narr: [{ sid: "s10", at: 0.2 }] },
  { mgOnly: true, id: "c3", mg: "mgc3", dur: 1.0 },
  { id: "s11", name: "#11 판매 · 매출금 신탁", step: 3, layout: "C",
    items: [
      { shot: "t9-console", from: 2.4, to: 3.6, role: ROLE.OP, tags: [TAG.MOCK("가상 판매 배치 · 신탁 집계")] },
      { shot: "t9-console", from: 5.4, to: 6.6, role: ROLE.OP, tags: [TAG.MOCK("가상 판매 배치 · 신탁 집계")] },
      { shot: "t9-console", from: 8.4, to: 9.6, role: ROLE.OP, tags: [TAG.MOCK("가상 판매 배치 · 신탁 집계")] },
      { shot: "t9-console", from: 11.4, to: 14.4, role: ROLE.OP, tags: [TAG.MOCK("가상 판매 배치 · 신탁 집계")],
        boxes: [{ r: R.P85, at: 12.2, until: 13.8 }], zooms: [{ r: R.P85, at: 12.0, until: 13.85, z: 1.4 }] },
      { shot: "t9-trustee", from: 0.7, to: 3.3, role: ROLE.TRUSTEE, tags: [TAG.MOCK("가상 판매 배치 · 신탁 집계")],
        boxes: [{ r: R.BAL9, at: 1.0, until: 2.75 }], zooms: [{ r: R.BAL9, at: 0.8, until: 2.8, z: 1.5 }] },
    ],
    narr: [{ sid: "s11", at: 1.0 }] },
  { id: "s12", name: "#12 정산 요청 · 확정 · 1주당 상환액", step: 3, layout: "C",
    items: [
      { shot: "t10-issuer", from: 1.9, to: 4.2, role: ROLE.SPC_REQ, tags: [TAG.REAL] },
      { shot: "t10-trustee", from: 4.4, to: 7.3, role: ROLE.TRUSTEE_OK, tags: [TAG.REAL, TAG.BUSAN],
        boxes: [{ r: R.PREUNIT, at: 5.5, until: 6.75 }], zooms: [{ r: R.PREUNIT, at: 5.4, until: 6.8, z: 1.5 }] },
      { shot: "t10-trustee", from: 8.8, to: 11.8, role: ROLE.TRUSTEE_OK, tags: [TAG.REAL] },
      // v1.4(사용자 12-08): b8 "1주당 11,848원" 이 자리 잡은 뒤 1.5초(3박) 멈춤 — 4.0초 → 5.5초
      { mg: "mg4", dur: 5.5 },
      // v1.4: 뒤 실제 화면 2.0초는 고정 확대(crop)로 — 확대가 들어갔다 나오는 움직임 없이 상자만
      { shot: "t10-trustee", from: 22.1, to: 24.1, role: ROLE.TRUSTEE_OK, tags: [TAG.REAL], crop: R.CROP_UNIT,
        boxes: [{ r: R.UNIT, at: 22.3, until: 23.95 }] },
    ],
    // v1.4: s12b 를 0.5 앞당겨 "1주당" 이 숫자가 굴러 자리 잡을 때(본편 126.0~126.5), "11,848원" 이 멈춤(126.5~128.0) 안에, "정해집니다" 가 실제 화면 상자 위에
    narr: [{ sid: "s12a", at: 1.4 }, { sid: "s12b", at: 9.1 }] },
  { mgOnly: true, id: "c4", mg: "mgc4", dur: 1.0 },
  { id: "s13", name: "#13 분배 · 신탁 지급", step: 4, layout: "S",
    items: [
      { shot: "t11-console", phone: "t11-phone", from: 7.0, to: 9.1, role: ROLE.OP, role2: ROLE.INV, tags: [TAG.DEVNET, TAG.VKRW] },
      { mg: "mg5", dur: 3.0 },
      { shot: "t11-console", phone: "t11-phone", from: 20.6, to: 24.2, role: ROLE.OP, role2: ROLE.INV, tags: [TAG.DEVNET, TAG.VKRW],
        boxes: [{ r: R.DROW, at: 21.05, until: 23.7 }], zooms: [{ r: R.DROW, at: 20.9, until: 23.75, z: 1.4 }] },
      { shot: "t11-console", phone: "t11-phone", from: 26.2, to: 29.9, role: ROLE.OP, role2: ROLE.INV, tags: [TAG.MOCK("신탁 지급"), TAG.BUSAN],
        boxes: [{ r: R.OFFCHAIN, at: 26.5, until: 29.2 }], zooms: [{ r: R.OFFCHAIN, at: 26.35, until: 29.3, z: 1.3 }] },
    ],
    narr: [{ sid: "s13a", at: 2.2 }, { sid: "s13b", at: 8.1 }] },
  { id: "s14", name: "#14 지갑에 분배금", step: 4, layout: "P",
    items: [
      { shot: "t11-phone", from: 41.0, to: 44.4, role: ROLE.INV, tags: [TAG.DEVNET, TAG.VKRW],
        boxes: [{ r: R.PH_DIST, at: 41.3, until: 44.3 }] },
      { shot: "t11b-phone", from: 2.8, to: 6.5, role: ROLE.INV, tags: [TAG.REAL, TAG.BUSAN], crop: R.CROP_T11B,
        boxes: [{ r: R.PH_PRIN, at: 3.1, until: 6.4 }] },
    ],
    narr: [{ sid: "s14a", at: 0.2 }, { sid: "s14b", at: 4.15 }] },
  { mgOnly: true, id: "c5", mg: "mgc5", dur: 1.0 },
  { id: "s15", name: "#15 소각 · 공급량 0", step: 5, layout: "S",
    items: [
      { shot: "t11-console", phone: "t11-phone", from: 51.0, to: 53.6, role: ROLE.OP, role2: ROLE.INV, tags: [TAG.DEVNET] },
      { mg: "mg6", dur: 2.5 },
      { shot: "t11-console", phone: "t11-phone", from: 57.3, to: 60.4, role: ROLE.OP, role2: ROLE.INV, tags: [TAG.DEVNET],
        boxes: [{ r: R.SUP0, at: 57.5, until: 59.55 }], zooms: [{ r: R.SUP0, at: 57.35, until: 59.6, z: 1.6 }] },
    ],
    narr: [{ sid: "s15", at: 0.2 }] },
  { id: "s16", name: "#16 Solana Explorer", step: 5, layout: "C",
    items: [
      { shot: "t12-explorer", from: 6.45, to: 9.4, role: null, tags: [TAG.DEVNET, TAG.EXPLORER],
        boxes: [{ r: R.EXROW, at: 6.6, until: 8.85 }], zooms: [{ r: R.EXROW, at: 6.45, until: 8.9, z: 1.3 }] },
      { shot: "t12b-explorer-tx", from: 1.05, to: 2.35, role: null, tags: [TAG.DEVNET, TAG.EXPLORER] },
      { shot: "t12b-explorer-tx", from: 11.4, to: 14.4, role: null, tags: [TAG.DEVNET, TAG.EXPLORER],
        boxes: [{ r: R.EXHOOK, at: 11.55, until: 13.85 }], zooms: [{ r: R.EXHOOK, at: 11.45, until: 13.9, z: 1.5 }] },
    ],
    narr: [{ sid: "s16", at: 0.3 }] },
  { id: "s17", name: "#17 끝 카드", step: null, layout: null, end: true,
    // v1.3: 여러 줄 고지와 6초 정지를 빼고 로고 + 캐치프레이즈(사용자 12-08 문구) + 주소 + 작은 한 줄
    // v1.4(사용자 12-08): "부스타! 부산의 축제를 토큰화해 무한한 성장을 향해 부스터!" + 부스터 효과음. 끝 카드 167.0(3째 박) → 말 0.4
    // (파일 소리 자리로 잰 낱말 시작, 카드 기준: 부스타! 0.40 · 부산의 1.36 · 무한한 2.99 · 부스터! 4.39~4.94) · 효과음 4.45 시작
    // (회전음은 말 아래에서 −8 dB), 터짐 5.0 = 말이 끝난 바로 뒤 = 본편 172.0 마디 첫 박 = 음악 178(드럼이 멈추는 자리) · 7.5초
    items: [{ mg: "mge", dur: 7.5 }],
    sfx: [{ file: "boost-v14.wav", at: 4.45, burst: 0.55 }],
    narr: [{ sid: "s17", at: 0.4 }] },
];

// ---- 내레이션 문장(ElevenLabs words[] 시각, 장 파일 안의 초) · 자막 ----
// cut = 자막을 둘로 나누는 문장 안의 초(뒤 조각의 첫 낱말 시작)
// v1.3 문장 하나짜리 테이크: 내려받기(dl) · 안분 배정 두 문장(alloc1 · alloc2) · 끝 캐치프레이즈(catch). 모두 JaeGyu · eleven_v4 · 한 번씩 생성
export const TAKES = { ch1: "ch1-a", ch2: "ch2-a", ch3: "ch3-b", s13b: "s13b-a", dl: "dl-a", alloc1: "alloc1-a", alloc2: "alloc2-a", catch: "catch2-a" };
export const SENTENCES = {
  s0: { ch: "ch1", t0: 0, t1: 4.88, cap: ["BRF-27, 부산국제록페스티벌 관객 선순위 증권입니다."] },
  s1a: { ch: "ch1", t0: 5.04, t1: 9.36, cap: ["STAR Score 손익분기 65.1%로 발행 적합입니다."] },
  s2: { ch: "ch1", t0: 13.6, t1: 20.08, cut: [3.68], cap: ["구조를 확정하면 STAR Agent가 신고서 초안을 쓰고,", "규칙 점검이 빠진 기재 사항을 잡아냅니다."] },
  s3a: { ch: "ch1", t0: 20.16, t1: 24.16, cap: ["신고서는 발행인(SPC)이 올리고 증권사가 승인합니다."] },
  s3b: { ch: "ch1", t0: 24.32, t1: 28.0, cap: ["올린 사람은 승인할 수 없고, 승인이 나면 청약을 엽니다."] },
  s3c: { ch: "dl", t0: 0, t1: 6.4, cut: [4.4], cap: ["최종 승인된 신고서는 고칠 수 있는 Word 파일과 PDF,", "두 가지로 내려받을 수 있습니다."] },
  s4a: { ch: "ch2", t0: 0, t1: 2.0, cap: ["원금은 보장되지 않습니다."] },
  s4b: { ch: "ch2", t0: 2.16, t1: 10.24, cut: [3.68], cap: ["손실은 금융사 후순위 8.3억이 먼저 떠안고,", "판매율 42.8% 아래부터 관객 원금이 줄어듭니다."] },
  s5: { ch: "ch2", t0: 10.4, t1: 15.12, cap: ["65주를 청약하면 청약금 65만 원은 신탁사에 보관됩니다."] },
  s6r: { ch: "alloc1", t0: 0, t1: 8.0, cut: [3.92], cap: ["모집 16만 주에 청약이 20만 8천 주 들어와,", "모두 같은 비율, 76.9%로 나눠 배정합니다."] },
  s6c: { ch: "alloc2", t0: 0, t1: 6.16, cut: [3.6], cap: ["65주를 청약한 투자자 B는 50주를 받고,", "남은 15만 원은 신탁사가 돌려줍니다."] },
  s6b: { ch: "ch2", t0: 20.08, t1: 25.28, cap: ["금융사 출자금까지 더해 신탁 계좌에 사업비 24.3억이 모입니다."] },
  s7: { ch: "ch2", t0: 25.36, t1: 33.12, cut: [4.96], cap: ["배정이 끝나면 devnet에 Token-2022로 16만 주를 발행하고,", "허가 목록에 올린 지갑으로 배정분을 보냅니다."] },
  s8: { ch: "ch2", t0: 33.2, t1: 35.6, cap: ["투자자 지갑에 50주가 들어옵니다."] },
  s9a: { ch: "ch2", t0: 35.68, t1: 39.36, cap: ["허가 목록 밖 지갑으로 보내면 Transfer Hook이 거부합니다."] },
  s9b: { ch: "ch2", t0: 39.44, t1: 42.4, cap: ["오류 코드 6001과 서명이 남습니다."] },
  s10: { ch: "ch2", t0: 42.56, t1: 48.64, cut: [4.32], cap: ["사업비 24.3억은 마일스톤마다 SPC가 요청하고", "신탁사가 승인해야 나갑니다."] },
  s11: { ch: "ch3", t0: 0, t1: 6.96, cut: [4.64], cap: ["업그레이드권 판매율이 두 기준선을 넘어 85%까지 오르고,", "매출금은 신탁 계좌에 모입니다."] },
  s12a: { ch: "ch3", t0: 7.04, t1: 11.76, cap: ["축제가 끝나면 SPC가 정산을 요청하고 신탁사가 확정합니다."] },
  s12b: { ch: "ch3", t0: 11.92, t1: 17.76, cut: [2.64], cap: ["관객 원금부터 워터폴 순서로 나눠,", "1주당 11,848원이 정해집니다."] },
  s13a: { ch: "ch3", t0: 17.92, t1: 21.2, cap: ["관객 몫은 devnet에서 가상 원화로 보냅니다."] },
  s13b: { ch: "s13b", t0: 0, t1: 4.32, cap: ["금융사 · 기획사 · 부산시 몫은 신탁사가 지급했습니다."] },
  s14a: { ch: "ch3", t0: 26.0, t1: 29.84, cap: ["지갑에 가상 원화 592,400원이 들어옵니다."] },
  s14b: { ch: "ch3", t0: 30.0, t1: 32.0, cap: ["원금은 50만 원이었습니다."] },
  s15: { ch: "ch3", t0: 32.08, t1: 37.92, cut: [4.08], cap: ["발행인 잔량은 분배 전에, 투자자 보유분은 마지막에 소각해", "공급량이 0이 됩니다."] },
  s16: { ch: "ch3", t0: 38.04, t1: 43.92, cut: [3.24], cap: ["탐색기에도 방금 소각한 서명이 맨 위에 있고,", "거부된 전송은 실패로 남아 있습니다."] },
  s17: { ch: "catch", t0: 0, t1: 4.96, cap: [] }, // v1.3 끝 카드 캐치프레이즈: 화면에 같은 문장이 크게 있어 자막 띠 없음
};

// ---- v1.1 박 맞춤: 구간 끝(to)을 늘이거나 줄이는 초 ----
// 배경음이 120 BPM(1박 0.5초 · 1마디 2.0초)이라 모션그래픽 인서트 시작을 박 격자에 놓는다(장 전환은 가능하면 마디 첫 박).
// 장면마다 머무는 시간은 합쳐 ±0.25초 안에서만 바꾼다. 줄이는 쪽은 강조 상자 · 확대가 끝난 뒤의 여유 안에서만.
// 키 "장면:항목 번호". v1.1 결과 MG 시작: mg0 0 · C2 36 · mg2 77 · mg3 85.5 · mgT 100.5 · C3 106 · mg4 124.5 · C4 131 · mg5 134 · C5 152 · mg6 155.5 · 끝 카드 170
// v1.2(증권신고서 PDF 인서트 5.0초를 #3 끝에): #3 청약 열기 구간을 1.0초 줄여 PDF 가 35.0(박)에서 시작하고 C2 는 40.0(마디 첫 박) —
// C2 부터 mg6 까지 모두 +4.0초(두 마디)라 박 · 마디 자리가 그대로다. 대신 mg6 뒤에서 2.0초를 줄인다: #15 공급량 0 구간 끝 −0.5(상자 · 확대를
// 0.3초 일찍 거둠), #16 탐색기 첫 구간 앞 −0.25 · 실패 상태 구간 −1.0(커서가 Error 에 닿은 뒤 0.7초) · 훅 거부 로그 구간 끝 −0.25.
// v1.2 결과 MG 시작: mg0 0 · mgpdf 35 · C2 40 · mg2 81 · mg3 89.5 · mgT 104.5 · C3 110 · mg4 128.5 · C4 135 · mg5 138 · C5 156 · mg6 159.5 · 끝 카드 172
// v1.3(사용자 12-08 피드백): #1 보수 시나리오 −4.9 · #3 내려받기 +2.0 · #6 안분 배정 두 문장 +9.35 · 끝 카드 7.5 → 5.5. 대신 말 없는 꼬리를 줄였다:
// #0 조달 구조 상자 0.35초 일찍(−0.6) · #2 −0.45 · #4 앞 −0.1 · #5 −0.9 · #7 −0.35 · #8 −0.5 · #9 −0.5 · #10 MG-T 앞 −0.5 · 뒤 −0.5.
// v1.3 결과 MG 시작: mg0 0 · mgpdf 31 · C2 36 · mg2 85 · mg3 93 · mgT 107 · C3 112 · mg4 130.5 · C4 137 · mg5 140 · C5 158 · mg6 161.5 · 끝 카드 174(합계 179.5)
// ---- v1.3 모션그래픽 → 실제 화면 넘김: MG 끝 X초 동안 MG 를 투명하게 하고, 뒤 녹화 구간을 X초 앞당겨 아래에서 미리 튼다(교차) ----
// 사용자 12-08: MG 상자가 검정 위에 혼자 0.3~0.5초 남았다가 녹화로 끊겼다(v1.2 1:32 · 1:47 · 2:21). 길이 · 박 자리는 그대로다.
// 녹화가 아직 스크롤 중인 자리(t8 · t10 · t11 57초)는 짧게.
export const MG_XFADE = { mg2: 0.3, mg3: 0.45, mg4: 0.3, mg5: 0.5, mg6: 0.4 }; // v1.4: mgt 는 콘솔 틀로 끝나 C3 로 이어져 교차 없음

export const ADJ = {
  "s00:1": -0.45,
  "s07:3": -0.15, "s08:1": -0.35, "s09:0": 0.15, "s09:2": -0.05,
  "s10:1": -0.5, "s10:2": 0.1, "s12:2": 0.1,
  "s13:0": -0.1, "s13:2": 0.1, "s13:3": 0.25, "s14:1": 0.25,
  "s15:0": -0.1, "s15:2": -0.35,
};

// ---- v1.1 배경음: ElevenLabs Music v2.5 한 번 생성(1테이크, 2,685 크레딧) → v7/assets/audio/bgm-v1.1-raw.mp3 (197초) ----
// tools/music-beat.mjs 로 잰 값: 119.98 BPM(주기 0.50008초), 120 BPM 격자(0.5k초)보다 +2~+18ms 늦게(평균 +10ms) 박이 온다. 마디 첫 박은 짝수 초.
// 음악 구조: 0~2초 상승음 → 2.00초 첫 마디 첫 박 → 8마디(16초) 구절이 2 + 16k 초에서 바뀜. 50~66초는 킥이 빠지는 쉬어 가기(64~66 한 마디 쉼),
// 178.0초에 드럼이 멈추고 마지막 화음 · 패드가 195초까지 잦아든다.
// 본편 0초 = 음악 0초(제목 아래 상승음, 본편 2.0초에 첫 박). v1.1 은 영상이 177.5초라 음악 154~162초 4마디를 뺐다(끝 카드 170 = 음악 178).
// v1.2 는 179.5초라 음악 156~162초 3마디를 빼서(구절 146 을 5마디로 줄이고 162 구절 첫 박으로 넘어감) 드럼이 멈추는 음악 178초가
// 끝 카드 시작(본편 172초)에 오게 한다. 이음매는 마디 첫 박 직전 40ms 교차(본편 155.96~156.00) — 장 전환 C5 가 시작하는 자리라 새 구절과 새 장이 함께 시작한다.
export const MUSIC = {
  raw: "bgm-v1.1-raw.mp3",
  bpm: 120,
  offset: 0, // 본편 t = 음악 t − offset (자르기 전)
  cut: { at: 150.98, len: 6, xfade: 0.04 }, // 음악 시각(교차 가운데) · 뺄 길이 · 교차 길이 — v1.4: 음악 151~157 세 마디를 뺀다(C5 151 → 음악 157 · 끝 카드 167 → 173 · "부스터!" 터짐 172 → 178 드럼이 멈추는 자리)
  base: -7, // dB: 원곡(약 −13 LUFS) → 말이 없는 곳 약 −20 LUFS
  duck: -10, // dB: 말소리 아래
  lift: { chapter: 2, insert: 1 }, // dB: 장 전환 · 제목 · 끝 카드 / 그 밖의 모션그래픽 인서트
  attack: 0.3, release: 0.7, hold: 1.0, // 초: 말 앞에서 내려가는 시간, 말 뒤에서 올라오는 시간, 이보다 짧은 쉼은 내린 채로 둔다
  fadeOut: 2.0, // 초: 끝에서 코사인으로 0 까지(v1.4: 끝 카드 7.5초 — 터짐 뒤 마지막 화음이 효과음 꼬리와 함께 사라지게)
  dip: { dB: -6, attack: 0.05, hold: 0.6, release: 0.8 }, // v1.4: 효과음이 터지는 순간 음악을 내림(sfx.burst 자리)
};
