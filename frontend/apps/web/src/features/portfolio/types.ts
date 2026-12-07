import type { Disclosure, FestivalNextRound } from "../../api/types";

/*
 * GET /api/v1/me/portfolio — 내 계좌(D-35). 정본: docs/api.md §5.9(2026-12-06 구현).
 * - 금액은 원 단위 정수(vKRW 는 1:1 가상 원화), 비율은 % 숫자(소수 1자리, 서버가 반올림 — 이 주소만 `{bp,pct}` 가 아님).
 *   혹시 Rate 꼴로 바뀌어도 읽도록 `PctValue` 로 받는다(view.ts pctOf).
 * - 평가 = 발행 전 원금(principal) / 발행 뒤 지금 판매율 기준 예상 분배금(projected) / 정산 뒤 실제 분배금(settled).
 *   합계 · 손익 · 수익률은 모두 서버 값 — 화면은 다시 계산하지 않는다.
 * - 타입은 이 화면에만 쓰여 api/types.ts(공용) 대신 여기에 둔다.
 */

/** % 숫자(14.2) 또는 api.md §1.2 Rate({ bp, pct }) */
export type PctValue = number | { bp: number; pct: number };

export type PortfolioHoldingStatus =
  | "subscribed"
  | "allocated"
  | "issued"
  | "operating"
  | "settled"
  | "closed";

/** projected: 지금 판매율 기준 예상 · settled: 정산 확정 · principal: 발행 전(원금) */
export type ValuationBasis = "projected" | "settled" | "principal";

export type ValuationZone = "profit" | "absorbed" | "loss";

export interface PortfolioSummary {
  /** 총 자산 = 예수금(vKRW) + 평가 + 청약 중(서버 합계) */
  totalAsset: number;
  /** 예수금 — GET /me/wallet balances.vkrw 와 같은 읽기. stale: 오래된 캐시 · 원장 값 */
  cash: { vkrw: number; stale: boolean; source?: "chain" | "ledger" | (string & {}) };
  /** 투자원금 */
  principal: number;
  /** 평가금액(예상) — 시장 가격 아님 */
  evaluation: number;
  unrealizedPnl: number;
  unrealizedRate: PctValue;
  realizedPnl: number;
  totalPnl: number;
  totalRate: PctValue;
  /** 청약 중(배정 전) 금액 — 신탁 보관(모의) */
  pendingSubscription: number;
  /** 평가 기준 설명(서버 문장 그대로) */
  basisNote: string;
}

export interface PortfolioValuation {
  basis: ValuationBasis | (string & {});
  perUnit: number;
  amount: number;
  /** 지금 판매율(발행 전 · 원장이 없으면 null) */
  salesRate: PctValue | null;
  salesAsOf: string | null;
  zone: ValuationZone | (string & {}) | null;
}

export interface PortfolioHolding {
  eventId: string;
  eventCode: string;
  eventName: string;
  /** 계약은 문자열 코드. { code, label } 로 와도 읽는다 */
  status: PortfolioHoldingStatus | (string & {}) | { code: string; label: string };
  units: number;
  unitPrice: number;
  principal: number;
  valuation: PortfolioValuation;
  pnl: number;
  rate: PctValue;
  /** 이 종목에서 받은 분배(vKRW) */
  distributionsReceived: number;
  /** 승인된 신고서의 손익분기 · 원금 손실 시작(%). 투자 정보를 싣지 않는 상태면 null */
  risk: {
    breakEven: PctValue | null;
    lossStart: PctValue | null;
    /** §0.11(v7) 금융사 후순위(원) — "먼저 손실 흡수" */
    juniorAmount?: number | null;
    tranche?: string | null;
  } | null;
  /** §0.11(v7) 축제 종목만 — 예전 종목 · 옛 응답은 null/없음 */
  festival?: PortfolioFestival | null;
}

/** §0.11 holdings[].festival */
export interface PortfolioFestival {
  tranche: { key: string; label: string };
  /** 정산 전 projected(지금 판매율로 계산) · 정산 뒤 settled. 판매 원장이 없으면 null */
  cityReturn: {
    royalty: number;
    fund: number;
    total: number;
    basis: "projected" | "settled" | (string & {});
    note: string;
  } | null;
  /** 정산 · 종료 뒤(settled · closed)에만 */
  nextRound: FestivalNextRound | null;
}

export interface Portfolio {
  asOf: string;
  summary: PortfolioSummary;
  holdings: PortfolioHolding[];
  /** 분배를 받았거나 소각이 끝난 종목(같은 꼴, basis settled — status settled · closed) */
  closed: PortfolioHolding[];
  disclosure?: Disclosure;
}
