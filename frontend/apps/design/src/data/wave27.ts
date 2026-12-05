/**
 * 갤러리 예시 값 — docs/concept.md §3.1 · §3.2 · §5.1 의 가상 데이터를 그대로 옮겼다.
 * 화면 예시일 뿐 계산하지 않는다(점수 · 손익은 백엔드가 정한다).
 */
import type { ChecklistStatus, ScoreGrade } from "@bustar/ui";

export const wave27 = {
  code: "WAVE-27",
  title: "광안리 썸머 웨이브 페스티벌 2027",
  summary: "해변 음악 페스티벌 · 2일",
  place: "광안리",
  raise: 400_000_000,
  unitPrice: 10_000,
  shares: 40_000,
  settle: "2027.09",
  daysLeft: 12,
  ticketRate: 81.4,
  breakEven: 65.3,
  lossStart: 37.5,
  subordinated: 200_000_000,
  sponsor: { confirmed: 200_000_000, target: 200_000_000 },
  disclosure: { date: "07.14", title: "헤드라이너 확정" },
  perks: "선예매 · 굿즈",
  holding: { shares: 40, value: 400_000 },
  promo: { views: 182_000, subscribers: 3_420, perPerson: 117_000, sharedBookings: 2_860 },
} as const;

export const score = {
  base: 72,
  boosted: 78,
  grade: "조건부추진" as ScoreGrade,
  groups: [
    {
      title: "자산안정성",
      max: 35,
      base: 20,
      items: [
        { label: "자산위험", max: 10, base: 6, boost: 0 },
        { label: "현금흐름 안정성", max: 15, base: 6, boost: 4 },
        { label: "거래상대방 신용", max: 10, base: 8, boost: 0 },
      ],
    },
    {
      title: "구조화",
      max: 35,
      base: 28,
      items: [
        { label: "신용보강", max: 20, base: 15, boost: 2 },
        { label: "구조 적합성", max: 10, base: 9, boost: 0 },
        { label: "만기 · 상환", max: 5, base: 4, boost: 0 },
      ],
    },
    {
      title: "실행가능성",
      max: 30,
      base: 24,
      items: [
        { label: "발행 실행가능성", max: 10, base: 8, boost: 0 },
        { label: "규제 적합성", max: 10, base: 7, boost: 0 },
        { label: "상품 시장성", max: 5, base: 5, boost: 0 },
        { label: "확장 가능성", max: 5, base: 4, boost: 0 },
      ],
    },
  ],
};

/** 05A 판매율 민감도(덱 값 — 계산 방식은 decisions D-18 결정 뒤 백엔드 값으로 바뀐다) */
export const sensitivity = [
  { rate: 100, revenue: "10.0", profit: "+2.5", investor: "+25.0%", loss: false, base: false },
  { rate: 85, revenue: "8.9", profit: "+1.4", investor: "+14.0%", loss: false, base: true },
  {
    rate: 60,
    revenue: "7.1",
    profit: "−0.4",
    investor: "0%",
    note: "후순위 흡수",
    loss: false,
    base: false,
  },
  { rate: 30, revenue: "5.0", profit: "−2.5", investor: "−12.5%", loss: true, base: false },
];

export const filing: { label: string; status: ChecklistStatus }[] = [
  { label: "요약정보 · 핵심투자위험", status: "done" },
  { label: "모집 또는 매출에 관한 사항", status: "done" },
  { label: "공동사업의 내용 · 수익 배분 순서", status: "done" },
  { label: "투자위험(판매 부진 · 우천 · 출연 취소)", status: "review" },
  { label: "사업 실재성(공연장 대관 · 출연 계약)", status: "evidence" },
  { label: "청약금 · 매출금 제3자 보관(신탁)", status: "done" },
  { label: "이해상충 · 발행인 후순위 투자", status: "missing" },
  { label: "수시공시 사유 · 정산 · 청산 절차", status: "done" },
];

/** 예시 주소 · 서명 — 실제 devnet 값이 아니다(체인 담당이 정하면 바꾼다) */
export const demoChain = {
  wallet: "DEMoWaLLeTxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx9fQ",
  sigOk: "DEMoSigxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxok1",
  sigFail:
    "DEMoSigxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxNo2",
  explorer: "https://explorer.solana.com/?cluster=devnet",
};

/**
 * S8 판매율 — docs/api.md §5.6 가상 판매 배치 일정(WAVE-27): 기본 판매율 85% × 35% · 65% · 85% · 100%.
 * 화면은 이 점을 만들지 않는다 — 백엔드 sales.history 를 그대로 그린다.
 */
export const salesSeries = [
  { label: "1차 예매(D-45)", shortLabel: "D-45", value: 29.8 },
  { label: "2차 예매(D-30)", shortLabel: "D-30", value: 55.3 },
  { label: "3차 예매(D-7)", shortLabel: "D-7", value: 72.3 },
  { label: "현장 판매 · F&B · MD(D-DAY)", shortLabel: "D-DAY", value: 85 },
];

/**
 * S9 정산 — docs/api.md §5.7 예시 값(WAVE-27 85%, D-18 계산: +14.2% · 1주당 11,420원).
 * 서명 · 주소는 예시(실제 트랜잭션 아님) — 실제 값은 백엔드 · 게이트웨이 응답.
 */
