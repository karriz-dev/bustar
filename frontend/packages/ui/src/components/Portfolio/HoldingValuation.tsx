import { AlertOctagon, ShieldAlert } from "lucide-react";
import type { ReactNode } from "react";
import { cx } from "../../utils/cx";
import { formatPercent, formatVkrw, formatWon } from "../../utils/format";
import { type SellThroughZone, ZoneBadge } from "../Badge/Badge";
import { PnlValue } from "./Pnl";

/** 평가 기준 — projected: 지금 판매율 기준 예상 · settled: 정산 확정 분배금 · principal: 발행 전(원금) */
export type ValuationBasis = "projected" | "settled" | "principal";

export interface HoldingValuationData {
  /** 서버 `valuation.basis` 그대로 */
  basis: ValuationBasis | (string & {});
  /** 평가금액(원) — 서버 `valuation.amount` */
  amount: number;
  /** 투자원금(원) */
  principal: number;
  /** 평가손익(원) · 수익률(%) — 서버 `pnl` · `rate` */
  pnl: number;
  rate: number;
  /** 1주 평가(원) — 서버 `valuation.perUnit` */
  perUnit?: number | null | undefined;
  /** 지금 판매율(%) — 서버 `valuation.salesRate` */
  salesRate?: number | null | undefined;
  /** 판매율 구간 — 서버 `valuation.zone`(모르는 값이면 배지 없음) */
  zone?: SellThroughZone | (string & {}) | null | undefined;
  /** 손익분기 · 원금 손실 시작 판매율(%) — 서버 `risk` */
  breakEven?: number | null | undefined;
  lossStart?: number | null | undefined;
  /** 이 종목에서 받은 분배(vKRW) — 서버 `distributionsReceived` */
  distributions?: number | string | null | undefined;
  /** 기준 줄 바꾸기(기본은 basis 에 따라) */
  basisText?: ReactNode;
}

const amountLabel: Record<ValuationBasis, string> = {
  projected: "평가금액(예상)",
  settled: "분배금(확정)",
  principal: "평가금액(원금)",
};

const rateLabel: Record<ValuationBasis, string> = {
  projected: "예상 수익률",
  settled: "확정 수익률",
  principal: "수익률",
};

/** 기준 줄 기본 문장 — 손익 숫자와 같은 카드 · 진한 글자(design.md 12.11) */
export function valuationBasisText(
  basis: ValuationBasis | (string & {}),
  salesRate?: number | null,
): string {
  if (basis === "settled") return "정산 확정 분배금 기준 · 원금 비보장 상품";
  if (basis === "principal") return "발행 전 — 원금 그대로 평가 · 원금 비보장";
  const rate =
    salesRate === undefined || salesRate === null
      ? "지금 판매율"
      : `지금 판매율 ${formatPercent(salesRate)}`;
  return `${rate} 기준 예상 · 시장 가격 아님 · 원금 비보장`;
}

function known(basis: string): basis is ValuationBasis {
  return basis === "projected" || basis === "settled" || basis === "principal";
}

/** 이름 줄 오른쪽 — 수익률(16px) 위 · 손익 금액 아래(증권사 앱처럼 첫 줄에). 낭독기 "예상 수익률 이익 14.2%" */
export function HoldingPnl({
  basis,
  pnl,
  rate,
}: Pick<HoldingValuationData, "basis" | "pnl" | "rate">) {
  const b = known(basis) ? basis : "projected";
  return (
    <span className="flex shrink-0 flex-col items-end">
      <PnlValue value={rate} kind="percent" size="md" label={rateLabel[b]} />
      <PnlValue value={pnl} size="sm" label="평가손익" />
    </span>
  );
}

function Cell({
  term,
  icon,
  children,
}: {
  term: ReactNode;
  icon?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col">
      <dt className="flex items-center gap-1 text-xs text-fg-body">
        {icon}
        {term}
      </dt>
      <dd className="m-0 text-md font-bold tabular-nums text-fg">{children}</dd>
    </div>
  );
}

/**
 * 보유 한 종목의 평가 칸(D-35). 평가금액 · 원금 · 손익분기 · 원금 손실 시작을 **같은 크기**(16px · 700)로,
 * 아래 기준 줄("지금 판매율 85% 기준 예상 · 시장 가격 아님 · 원금 비보장" + 구간 배지)을 진한 글자로.
 */
export function HoldingValuation({
  data,
  className,
}: {
  data: HoldingValuationData;
  className?: string | undefined;
}) {
  const b = known(data.basis) ? data.basis : "projected";
  const hasRisk =
    (data.breakEven !== undefined && data.breakEven !== null) ||
    (data.lossStart !== undefined && data.lossStart !== null);
  return (
    <div className={cx("flex flex-col gap-2.5 rounded-md bg-surface-2 p-3", className)}>
      <dl className="m-0 grid grid-cols-2 gap-x-3 gap-y-2.5">
        <Cell term={amountLabel[b]}>
          {formatWon(data.amount, { style: "exact" })}
          {data.perUnit !== undefined && data.perUnit !== null && (
            <span className="block text-xs font-medium text-fg-body">
              1주 {formatWon(data.perUnit, { style: "exact" })}
            </span>
          )}
        </Cell>
        <Cell term="투자원금">{formatWon(data.principal, { style: "exact" })}</Cell>
        {hasRisk && (
          <>
            <Cell term="손익분기 판매율">
              {data.breakEven !== undefined && data.breakEven !== null
                ? formatPercent(data.breakEven)
                : "—"}
            </Cell>
            <Cell
              term="원금 손실 시작"
              icon={<AlertOctagon aria-hidden className="size-3.5 shrink-0 text-danger" />}
            >
              {data.lossStart !== undefined && data.lossStart !== null
                ? `${formatPercent(data.lossStart)} 미만`
                : "—"}
            </Cell>
          </>
        )}
        {data.distributions !== undefined && data.distributions !== null && (
          <Cell term="받은 분배">{formatVkrw(data.distributions)}</Cell>
        )}
      </dl>
      <p className="m-0 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold text-fg">
        <span className="inline-flex items-start gap-1.5">
          <ShieldAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          <span>{data.basisText ?? valuationBasisText(data.basis, data.salesRate)}</span>
        </span>
        {data.zone && <ZoneBadge zone={data.zone} />}
      </p>
    </div>
  );
}
