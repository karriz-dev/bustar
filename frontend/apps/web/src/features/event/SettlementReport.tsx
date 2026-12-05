import { FlagBadge, formatPercent, formatWon, ZoneBadge } from "@bustar/ui";
import { Fragment } from "react";
import type { PublicSettlement } from "../../api/types";

/** "2026-12-05T15:41:33Z" → "2026.12.06"(KST) */
function kstDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const parts = new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("year")}.${get("month")}.${get("day")}`;
}

/**
 * 정산 보고서 공시(S9 · R4.5 최소) — 공개 종목 응답의 settlement(docs/api.md §5.1) 값을 그대로 적는다.
 * 화면은 계산하지 않는다. 금액은 정산이라 정확한 금액(design.md 4.5), 서버 고지(가상 · 모의 · 원금 비보장)를 함께.
 */
export function SettlementReport({ s }: { s: PublicSettlement }) {
  const exact = (n: number, signed = false) => formatWon(n, { style: "exact", signed });
  const rows: [string, string][] = [
    ["매출 합계", exact(s.revenue.total)],
    ["사업비", exact(s.projectCost)],
    ["영업이익", exact(s.operatingProfit, true)],
    ["투자자 원금", exact(s.investor.principal)],
    ["이익 중 투자자 몫", exact(s.investor.profit, true)],
    ["투자자 배분 합계", exact(s.investor.payout)],
    ["1주당 배분액", exact(s.investor.perUnitPayout)],
    ["정산 수익률", formatPercent(s.investor.return.pct, { signed: true })],
  ];
  return (
    <section aria-labelledby="settlement-title" className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <h3 id="settlement-title" className="m-0 text-md font-bold text-fg">
          정산 보고
        </h3>
        <span className="text-xs tabular-nums text-fg-muted">{kstDate(s.createdAt)}</span>
        <ZoneBadge zone={s.zone} />
      </div>
      <div>
        <FlagBadge kind="virtual" label={s.notice} />
      </div>
      <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-sm">
        {rows.map(([k, v]) => (
          <Fragment key={k}>
            <dt className="text-fg-body">{k}</dt>
            <dd className="m-0 text-right font-semibold tabular-nums text-fg">{v}</dd>
          </Fragment>
        ))}
      </dl>
    </section>
  );
}
