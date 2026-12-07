/**
 * 갤러리 예시 값 — BRF-27 부산국제록페스티벌 2027 · 글로벌 스테이지 · 관객 선순위.
 * 숫자: 덱 v7 09~12장 시뮬레이터 모델의 기본 시나리오(판매율 85%) · 민감도.
 * 일정 · 이름 · 이미지: docs/research/brf/demo-data.md §0 (모두 예시 · 가상, 주최 측과 협의된 상품 아님).
 * 화면 예시일 뿐 계산하지 않는다 — 앱에서는 백엔드가 계산해 준 값을 그린다.
 */
import type {
  EventCoverImage,
  FinancialColumn,
  FinancialRow,
  SensitivityRow,
  TrancheSlice,
  WaterfallSegment,
} from "@bustar/ui";

export const brf27 = {
  code: "BRF-27",
  title: "부산국제록페스티벌 2027",
  subtitle: "글로벌 스테이지 · 관객 선순위",
  place: "삼락생태공원",
  sceneLabel: "FESTIVAL · 삼락",
  dates: "2027.10.01~10.03",
  globalStageDays: "글로벌 스테이지 10.02(토) · 10.03(일)",
  raise: 1_600_000_000,
  unitPrice: 10_000,
  shares: 160_000,
  liquidation: "2027.12",
  daysLeft: 12,
  recruitRate: 62,
  cost: 2_432_000_000,
  breakEven: 65.1,
  lossStart: 42.8,
  junior: 832_000_000,
  fanTarget: 15,
  finTarget: 25,
  /** 기본 시나리오(판매율 85%) 결과 */
  base: {
    rate: 85,
    fan: 18.5,
    fin: 31.7,
    city: 213_540_000,
    royalty: 102_000_000,
    fund: 111_540_000,
    revenue: 3_177_650_000,
  },
  holding: { shares: 50, principal: 500_000, payout: 592_500 },
  conservative: {
    breakEven: 91.1,
    assumptions: "개런티 7억 / 2.5억 · 가격 7만 원 · 관객 20억",
  },
  baseAssumptions: "개런티 5억 / 2억 · 가격 8만 원 · 관객 16억",
} as const;

/** 이미지 — 파일은 apps/web/public/media/events/ (갤러리는 같은 폴더를 public 으로 씀) */
export const brf27Images: Record<"hero" | "card" | "past", EventCoverImage> = {
  hero: {
    src: "/media/events/brf-27/hero.webp",
    fallbackSrc: "/media/events/brf-27/hero.jpg",
    alt: "밤 메인 무대 앞을 가득 메운 관객과 크라우드 서핑, 깃발과 강 건너 다리 불빛(예시 이미지 · AI 생성)",
    credit: "예시 이미지 · AI 생성",
    position: "60% 50%",
  },
  card: {
    src: "/media/events/brf-27/card.webp",
    fallbackSrc: "/media/events/brf-27/card.jpg",
    alt: "해 질 녘 억새 들판에서 어깨동무한 관객들과 멀리 보이는 무대(예시 이미지 · AI 생성)",
    credit: "예시 이미지 · AI 생성",
  },
  past: {
    src: "/media/events/brf-27/photo-2016-crowd-card.webp",
    fallbackSrc: "/media/events/brf-27/photo-2016-crowd-card.jpg",
    alt: "2016년 밤 삼락생태공원 메인 무대 앞에 모인 관객의 뒷모습",
    credit: "사진: 부산광역시 · Wikimedia Commons · CC BY-SA 4.0 (잘라 씀)",
  },
};

export const biff27 = {
  code: "BIFF-27",
  title: "부산국제영화제 2027",
  subtitle: "해운대 야외 스크린 · 확장 상영",
  place: "해운대해수욕장 야외 특설 스크린(가상)",
  raise: 600_000_000,
  liquidation: "2027.12",
  image: {
    src: "/media/events/biff-27/card.webp",
    fallbackSrc: "/media/events/biff-27/card.jpg",
    alt: "밤 해변 모래 위 대형 스크린과 앉아 있는 관객 뒷모습(예시 이미지 · AI 생성)",
    credit: "예시 이미지 · AI 생성",
  } satisfies EventCoverImage,
} as const;

/** 수시공시 일정(예시 · 가상, 개막 2027-10-01 기준) */
export const brf27Disclosures = [
  { when: "D-120", date: "06.03", title: "증권신고서 효력 · 관객 선순위 청약 시작", done: true },
  {
    when: "D-45",
    date: "08.17",
    title: "헤드라이너 2팀 출연 계약 · 공연 취소보험 가입",
    done: false,
  },
  {
    when: "D-30",
    date: "09.01",
    title: "업그레이드권 판매 시작 · 일 1회 판매율 공시",
    done: false,
  },
  { when: "D+45", date: "11.17", title: "정산 · 분배 · 정산보고서", done: false },
  { when: "청산", date: "12.01", title: "토큰 소각 · SPC 청산", done: false },
] as const;

