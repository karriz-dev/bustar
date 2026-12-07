/**
 * [목업] 공개 읽기 주소(GET /api/v1/public/events …, docs/api.md §5.1)가 없을 때(404 NOT_FOUND — 옛 백엔드 ·
 * 다시 뜨는 중의 다른 판)만 쓰는 앱 안의 가짜 응답이다. 실제 서버 값이 아니다 — 화면은 이때 "목업" 배지를 보인다.
 *
 * - 2026-12-07 덱 v7(D-36): BRF-27(부산국제록페스티벌 2027 · 글로벌 스테이지 · 관객 선순위) · BIFF-27(오픈 예정).
 *   값은 docs/api.md §0.1 · §0.2 · §0.4 의 계약 예시를 그대로 옮겼다 — 여기서 계산하지 않는다.
 * - `extras` 는 **계약에 없는** 칸(D-day)이다. 목업에만 둔다.
 * 데모 전 동결 점검(12-12)에서 이 대체 경로를 지울지 정한다.
 */
import { ApiError, newRequestId } from "../client";
import type { PublicEvent, PublicFestival } from "../types";

export interface MockExtras {
  daysLeft?: number;
  sales?: { ticketSalesRate: number; sponsor: { confirmed: number; target: number } };
  notices?: { date: string; title: string }[];
  perks?: string;
  holding?: { shares: number; value: number };
}

const MOCK_DELAY_MS = import.meta.env.MODE === "test" ? 0 : 250;

function delay<T>(value: T, signal?: AbortSignal): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => resolve(value), MOCK_DELAY_MS);
    signal?.addEventListener("abort", () => {
      clearTimeout(t);
      reject(new DOMException("Aborted", "AbortError"));
    });
  });
}

export const mockDisclosure: PublicEvent["disclosure"] = {
  virtualData: true,
  mockIntegration: true,
  principalProtected: false,
  referralReward: "ticket_or_visit_only",
  lines: [
    "화면 예시 · 가상 데이터 · 모의 연동",
    "원금이 보장되지 않습니다.",
    "공유 보상은 예매 · 방문에만 연결되며 청약 전환에는 보상이 없습니다.",
    "행사 이름은 예시이며 주최 측과 협의된 상품이 아닙니다.",
  ],
};

