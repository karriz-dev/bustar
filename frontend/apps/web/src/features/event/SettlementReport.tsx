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
  const w = s.waterfall;
  // 덱 v7 축제 종목(§0.9): 워터폴 결과 — 관객 선순위 · 금융사 후순위 · 부산시 환원(서버 값 그대로)
  const rows: [string, string][] = w
    ? [
        ...(w.recoveryPool !== undefined
          ? [["회수재원", exact(w.recoveryPool)] as [string, string]]
          : []),
        ["사업비", exact(s.projectCost)],
        ["사업 손익", exact(w.businessProfit ?? s.operatingProfit, true)],
        ["관객 선순위 원금", exact(s.investor.principal)],
        ["관객 선순위 지급 합계", exact(s.investor.payout)],
        ["1주당 지급액", exact(s.investor.perUnitPayout)],
        ["관객 수익률", formatPercent(s.investor.return.pct, { signed: true })],
        ...(w.junior?.return
          ? [
              [
                `${w.junior.label ?? "금융사 후순위"} 수익률`,
                formatPercent(w.junior.return.pct, { signed: true }),
              ] as [string, string],
            ]
          : []),
        ...(w.city
          ? [["부산시 환원(로열티 + 기금)", exact(w.city.total)] as [string, string]]
          : []),
      ]
    : [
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
        <ZoneBadge zone={s.zone} {...(w ? { structure: "tranche" as const } : {})} />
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
      {w && (
        <p className="m-0 text-xs text-fg-body">
          수익률은 축제 1회차 정산 기준 · 연환산 아님.{" "}
          {w.junior?.channel?.label ? `금융사 후순위는 ${w.junior.channel.label}. ` : ""}
          {w.city?.note ?? ""}
        </p>
      )}
    </section>
  );
}
