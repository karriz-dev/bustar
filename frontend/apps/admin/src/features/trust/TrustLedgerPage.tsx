import { Badge, Card, CardHeader, FlagBadge, formatWon, TrustLedger } from "@bustar/ui";
import { CheckCircle2, CircleDashed, XCircle } from "lucide-react";
import type { TrustCheck, TrustResponse } from "../../api/types";
import { ledgerEntryOf } from "./model";
import { TrustScreen } from "./TrustScreen";

/*
 * 신탁 계좌(모의) — /trust/ledger(design.md 12.19 · api.md §0.15.2). 하방 방어 장치 ① 신탁 보관.
 * 줄마다 잔액 · 합계 · 대사 결과는 모두 서버가 기록에서 계산한 값이다(화면은 더하지 않는다). 모든 콘솔 역할이 본다.
 */

/**
 * 갈래별 합계(§0.15.2 summary 의 여섯 칸) — 받은 값 그대로. 지금 잔액 · 들어온 돈 · 나간 돈은 원장(TrustLedger summary)이
 * 서버 totalIn · totalOut 으로 보인다(화면은 더하지 않는다)
 */
function BreakdownGrid({ trust }: { trust: TrustResponse }) {
  const s = trust.summary;
  const cells: { label: string; value: number; dir: "in" | "out" }[] = [
    { label: "청약금 입금", value: s.deposits, dir: "in" },
    { label: "금융사 후순위 출자금", value: s.juniorIn, dir: "in" },
    { label: "매출금 집계", value: s.collections, dir: "in" },
    { label: "초과 청약 환급", value: s.refunds, dir: "out" },
    { label: "사업비 인출", value: s.drawn, dir: "out" },
    { label: "정산 지급", value: s.payouts, dir: "out" },
  ];
  return (
    <dl className="m-0 grid grid-cols-3 gap-2 lg:grid-cols-6">
      {cells.map((c) => (
        <div
          key={c.label}
          className="flex min-w-0 flex-col gap-0.5 rounded-md border border-line bg-surface px-3 py-2"
        >
          <dt className="text-xs text-fg-body">
            {c.label}
            <span className="text-fg-muted"> · {c.dir === "in" ? "들어옴" : "나감"}</span>
          </dt>
          <dd className="m-0 text-md font-bold tabular-nums text-fg">
            {formatWon(c.value, { style: "exact" })}
          </dd>
        </div>
      ))}
    </dl>
  );
}

const checkState = {
  ok: { Icon: CheckCircle2, icon: "text-success", text: "일치" },
  ng: { Icon: XCircle, icon: "text-danger", text: "불일치" },
  wait: { Icon: CircleDashed, icon: "text-fg-muted", text: "아직(그 단계 전)" },
} as const;

function CheckRow({ c }: { c: TrustCheck }) {
  const s = c.ok === true ? checkState.ok : c.ok === false ? checkState.ng : checkState.wait;
  return (
    <li className="flex items-start gap-2 border-b border-line py-2.5 last:border-b-0">
      <s.Icon aria-hidden className={`mt-0.5 size-4 shrink-0 ${s.icon}`} />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-sm font-semibold text-fg">{c.label}</span>
        <span className="text-xs tabular-nums text-fg-body">
          기대 {formatWon(c.expected, { style: "exact" })} · 원장{" "}
          {formatWon(c.actual, { style: "exact" })}
        </span>
      </div>
      <span
        className={`shrink-0 text-xs font-semibold ${c.ok === false ? "text-danger" : c.ok ? "text-fg" : "text-fg-muted"}`}
      >
        {s.text}
      </span>
    </li>
  );
}

function LedgerBody({ trust }: { trust: TrustResponse }) {
  const entries = trust.entries.map(ledgerEntryOf);
  const last = trust.entries.at(-1);
  const bad = trust.checks.filter((c) => c.ok === false).length;
  const done = trust.checks.filter((c) => c.ok === true).length;
  return (
    <>
      <Card padding="lg">
        <CardHeader
          eyebrow="① 신탁 보관 · 모의"
          title={trust.account.name}
          level={2}
          meta={<Badge tone="neutral">{trust.stage.label}</Badge>}
        />
        <p className="m-0 text-sm text-fg-body">
          {trust.account.trustee} · {trust.account.kind} — {trust.account.note}
        </p>
        <div className="mt-4">
          <BreakdownGrid trust={trust} />
        </div>
      </Card>
      <Card padding="lg">
        <TrustLedger
          title="신탁 원장"
          trustee={trust.account.trustee}
          {...(typeof trust.summary.totalIn === "number" &&
          typeof trust.summary.totalOut === "number"
            ? {
                summary: {
                  balance: trust.summary.balance,
                  totalIn: trust.summary.totalIn,
                  totalOut: trust.summary.totalOut,
                },
              }
            : {})}
          {...(last ? { asOf: `마지막 기록 ${ledgerEntryOf(last).at}` } : {})}
          entries={entries}
          emptyTitle="아직 신탁에 들어온 돈이 없습니다"
          emptyText="청약이 열리면 청약금이 여기에 쌓입니다(투자자 앱 청약 → 신탁 입금, 모의)."
          footer={
            trust.stage.code === "closed"
              ? `분배 뒤 잔액 ${formatWon(trust.balance, { style: "exact" })} — 끝전(dust)이 신탁에 남습니다.`
              : "줄마다 잔액은 그 줄이 기록된 뒤의 신탁 잔액입니다. 관객 분배 줄만 체인(devnet) 서명이 있고, 나머지는 신탁 기록(모의)입니다."
          }
        />
      </Card>
      <Card padding="lg">
        <CardHeader
          eyebrow="RECONCILE · 대사"
          title="원장 대사"
          level={2}
          meta={
            <span className="flex flex-wrap items-center gap-1.5">
              <FlagBadge kind="mock" label="신탁 · 모의 연동" />
              <span className="text-xs text-fg-body">
                일치 {done} · 불일치 {bad} · 아직 {trust.checks.length - done - bad}
              </span>
            </span>
          }
        />
        <ul className="m-0 list-none p-0">
          {trust.checks.map((c) => (
            <CheckRow key={c.key} c={c} />
          ))}
        </ul>
      </Card>
    </>
  );
}

/** TRUST · 신탁 — 신탁 계좌(모의) */
export function TrustLedgerPage() {
  return (
    <TrustScreen title="신탁 계좌(모의)">{({ trust }) => <LedgerBody trust={trust} />}</TrustScreen>
  );
}
