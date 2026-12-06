import type { Portfolio, PortfolioHolding } from "./types";

/*
 * [목업] GET /me/portfolio 시험 · 화면 확인 전용 응답 — 실제 서버 값이 아니다. 앱 코드는 이 파일을 부르지 않는다
 * (시험과 화면 확인 스크립트만 — 번들에 들어가지 않는다). 꼴은 docs/api.md §5.9.
 * 숫자는 docs/concept.md §5.1(WAVE-27, 가상)에서 옮겼고 여기서 계산하지 않았다:
 *   1주 1만 원 · 손익분기 65.3% · 원금 손실 시작 37.5% 미만 · 판매율 85% → +14.2%(1주 11,420) · 30% → −13.5%(1주 8,650)
 *   보유 40주(배정) · 청약 52주(api.md §5.3.4 예).
 */

const ASOF = "2026-12-06T06:30:00Z";

const disclosure: Portfolio["disclosure"] = {
  virtualData: true,
  mockIntegration: true,
  principalProtected: false,
  referralReward: "ticket_or_visit_only",
  lines: [
    "화면 예시 · 가상 데이터 · 모의 연동",
    "원금이 보장되지 않습니다.",
    "공유 보상은 예매 · 방문에만 연결되며 청약 전환에는 보상이 없습니다.",
  ],
};

// api.md §5.9 예시 문장
const BASIS_NOTE =
  "평가금액은 발행 전에는 원금, 발행 뒤에는 각 종목의 지금 판매율로 계산한 예상 분배금, 정산 뒤에는 실제 분배금입니다(시장 가격이 아닙니다) · 가상 데이터 · 원금 비보장";

const wave = {
  eventId: "e0000000-0000-4000-8000-000000000027",
  eventCode: "WAVE-27",
  eventName: "광안리 썸머 웨이브 페스티벌 2027",
  unitPrice: 10_000,
  risk: { breakEven: 65.3, lossStart: 37.5 },
} as const;

function holding(over: Partial<PortfolioHolding>): PortfolioHolding {
  return {
    ...wave,
    risk: { ...wave.risk },
    status: "operating",
    units: 40,
    principal: 400_000,
    valuation: {
      basis: "projected",
      perUnit: 11_420,
      amount: 456_800,
      salesRate: 85,
      salesAsOf: "2026-12-06T06:00:00Z",
      zone: "profit",
    },
    pnl: 56_800,
    rate: 14.2,
    distributionsReceived: 0,
    ...over,
  };
}

/** 운영 · 판매율 85%(이익 구간) — 예수금에 지난 회차 vKRW 가 남아 있는 투자자 */
export const portfolioProfit: Portfolio = {
  asOf: ASOF,
  summary: {
    totalAsset: 913_600,
    cash: { vkrw: 456_800, stale: false },
    principal: 400_000,
    evaluation: 456_800,
    unrealizedPnl: 56_800,
    unrealizedRate: 14.2,
    realizedPnl: 0,
    totalPnl: 56_800,
    totalRate: 14.2,
    pendingSubscription: 0,
    basisNote: BASIS_NOTE,
  },
  holdings: [holding({})],
  closed: [],
  disclosure,
};

/** 운영 · 판매율 30%(원금 손실 구간) */
export const portfolioLoss: Portfolio = {
  ...portfolioProfit,
  summary: {
    ...portfolioProfit.summary,
    totalAsset: 802_800,
    evaluation: 346_000,
    unrealizedPnl: -54_000,
    unrealizedRate: -13.5,
    totalPnl: -54_000,
    totalRate: -13.5,
  },
  holdings: [
    holding({
      valuation: {
        basis: "projected",
        perUnit: 8_650,
        amount: 346_000,
        salesRate: 30,
        salesAsOf: "2026-12-06T06:00:00Z",
        zone: "loss",
      },
      pnl: -54_000,
      rate: -13.5,
    }),
  ],
};

/** 청약 · 배정 전(평가 = 원금, 손익 0) */
export const portfolioSubscribed: Portfolio = {
  asOf: ASOF,
  summary: {
    totalAsset: 520_000,
    cash: { vkrw: 0, stale: false },
    principal: 0,
    evaluation: 0,
    unrealizedPnl: 0,
    unrealizedRate: 0,
    realizedPnl: 0,
    totalPnl: 0,
    totalRate: 0,
    pendingSubscription: 520_000,
    basisNote: BASIS_NOTE,
  },
  holdings: [
    holding({
      status: "subscribed",
      units: 52,
      principal: 520_000,
      valuation: {
        basis: "principal",
        perUnit: 10_000,
        amount: 520_000,
        salesRate: null,
        salesAsOf: null,
        zone: null,
      },
      pnl: 0,
      rate: 0,
    }),
  ],
  closed: [],
  disclosure,
};

/** 정산 · 소각 끝(실현 손익) — 보유 없음 */
export const portfolioClosed: Portfolio = {
  asOf: ASOF,
  summary: {
    totalAsset: 456_800,
    cash: { vkrw: 456_800, stale: false },
    principal: 0,
    evaluation: 0,
    unrealizedPnl: 0,
    unrealizedRate: 0,
    realizedPnl: 56_800,
    totalPnl: 56_800,
    totalRate: 14.2,
    pendingSubscription: 0,
    basisNote: BASIS_NOTE,
  },
  holdings: [],
  closed: [
    holding({
      status: "closed",
      valuation: {
        basis: "settled",
        perUnit: 11_420,
        amount: 456_800,
        salesRate: 85,
        salesAsOf: "2026-12-06T06:00:00Z",
        zone: "profit",
      },
      distributionsReceived: 456_800,
    }),
  ],
  disclosure,
};

/** 아무것도 없음 */
export const portfolioEmpty: Portfolio = {
  asOf: ASOF,
  summary: {
    totalAsset: 0,
    cash: { vkrw: 0, stale: false },
    principal: 0,
    evaluation: 0,
    unrealizedPnl: 0,
    unrealizedRate: 0,
    realizedPnl: 0,
    totalPnl: 0,
    totalRate: 0,
    pendingSubscription: 0,
    basisNote: BASIS_NOTE,
  },
  holdings: [],
  closed: [],
  disclosure,
};