export const settlement = {
  ledger: [
    { label: "티켓 매출", amount: 612_000_000, note: "13,600장 / 16,000장 · 판매율 85%" },
    { label: "협찬", amount: 200_000_000 },
    { label: "F&B · MD", amount: 80_000_000 },
    { label: "총매출", amount: 892_000_000, kind: "subtotal" as const },
    {
      label: "사업비",
      amount: 750_000_000,
      deduct: true,
      note: "아티스트 · 제작 · 운영 · 보험(비용 확정, 가상)",
    },
    { label: "영업이익", amount: 142_000_000, kind: "total" as const, signed: true },
  ],
  allocation: [
    { label: "투자자 원금 우선 회수", amount: 400_000_000, note: "40,000주" },
    { label: "이익 중 투자자 몫 40%", amount: 56_800_000, signed: true },
    {
      label: "투자자 배분 합계",
      amount: 456_800_000,
      kind: "total" as const,
      note: "투자자 수익률 +14.2% · 1주당 11,420원 · 후순위 흡수 0원",
    },
  ],
  perUnit: 11_420,
  distribution: {
    address: "DEMoDistxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx1",
    explorerUrl: "https://explorer.solana.com/?cluster=devnet",
  },
  payouts: [
    {
      holder: "투자자 A",
      wallet: "6oMQ6S35NtNLfeYhTt6hXUY8dhwKGV6yB5wsuU8RsPKN",
      units: 40,
      amount: 456_800,
      signature:
        "DEMoSigxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxPa1",
    },
  ],
  offChain: { units: 39_960, amount: 456_343_200 },
  payoutTotal: 456_800,
  dust: 0,
  preBurn: {
    signature:
      "DEMoSigxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxPb1",
  },
  burn: {
    signature:
      "DEMoSigxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxBn1",
    supplyBefore: "40",
    supplyAfter: "0",
    time: "2027.09.22 10:05",
  },
};

export const txUrl = (_sig: string) => "https://explorer.solana.com/?cluster=devnet";

/**
 * 투자자 M4 예시 값(D-30 · D-31) — 주소 · 서명은 모양만 맞춘 가짜(DEMo…)다. 실제 값은 백엔드 · 게이트웨이 응답.
 * 수량 · 금액은 덱 04②(투자자 A 40주 · 40만 원, 초과청약 1.3배 안분)와 api.md §5.3 예시.
 */
export const investor = {
  email: "demo.investor@example.com",
  name: "데모 투자자 A",
  wallet: "DEMoWa11etAxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxA1",
  walletB: "DEMoWa11etBxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxB2",
  walletX: "DEMoWa11etXxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxX3",
  explorer: "https://explorer.solana.com/?cluster=devnet",
  readAt: "2026.12.06 01:20",
  slot: 529_812_044,
  limitWon: 5_000_000,
  kycRequestedAt: "12.06 01:02",
  kycDecidedAt: "12.06 01:05",
  subscription: {
    units: 52,
    amount: 520_000,
    appliedAt: "07.15 10:12",
    allocation: {
      units: 40,
      amount: 400_000,
      refund: 120_000,
      ratioPct: 76.9,
      method: "pro_rata",
      confirmedAt: "07.20 18:00",
    },
  },
  sigToken:
    "DEMoSigTokenxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxTk1",
  sigKyc:
    "DEMoSigKycxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxKy1",
  sigDist:
    "DEMoSigDistxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxDs1",
  sigReject:
    "DEMoSigRejectxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxRj1",
  shareUrl: "https://bustar.carl-lee.dev/events/WAVE-27?s=s_DEMo7q",
  payout: 456_800,
  // 지갑 vKRW 잔고 — vKRW 는 소각되지 않아 지난 시연 회차 몫(같은 분배 한 번 더)이 쌓인 예
  walletVkrw: 913_600,
};

/** 데모 투자자(D-26) — 로그인 화면 목록 */
export const demoInvestors = [
  {
    id: "investor-a",
    name: "데모 투자자 A",
    kyc: "verified" as const,
    description: "청약 · 배정 · 분배를 받은 투자자",
  },
  {
    id: "investor-b",
    name: "데모 투자자 B",
    kyc: "verified" as const,
    description: "허가 목록에 오른 지갑 — 보내기를 받을 수 있습니다",
  },
  {
    id: "investor-x",
    name: "데모 투자자 X",
    kyc: "none" as const,
    description: "허가 목록 밖 지갑 — 보내면 체인이 거부합니다",
  },
];

/** 콘솔 KYC 대기 · 배정 예시(가상) */
export const kycQueue = [
  {
    id: "kyc-1",
    at: "12.06 01:02",
    // Google 계정은 콘솔에서 이름 · 이메일을 가린다(api.md §5.3.3 — 데모 비밀번호가 공개라서)
    who: "데** · de***@example.com",
    wallet: "DEMoWa11etAxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxA1",
    status: "pending" as const,
  },
  {
    id: "kyc-2",
    at: "12.06 00:48",
    who: "데모 투자자 B",
    wallet: "DEMoWa11etBxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxB2",
    status: "verified" as const,
  },
  {
    id: "kyc-3",
    at: "12.06 00:31",
    who: "데모 투자자 X",
    wallet: "DEMoWa11etXxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxX3",
    status: "none" as const,
  },
];

export const allocationRows = [
  {
    who: "데모 투자자 A",
    wallet: "DEMoWa11etAxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxA1",
    applied: 52,
    allocated: 40,
    amount: 400_000,
    refund: 120_000,
    tx: "success" as const,
  },
  {
    who: "가상 청약(다른 채널 · 모의)",
    wallet: "",
    applied: 51_948,
    allocated: 39_960,
    amount: 399_600_000,
    refund: 119_880_000,
    tx: "offchain" as const,
  },
];
