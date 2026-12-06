import type { AccountSummaryCardProps, HoldingValuationData } from "@bustar/ui";
import { formatDateTime } from "../../lib/datetime";
import type { PctValue, Portfolio, PortfolioHolding } from "./types";

/*
 * 내 계좌(GET /me/portfolio) → @bustar/ui AccountSummaryCard · HoldingRow valuation 값.
 * 옮겨 담기만 한다(더하기 · 빼기 · 비율 계산 없음). 정렬은 받은 값의 순서만 바꾼다.
 */

/** % 숫자 또는 Rate({ bp, pct }) → % 숫자. 없으면 null */
export function pctOf(v: PctValue | null | undefined): number | null {
  if (v === null || v === undefined) return null;
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  return Number.isFinite(v.pct) ? v.pct : null;
}

export function toAccountSummaryProps(p: Portfolio): AccountSummaryCardProps {
  const s = p.summary;
  const asOf = formatDateTime(p.asOf);
  return {
    totalAsset: s.totalAsset,
    totalPnl: s.totalPnl,
    totalRate: pctOf(s.totalRate) ?? 0,
    principal: s.principal,
    evaluation: s.evaluation,
    unrealizedPnl: s.unrealizedPnl,
    ...(pctOf(s.unrealizedRate) !== null ? { unrealizedRate: pctOf(s.unrealizedRate) ?? 0 } : {}),
    realizedPnl: s.realizedPnl,
    cash: s.cash.vkrw,
    cashStale: s.cash.stale,
    pendingSubscription: s.pendingSubscription,
    ...(asOf ? { asOf } : {}),
    // basisNote 는 카드를 짧게 두려고 보유 목록 머리에 둔다(design.md 12.11)
  };
}

export function toValuation(h: PortfolioHolding): HoldingValuationData {
  const v = h.valuation;
  return {
    basis: v.basis,
    amount: v.amount,
    principal: h.principal,
    pnl: h.pnl,
    rate: pctOf(h.rate) ?? 0,
    // 발행 전(원금 그대로)에는 1주 평가가 1주 가격과 같아 줄을 아낀다
    ...(v.basis !== "principal" ? { perUnit: v.perUnit } : {}),
    salesRate: pctOf(v.salesRate),
    zone: v.zone,
    breakEven: pctOf(h.risk?.breakEven),
    lossStart: pctOf(h.risk?.lossStart),
    // 받은 분배가 있을 때만 칸을 그린다(운영 중 0 vKRW 칸으로 줄이 길어지지 않게)
    ...(h.distributionsReceived > 0 || v.basis === "settled"
      ? { distributions: h.distributionsReceived }
      : {}),
  };
}

const STATUS_LABEL: Record<string, string> = {
  subscribed: "청약 중",
  allocated: "배정 완료",
  issued: "발행",
  operating: "운영",
  settled: "정산",
  closed: "소각 · 종료",
};

export function statusOf(status: PortfolioHolding["status"]): { code: string; label: string } {
  if (typeof status === "object") return status;
  return { code: status, label: STATUS_LABEL[status] ?? status };
}

export type SortKey = "evaluation" | "rate" | "name";

export const sortOptions: { value: SortKey; label: string }[] = [
  { value: "evaluation", label: "평가금액순" },
  { value: "rate", label: "수익률순" },
  { value: "name", label: "이름순" },
];

export function isSortKey(v: string): v is SortKey {
  return v === "evaluation" || v === "rate" || v === "name";
}

/** 받은 목록을 정렬만 한다(새 배열). 같으면 이름순 */
export function sortHoldings(items: PortfolioHolding[], key: SortKey): PortfolioHolding[] {
  const byName = (a: PortfolioHolding, b: PortfolioHolding) =>
    a.eventName.localeCompare(b.eventName, "ko");
  return [...items].sort((a, b) => {
    if (key === "evaluation") return b.valuation.amount - a.valuation.amount || byName(a, b);
    if (key === "rate") return (pctOf(b.rate) ?? 0) - (pctOf(a.rate) ?? 0) || byName(a, b);
    return byName(a, b);
  });
}