export const tranches: TrancheSlice[] = [
  { key: "fan", amount: 1_600_000_000, note: "1만 원 × 16만 주 · 목표 15%" },
  { key: "fin", amount: 832_000_000, note: "금융사 A(가상) · 목표 25%" },
];

/** 판매율 85% 기본 시나리오 — 배분 순서대로 */
export const waterfall85: WaterfallSegment[] = [
  { key: "fan-principal", amount: 1_600_000_000 },
  { key: "fin-principal", amount: 832_000_000 },
  { key: "ops-fee", amount: 74_565_000 },
  { key: "fan-return", amount: 295_770_000 },
  { key: "fin-return", amount: 263_770_000 },
  { key: "city-fund", amount: 111_540_000 },
];

/** 판매율 50% — 금융사가 손실 흡수(미회수 5.6억) */
export const waterfall50: WaterfallSegment[] = [
  { key: "fan-principal", amount: 1_600_000_000 },
  { key: "fin-principal", amount: 269_200_000 },
  { key: "ops-fee", amount: 0 },
  { key: "fan-return", amount: 0 },
  { key: "fin-return", amount: 0 },
  { key: "city-fund", amount: 0 },
];

export const sensitivity: SensitivityRow[] = [
  {
    rate: 100,
    tickets: 50_000,
    gross: 4_000_000_000,
    profit: 1_306_410_000,
    fan: 26.9,
    fin: 47.8,
    city: 499_200_000,
    zone: "profit",
  },
  {
    rate: 90,
    tickets: 45_000,
    gross: 3_600_000_000,
    profit: 932_570_000,
    fan: 21.1,
    fin: 36.8,
    city: 303_660_000,
    zone: "profit",
  },
  {
    rate: 85,
    tags: ["current", "base"],
    tickets: 42_500,
    gross: 3_400_000_000,
    profit: 745_650_000,
    fan: 18.5,
    fin: 31.7,
    city: 213_540_000,
    zone: "profit",
  },
  {
    rate: 70,
    tickets: 35_000,
    gross: 2_800_000_000,
    profit: 184_890_000,
    fan: 10.4,
    fin: 0,
    city: 84_000_000,
    zone: "profit",
  },
  {
    rate: 65.1,
    tags: ["break-even"],
    tickets: 32_550,
    gross: 2_604_000_000,
    profit: 0,
    fan: 0,
    fin: 0,
    city: 78_120_000,
    zone: "profit",
  },
  {
    rate: 60,
    tickets: 30_000,
    gross: 2_400_000_000,
    profit: -188_950_000,
    fan: 0,
    fin: -22.7,
    city: 72_000_000,
    zone: "absorbed",
  },
  {
    rate: 50,
    tickets: 25_000,
    gross: 2_000_000_000,
    profit: -562_800_000,
    fan: 0,
    fin: -67.6,
    city: 60_000_000,
    zone: "absorbed",
  },
  {
    rate: 42.8,
    tags: ["loss-start"],
    tickets: 21_400,
    gross: 1_712_000_000,
    profit: -831_960_000,
    fan: 0,
    fin: -100,
    city: 51_360_000,
    zone: "absorbed",
  },
  {
    rate: 40,
    tickets: 20_000,
    gross: 1_600_000_000,
    profit: -936_640_000,
    fan: -6.5,
    fin: -100,
    city: 48_000_000,
    zone: "loss",
  },
  {
    rate: 30,
    tickets: 15_000,
    gross: 1_200_000_000,
    profit: -1_310_480_000,
    fan: -29.9,
    fin: -100,
    city: 36_000_000,
    zone: "loss",
  },
];

/* ---------- 신고서 재무 표(백만 원, 가상 발행인) ---------- */

export const issuer = [
  ["회사명", "삼락글로벌스테이지 유한회사(가상)"],
  ["형태", "유한회사 · 특수목적법인(SPC)"],
  ["설립", "2027.03"],
  ["목적", "BRF-27 글로벌 스테이지 Upside 공동사업 1건"],
  ["출자자", "관객 선순위(투자계약증권) · 금융사 A 후순위(가상)"],
  ["운영사", "기획사 A(가상) — 정액 용역 + 성과보수"],
  ["신탁", "신탁사 A(가상) — 청약금 · 매출금 독립 보관"],
  ["판매", "예매처 A(모의 연동)"],
  ["존속", "정산 2027.11.17 · 청산 2027.12.01까지"],
] as const;

export const balanceColumns: FinancialColumn[] = [
  { key: "p1", label: "제1기", sub: "2027.06.30 현재" },
];