/** §0.4 계약 예시 그대로(BRF-27 · 청약 · 배정 상태라 recruit 가 있다) */
export const brf27Festival: PublicFestival = {
  model: "baseline_upside_v7",
  shortName: "부락페",
  area: "삼락",
  subtitle: "글로벌 스테이지 · 관객 선순위",
  example: {
    isExample: true,
    notice: "예시 · 주최 측과 협의된 상품 아님",
    realEventName: "부산국제록페스티벌",
  },
  media: {
    card: "/media/events/brf-27/card.jpg",
    hero: "/media/events/brf-27/hero.jpg",
    alt: "강변 야외 무대 앞 관객과 조명(예시 이미지 · AI 생성)",
    credit: "예시 이미지 · AI 생성",
    aiGenerated: true,
  },
  openingSoon: false,
  baseline: {
    label: "Baseline · 예산",
    summary: "모두의 축제로 지키는 층",
    what: ["메인 스테이지 · 기본 라인업", "무료 프로그램 · 시민 행사", "장소 · 안전 · 교통"],
    fundedBy: ["시비 · 국비 예산", "주류 · 식음료 · 통신 협찬", "기본 입장권 매출"],
    note: "투자가 부진해도 축제는 열립니다. 기본 경험은 증권과 무관합니다.",
  },
  upside: {
    label: "Upside · 투자",
    summary: "세계적 무대를 키우는 층",
    what: [
      "글로벌 헤드라이너 2팀 · 서브 2팀",
      "글로벌 스테이지 · 확장 존",
      "해외 마케팅 · 공연 취소보험",
    ],
    fundedBy: ["관객 선순위 16억 원 (1만 원 × 16만 주)", "금융사 후순위 8.32억 원"],
    revenue: ["업그레이드권 매출 100%", "확장 존 F&B 입점수수료 25% · MD 마진 30%"],
    note: "초과이익 50% 가 다음 해 Baseline(부산 축제기금)으로 내려옵니다.",
  },
  capex: 2_432_000_000,
  tranches: [
    {
      key: "senior",
      label: "관객 선순위",
      holder: "관객(일반 투자자)",
      amount: 1_600_000_000,
      share: { bp: 6579, pct: 65.8 },
      unitPrice: 10_000,
      units: 160_000,
      targetReturn: { bp: 1500, pct: 15 },
      rank: 1,
      absorbsLossFirst: false,
      onChain: true,
      record: "토큰(Solana devnet) · 권리 정본은 전자등록 계좌부(모의)",
      note: "업그레이드권 매출에서 가장 먼저 원금을 돌려받습니다. 원금은 보장되지 않습니다.",
    },
    {
      key: "junior",
      label: "금융사 후순위",
      holder: "금융사 A (가상)",
      amount: 832_000_000,
      share: { bp: 3421, pct: 34.2 },
      unitPrice: null,
      units: null,
      targetReturn: { bp: 2500, pct: 25 },
      rank: 2,
      absorbsLossFirst: true,
      onChain: false,
      record: "계좌부 · 신탁 기록(모의)",
      note: "손실을 먼저 흡수합니다. 보증이 아닙니다.",
    },
  ],
  upgradePass: {
    name: "글로벌 스테이지 업그레이드권",
    price: 80_000,
    vatIncluded: true,
    days: 2,
    dailyCapacity: 25_000,
    maxTickets: 50_000,
    includes: "기본 입장권 + 글로벌 헤드라이너 · 확장 존 입장",
    baseTicketNote: "기본 입장권(약 12만 원 · 1일권)은 Baseline 매출로 SPC 와 무관합니다.",
  },
  revenueSources: [
    { key: "upgrade", label: "업그레이드권 매출 100%" },
    { key: "fnb", label: "확장 존 F&B 입점수수료 25%" },
    { key: "md", label: "확장 존 MD 마진 30%" },
  ],
  deductions: ["부가세", "예매처 수수료 4%", "부산시 브랜드 로열티 3%(총판매)"],
  waterfall: [
    { no: 1, key: "seniorPrincipal", label: "관객 원금", detail: "16억 원" },
    { no: 2, key: "juniorPrincipal", label: "금융사 원금", detail: "8.32억 원" },
    { no: 3, key: "operatorBonus", label: "운영사 성과보수", detail: "잔여 10% · 상한 1억 원" },
    { no: 4, key: "seniorTarget", label: "관객 목표수익", detail: "원금의 15%까지" },
    { no: 5, key: "juniorTarget", label: "금융사 목표수익", detail: "원금의 25%까지" },
    { no: 6, key: "cityFund", label: "초과이익 50% 부산 축제기금", detail: "다음 해 Baseline" },
    { no: 7, key: "excessSplit", label: "초과이익 50% 관객 · 금융사 반분", detail: "" },
  ],
  schedule: [
    { key: "subscription", dday: "D-120", date: "2027-06-03", label: "청약", kind: "offering" },
    {
      key: "headliner",
      dday: "D-45",
      date: "2027-08-17",
      label: "헤드라이너 2팀 출연 계약 · 공연 취소보험 가입",
      kind: "disclosure",
    },
    {
      key: "salesStart",
      dday: "D-30",
      date: "2027-09-01",
      label: "업그레이드권 판매 시작 · 일 1회 판매율 공시",
      kind: "disclosure",
    },
    {
      key: "festival",
      dday: "D-DAY",
      date: "2027-10-01",
      label: "축제(글로벌 스테이지 2일)",
      kind: "event",
    },
    {
      key: "settlement",
      dday: "D+45",
      date: "2027-11-15",
      label: "정산 · 분배 · 소각",
      kind: "settlement",
    },
  ],
  perks: {
    outsideSecurity: true,
    items: ["업그레이드권 선예매", "한정 굿즈"],
    note: "증권 밖 별도 혜택입니다 — 수익과 무관합니다.",
  },
  publicSupport: {
    label: "부산시 비금전 보강",
    items: ["장소 · 안전 · 교통 인프라", "다년 개최 협약", "시 채널 홍보 · 감독"],
    note: "금전 보증 · 손실보전은 하지 않습니다.",
  },
  nextRound: {
    code: "BRF-28",
    label: "BRF-28 우선 청약권",
    eligibility: "보유자",
    displayOnly: true,
    note: "표시만 — 실제 청약 기능이 아닙니다.",
  },
  recruit: { rate: { bp: 6200, pct: 62 }, virtual: true, label: "모집률 가상" },
};

const brf27: PublicEvent = {
  id: "e0000000-0000-4000-8000-000000000027",
  code: "BRF-27",
  name: "부산국제록페스티벌 2027",
  scene: "FESTIVAL",
  venueName: "삼락생태공원",
  startsOn: "2027-10-01",
  endsOn: "2027-10-03",
  liquidationOn: "2027-12-31",
  summary: "글로벌 스테이지 · 관객 선순위(가상 데이터).",
  status: { code: "subscription", label: "청약 · 배정" },
  offering: { unitPrice: 10_000, units: 160_000, amount: 1_600_000_000 },
  // 승인 뒤라 공시된 값 — api.md §0.1 의 BRF-27 값을 옮겼다(계산하지 않음)
  metrics: {
    disclosed: true,
    notice: "승인된 증권신고서의 값입니다 · 가상 데이터 · 원금 비보장",
    breakEven: { exists: true, sellThrough: { bp: 6505, pct: 65.1 }, note: "" },
    lossStart: { exists: true, sellThrough: { bp: 4280, pct: 42.8 }, note: "" },
    subordinatedAmount: 832_000_000,
  },
  festival: brf27Festival,
  disclosure: mockDisclosure,
  createdAt: "2026-12-07T00:00:00Z",
  updatedAt: "2026-12-07T00:00:00Z",
};

const biff27: PublicEvent = {
  id: "e0000000-0000-4000-8000-000000000b27",
  code: "BIFF-27",
  name: "부산국제영화제 2027",
  scene: "STAGE",
  venueName: "해운대",
  liquidationOn: "2027-12-31",
  summary: "해운대 야외 스크린 · 확장 상영(가상 데이터 · 오픈 예정).",
  status: { code: "registered", label: "등록" },
  offering: { unitPrice: 10_000, units: 60_000, amount: 600_000_000 },
  metrics: { disclosed: false, notice: "증권신고서와 함께 공시" },
  festival: {
    model: "baseline_upside_v7",
    shortName: "BIFF",
    area: "해운대",
    subtitle: "해운대 야외 스크린 · 확장 상영",
    example: { isExample: true, notice: "예시 · 주최 측과 협의된 상품 아님" },
    media: {
      card: "/media/events/biff-27/card.jpg",
      hero: "/media/events/biff-27/hero.jpg",
      alt: "해변 야외 스크린 앞 관객(예시 이미지 · AI 생성)",
      credit: "예시 이미지 · AI 생성",
      aiGenerated: true,
    },
    openingSoon: true,
    recruit: null,
  },
  disclosure: mockDisclosure,
  createdAt: "2026-12-07T00:00:00Z",
  updatedAt: "2026-12-07T00:00:00Z",
};

const all: { event: PublicEvent; extras: MockExtras }[] = [
  { event: brf27, extras: { daysLeft: 12 } },
  { event: biff27, extras: {} },
];

export const mockEvents = {
  list(signal?: AbortSignal) {
    return delay(all, signal);
  },
  async detail(code: string, signal?: AbortSignal) {
    const found = all.find((e) => e.event.code === code.toUpperCase());
    const value = await delay(found, signal);
    if (!value) {
      throw new ApiError({
        status: 404,
        requestId: newRequestId(),
        code: "EVENT_NOT_FOUND",
        serverMessage: "종목을 찾지 못했습니다.",
      });
    }
    return value;
  },
};