export const balanceRows: FinancialRow[] = [
  { label: "자산", kind: "section" },
  { label: "유동자산", kind: "subtotal", indent: 1, values: [2_432] },
  { label: "신탁예치금", indent: 2, note: "주1", values: [2_272] },
  { label: "선급금(스테이지 제작 계약금)", indent: 2, values: [120] },
  { label: "선급비용(신탁 · 공시 수수료)", indent: 2, values: [40] },
  { label: "비유동자산", kind: "subtotal", indent: 1, values: [null] },
  { label: "자산 총계", kind: "total", values: [2_432] },
  { label: "부채", kind: "section" },
  { label: "미지급금(발행 수수료)", indent: 1, values: [40] },
  { label: "부채 총계", kind: "total", values: [40] },
  { label: "자본", kind: "section" },
  { label: "출자금", kind: "subtotal", indent: 1, values: [2_432] },
  { label: "관객 선순위(투자계약증권)", indent: 2, note: "주2", values: [1_600] },
  { label: "금융사 후순위(금융사 A)", indent: 2, note: "주2", values: [832] },
  { label: "결손금", indent: 1, values: [-40] },
  { label: "자본 총계", kind: "total", values: [2_392] },
  { label: "부채와 자본 총계", kind: "grand-total", values: [2_432] },
];

export const balanceNotes = [
  "주1) 청약금 · 출자금은 독립 신탁(신탁사 A, 가상)에 보관하며 사업비 집행 계획에 따라서만 인출합니다.",
  "주2) 배분 순서: 관객 원금 → 금융사 원금 → 운영사 성과보수 → 관객 목표수익(15%) → 금융사 목표수익(25%) → 초과이익(50% 부산 축제기금).",
];

export const incomeColumns: FinancialColumn[] = [
  { key: "base", label: "판매율 85%", sub: "기본 시나리오" },
  { key: "low", label: "판매율 50%", sub: "금융사 흡수 구간" },
];

export const incomeRows: FinancialRow[] = [
  { label: "매출", kind: "section" },
  { label: "업그레이드권 매출(부가세 뺌)", indent: 1, values: [3_091, 1_818] },
  { label: "확장 존 F&B 입점수수료", indent: 1, values: [159, 94] },
  { label: "확장 존 MD 마진", indent: 1, values: [153, 90] },
  { label: "매출 합계", kind: "subtotal", values: [3_403, 2_002] },
  { label: "예매처 수수료", indent: 1, values: [-124, -73] },
  { label: "부산시 로열티(총판매의 3%)", indent: 1, values: [-102, -60] },
  { label: "회수재원", kind: "subtotal", values: [3_177, 1_869] },
  { label: "사업비", kind: "section" },
  { label: "헤드라이너 2팀 출연료", indent: 1, values: [-1_000, -1_000] },
  { label: "서브헤드라이너 2팀 출연료", indent: 1, values: [-400, -400] },
  { label: "항공 · 숙박 · 라이더", indent: 1, values: [-210, -210] },
  { label: "글로벌 스테이지 제작", indent: 1, values: [-400, -400] },
  { label: "확장 존 운영", indent: 1, values: [-150, -150] },
  { label: "해외 마케팅", indent: 1, values: [-150, -150] },
  { label: "공연 취소보험", indent: 1, values: [-42, -42] },
  { label: "발행 · 신탁 · 공시", indent: 1, values: [-80, -80] },
  { label: "사업비 합계", kind: "subtotal", values: [-2_432, -2_432] },
  { label: "사업 손익", kind: "total", values: [745, -563] },
  { label: "운영사 성과보수(잔여의 10%, 상한 1억 원)", indent: 1, values: [-75, null] },
  { label: "분배 가능 이익(손실)", kind: "grand-total", values: [670, -563] },
];

export const incomeNotes = [
  "업그레이드권 8만 원(부가세 포함) · 하루 2만 5천 장 × 2일 기준. 장소 · 안전 · 교통은 부산시 비금전 보강으로 사업비에서 뺐습니다.",
  "개런티는 비공개 추정치입니다. 백만 원 미만은 반올림했습니다.",
];

export const useColumns: FinancialColumn[] = [
  { key: "amount", label: "금액" },
  { key: "when", label: "집행 시점", kind: "text" },
];

export const useRows: FinancialRow[] = [
  { label: "헤드라이너 2팀 출연료", values: [1_000, "2027.08 계약 · 10월 잔금"] },
  { label: "서브헤드라이너 2팀 출연료", values: [400, "2027.08~10"] },
  { label: "항공 · 숙박 · 라이더(섭외비의 15%)", values: [210, "2027.09~10"] },
  { label: "글로벌 스테이지 제작", values: [400, "2027.06~09"] },
  { label: "확장 존 운영", values: [150, "2027.09~10"] },
  { label: "해외 마케팅", values: [150, "2027.06~09"] },
  { label: "공연 취소보험(섭외비의 3%)", values: [42, "2027.08(D-45)"] },
  { label: "발행 · 신탁 · 공시", values: [80, "2027.05~12"] },
  { label: "사업비 합계", kind: "grand-total", values: [2_432, null] },
];

export const fundingColumns: FinancialColumn[] = [
  { key: "amount", label: "금액" },
  { key: "rank", label: "순위 · 목표수익(상한)", kind: "text" },
];

export const fundingRows: FinancialRow[] = [
  { label: "관객 선순위(1만 원 × 16만 주)", values: [1_600, "선순위 · 원금의 15%까지"] },
  { label: "금융사 후순위(금융사 A, 가상)", values: [832, "후순위 · 원금의 25%까지 · 보증 아님"] },
  { label: "조달 합계", kind: "grand-total", values: [2_432, null] },
];
