import {
  Alert,
  AppHeader,
  Button,
  ButtonLink,
  Card,
  CardHeader,
  ConfirmDialog,
  EmptyState,
  ExplorerLink,
  FlagBadge,
  formatCount,
  formatPercent,
  formatShares,
  formatWon,
  SeriesDot,
  type SeriesKey,
  type SettlementBurn,
  type SettlementRow,
  SettlementSummary,
  type SettlementTx,
  Skeleton,
  WaterfallBar,
  ZoneBadge,
} from "@bustar/ui";
import { ArrowRight, CheckCircle2, Coins, Flame, Lock } from "lucide-react";
import { useState } from "react";
import { useCloseEvent, useDistribute, useSales, useSettlement } from "../../api/queries/sales";
import { useTrust } from "../../api/queries/trust";
import type {
  ChainResult,
  Event,
  LedgerPayment,
  Settlement,
  SettlementResponse,
  Supply,
} from "../../api/types";
import { formatDateTime } from "../../lib/format";
import { statusRank } from "../../lib/permissions";
import { ROLE_NAME } from "../../lib/roles";
import { useSession } from "../../stores/session";
import { ChainPendingCard, ChainTxCard } from "../chain/ChainTxCard";
import { ChainWriteError, useElapsed } from "../chain/chainUi";
import { waterfallSegments } from "../festival/adapters";

import { LoadError, StatusBadge } from "../score/view";
import { ConsolePage } from "../shell/ConsoleShell";
import { EventPicker, useCurrentEvent } from "../shell/currentEvent";

/*
 * 정산 · 분배 · 소각(S9) — docs/api.md §5.7. 정산(원장 합계 → 투자자 배분) → 분배(devnet, 가상 원화 vKRW) → 소각(공급량 0).
 * 금액 · 1주당 배분액 · 보유자별 지급액 · 공급량은 모두 서버 · 체인 값이다(화면은 더하거나 나누지 않는다).
 * 분배 금액은 가상 원화(vKRW) — 실제 원화가 아니다(VirtualCurrencyNotice 는 지울 수 없다).
 */

function ledgerRows(s: Settlement): SettlementRow[] {
  const w = s.waterfall;
  if (w) {
    // 덱 v7(§0.9): 업그레이드권 총판매 → 공제(부가세 · 예매처 · 로열티) + 확장 존 수익 = 회수재원 → 사업비 → 사업 손익
    return [
      {
        label: "업그레이드권 총판매(부가세 포함)",
        amount: w.grossSales,
        note: `${formatCount(s.ledger.ticketsSold, "장")} 판매 · 판매율 ${formatPercent(s.ledger.sellThrough.pct)}`,
      },
      { label: "부가세", amount: w.vat, deduct: true },
      { label: "예매처 수수료", amount: w.platformFee, deduct: true },
      { label: "부산시 브랜드 로열티(총판매 3%)", amount: w.royalty, deduct: true },
      { label: "확장 존 F&B 입점수수료", amount: w.fnbIncome },
      { label: "확장 존 MD 마진", amount: w.mdIncome },
      { label: "회수재원", amount: w.recoveryPool, kind: "subtotal" },
      { label: "Upside 사업비(가상)", amount: w.capex, deduct: true },
      { label: "사업 손익", amount: w.businessProfit, kind: "total", signed: true },
    ];
  }
  return [
    {
      label: "티켓 매출",
      amount: s.revenue.ticket,
      note: `${formatCount(s.ledger.ticketsSold, "장")} 판매 · 판매율 ${formatPercent(s.ledger.sellThrough.pct)}`,
    },
    { label: "협찬 매출", amount: s.revenue.sponsor },
    { label: "F&B · MD 매출", amount: s.revenue.fnbMd },
    { label: "매출 합계", amount: s.revenue.total, kind: "subtotal" },
    { label: "사업비(비용 확정 · 가상)", amount: s.projectCost, deduct: true },
    { label: "영업이익", amount: s.operatingProfit, kind: "total", signed: true },
  ];
}

function allocationRows(s: Settlement): SettlementRow[] {
  const w = s.waterfall;
  if (w) {
    // 워터폴 단계(서버 순서 · 금액 그대로) → 관객 선순위 지급 합계 · 1주당 지급액
    return [
      ...w.steps.map((st) => ({
        label: `${st.no}. ${st.label}`,
        amount: st.amount,
        ...(st.cap !== null ? { note: `한도 ${formatWon(st.cap)}` } : {}),
      })),
      ...(w.unrecovered > 0
        ? [{ label: "미회수 손실", amount: w.unrecovered, note: "회수재원이 사업비에 못 미침" }]
        : []),
      { label: "관객 선순위 지급 합계", amount: w.senior.payout, kind: "total" as const },
      {
        label: "1주당 지급액",
        amount: w.senior.perUnitPayout,
        note:
          w.senior.dust > 0
            ? `원 단위 버림 · 나머지 ${formatWon(w.senior.dust, { style: "exact" })}`
            : "원 단위 버림",
      },
    ];
  }
  const rows: SettlementRow[] = [
    {
      label: "투자자 원금",
      amount: s.investor.principal,
      note: `${formatShares(s.investor.units, "short")} · 모집 금액`,
    },
    {
      label: "이익 중 투자자 몫",
      amount: s.investor.profit,
      signed: true,
      note: `영업이익의 ${formatPercent(s.investor.profitShare.pct)}`,
    },
  ];
  if (s.subordinated.absorbed > 0) {
    rows.push({
      label: "발행인 후순위가 흡수한 손실",
      amount: s.subordinated.absorbed,
      note: `후순위 ${formatWon(s.subordinated.amount)} 중`,
    });
  }
  rows.push(
    { label: "투자자 배분 합계", amount: s.investor.payout, kind: "total" },
    {
      label: "1주당 배분액",
      amount: s.investor.perUnitPayout,
      note:
        s.investor.dust > 0
          ? `원 단위 버림 · 나머지 ${formatWon(s.investor.dust, { style: "exact" })}`
          : "원 단위 버림",
    },
  );
  return rows;
}

/** 체인 결과(§5.4 chain) → 정산 요약의 트랜잭션 칸. 서명 · 링크는 서버가 준 것만 */
function txOf(r: ChainResult, label?: string): SettlementTx {
  return {
    status: r.ok ? "success" : "failed",
    ...(r.signature ? { signature: r.signature } : {}),
    ...(r.signature && r.explorerUrl ? { explorerUrl: r.explorerUrl } : {}),
    source: r.source,
    ...(r.source === "replay" && r.recordedAt ? { time: formatDateTime(r.recordedAt) } : {}),
    ...(label ? { label } : {}),
  };
}

function burnOf(burn: ChainResult | null, supply: Supply | null): SettlementBurn | undefined {
  if (!burn) return undefined;
  const d = burn.detail?.burn;
  const before = d?.supplyBefore;
  const after = supply?.supply ?? d?.supplyAfter;
  if (before === undefined || after === undefined) return undefined;
  return {
    status: burn.ok ? "success" : "failed",
    ...(burn.signature ? { signature: burn.signature } : {}),
    ...(burn.signature && burn.explorerUrl ? { explorerUrl: burn.explorerUrl } : {}),
    source: burn.source,
    ...(burn.source === "replay" && burn.recordedAt
      ? { time: formatDateTime(burn.recordedAt) }
      : {}),
    supplyBefore: before,
    supplyAfter: after,
    ...(d?.complete !== undefined ? { complete: d.complete } : {}),
  };
}

/**
 * 정산 전: 정산 요청(발행인(SPC)) → 정산 확정(신탁) 상태와 그 화면으로 가는 길(D-49 · api.md §0.15.4).
 * 정산 확정은 신탁(Checker)만 한다 — 플랫폼 운영자는 403 이라 이 화면에는 확정 단추를 두지 않는다.
 */
function SettleCard({ event }: { event: Event }) {
  const role = useSession((s) => s.user?.role);
  const sales = useSales(event.id);
  const trust = useTrust(event.id);
  const s = sales.data?.sales;
  const sr = trust.data?.settlementRequest ?? null;
  const step = sr
    ? `정산 요청됨(${sr.requestedBy?.roleLabel ?? ROLE_NAME.issuer} · ${formatDateTime(sr.requestedAt)}) — ${trust.data?.account.trustee ?? ROLE_NAME.trustee}의 확정을 기다립니다.`
    : "아직 정산 요청 전입니다.";
  return (
    <Card padding="lg">
      <CardHeader
        eyebrow="S9 · 정산"
        title="정산 요청 → 확정 — 원장 합계 → 배분"
        level={2}
        meta={<FlagBadge kind="mock" label="가상 매출 원장 · 모의 연동" />}
      />
      <div className="flex flex-col gap-3">
        <p className="m-0 text-sm text-fg-body">
          행사가 끝나면 {ROLE_NAME.issuer}이 정산을 요청(Maker)하고 {ROLE_NAME.trustee}가
          확정(Checker)합니다. 확정하면 서버가 회수재원을 배분 순서대로 계산해 기록하고, 이 화면에서{" "}
          {ROLE_NAME.operator}가 관객 분배 · 소각(체인)을 실행합니다.
        </p>
        {s && (
          <p className="m-0 text-sm text-fg">
            매출 원장: 배치 {s.batchesDone}/{s.batchesTotal} · 판매율{" "}
            {formatPercent(s.sellThrough.pct)} · 매출 합계 {formatWon(s.revenue.total)}
            {!s.complete && " — 가상 판매 배치가 모두 끝나야 정산을 요청할 수 있습니다."}
          </p>
        )}
        {trust.isSuccess && <p className="m-0 text-sm font-semibold text-fg">{step}</p>}
        <div className="flex flex-wrap items-center gap-2">
          {s && !s.complete && (
            <ButtonLink
              href="/operate/sales"
              size="sm"
              variant="secondary"
              iconEnd={<ArrowRight />}
            >
              매출 연동으로
            </ButtonLink>
          )}
          <ButtonLink href="/trust/settlement" size="sm" iconEnd={<ArrowRight />}>
            {role === "issuer" && !sr
              ? "정산 요청으로"
              : role === "trustee" && sr
                ? "정산 확정으로"
                : "정산 요청 · 확정 보기"}
          </ButtonLink>
        </div>
      </div>
    </Card>
  );
}

function SettledBody({ event, data }: { event: Event; data: SettlementResponse }) {
  const role = useSession((s) => s.user?.role);
  const distribute = useDistribute(event.id);
  const close = useCloseEvent(event.id);
  const [confirmBurn, setConfirmBurn] = useState(false);
  const [confirmDistribute, setConfirmDistribute] = useState(false);
  const distSecs = useElapsed(distribute.isPending);
  const burnSecs = useElapsed(close.isPending);
  const s = data.settlement;
  const d = data.distribution;
  const operator = role === "operator";
  const canDistribute = operator && event.status.code === "settled";
  const canBurn = operator && event.status.code === "distributed";
  const burn = burnOf(data.burn, data.supply);
  const preBurn = distribute.data?.preBurn ?? data.preBurn;

  const distributeButton = canDistribute ? (
    <Button
      variant="primary"
      size="sm"
      iconStart={<Coins />}
      loading={distribute.isPending}
      onClick={() => setConfirmDistribute(true)}
    >
      분배 실행
    </Button>
  ) : undefined;
  const burnButton = canBurn ? (
    <Button
      variant="danger"
      size="sm"
      iconStart={<Flame />}
      loading={close.isPending}
      onClick={() => setConfirmBurn(true)}
    >
      소각 실행
    </Button>
  ) : undefined;

  return (
    <div className="grid grid-cols-12 gap-5">
      <Card padding="lg" className="col-span-8">
        <SettlementSummary
          meta={
            <>
              <FlagBadge kind="virtual" />
              <FlagBadge kind="mock" label={s.notice} />
            </>
          }
          asOf={formatDateTime(s.createdAt)}
          ledger={ledgerRows(s)}
          ledgerMeta={
            <>
              <ZoneBadge
                zone={s.zone}
                {...(s.waterfall ? { structure: "tranche" as const } : {})}
              />
              <FlagBadge kind="mock" label="가상 매출 원장 · 예매처 · PG 모의 연동" />
            </>
          }
          allocation={allocationRows(s)}
          allocationMeta={
            <span className="text-xs text-fg-body">
              {s.waterfall ? "관객 선순위" : "투자자"} 수익률{" "}
              {formatPercent(s.investor.return.pct, { signed: true })} · 1주당{" "}
              {formatWon(s.investor.perUnitPayout, { style: "exact" })}
            </span>
          }
          payouts={
            d
              ? d.holders.map((h) => ({
                  holder: h.label,
                  wallet: h.wallet,
                  units: h.units,
                  amount: h.amount,
                  // 서명 없는 줄: 분배 요청이 도는 중이면 처리 중, 끝났는데 없으면 지급 못 함(다시 누르면 이어 한다)
                  status: h.signature
                    ? ("success" as const)
                    : distribute.isPending
                      ? ("pending" as const)
                      : ("failed" as const),
                  ...(h.signature ? { signature: h.signature } : {}),
                  ...(h.signature && h.explorerUrl ? { explorerUrl: h.explorerUrl } : {}),
                  source: d.source,
                }))
              : []
          }
          {...(d ? { distribution: { address: d.address, explorerUrl: d.explorerUrl } } : {})}
          {...(d ? { payoutTotal: d.totalAmount, dust: d.dust, perUnit: d.perUnitPayout } : {})}
          {...(preBurn ? { preBurn: txOf(preBurn, "분배 전 발행인 잔량 소각") } : {})}
          {...(d?.offChain
            ? {
                offChain: {
                  units: d.offChain.units,
                  amount: d.offChain.amount,
                  note: d.offChain.note,
                },
              }
            : {})}
          payoutsEmpty={
            event.status.code === "settled"
              ? "정산을 확정했습니다. 분배를 실행하면 보유자마다 지급 서명이 남습니다(devnet · 수십 초)."
              : "아직 분배 전입니다."
          }
          {...(distributeButton && !distribute.isPending
            ? { distributeAction: distributeButton }
            : {})}
          {...(burn ? { burn } : {})}
          burnEmpty={
            event.status.code === "distributed"
              ? "분배가 끝났습니다. 소각하면 남은 토큰을 모두 없애 공급량이 0 이 됩니다(Permanent Delegate)."
              : "아직 소각 전입니다. 분배가 끝나면 소각해 공급량을 0 으로 만듭니다."
          }
          {...(burnButton && !close.isPending ? { burnAction: burnButton } : {})}
        />
      </Card>
      <div className="col-span-4 flex flex-col gap-4">
        {s.waterfall && <WaterfallResultCard s={s} payments={d?.ledgerPayments ?? null} />}
        <Card padding="lg">
          <CardHeader eyebrow="CHECK · 대조" title="시뮬레이션과 대조" level={2} />
          {s.check.matchesSimulation ? (
            <p className="m-0 flex items-start gap-1.5 text-sm text-fg">
              <CheckCircle2 aria-hidden className="mt-0.5 size-4 shrink-0 text-success" />
              판매율 {formatPercent(s.check.simulationSellThrough.pct)} 시뮬레이션의 투자자 배분{" "}
              {formatWon(s.check.simulationInvestorPayout, { style: "exact" })}과 같습니다.
            </p>
          ) : (
            <Alert variant="warning" title="시뮬레이션과 다릅니다">
              <p className="m-0">
                판매율 {formatPercent(s.check.simulationSellThrough.pct)} 시뮬레이션의 투자자 배분은{" "}
                {formatWon(s.check.simulationInvestorPayout, { style: "exact" })}입니다. 원장을
                확인해 주세요.
              </p>
            </Alert>
          )}
        </Card>
        {distribute.isPending && <ChainPendingCard title="분배" seconds={distSecs} />}
        {distribute.isError && (
          <ChainWriteError
            error={distribute.error}
            onRetry={() => distribute.mutate(false)}
            onReplay={() => distribute.mutate(true)}
            retrying={distribute.isPending}
          />
        )}
        {distribute.data && (
          <ChainTxCard
            title={
              distribute.data.chain.operation === "burn" ? "발행인 잔량 소각(분배 전)" : "분배 열기"
            }
            result={distribute.data.chain}
          />
        )}
        {close.isPending && <ChainPendingCard title="소각" seconds={burnSecs} />}
        {close.isError && (
          <ChainWriteError
            error={close.error}
            onRetry={() => close.mutate(false)}
            onReplay={() => close.mutate(true)}
            retrying={close.isPending}
          />
        )}
        {close.data && !close.data.chain.ok && (
          <ChainTxCard title="소각" result={close.data.chain} />
        )}
        {data.burn && !burn && <ChainTxCard title="소각" result={data.burn} />}
        {data.supply && (
          <Card padding="lg">
            <CardHeader eyebrow="SUPPLY · 체인" title="공급량" level={2} />
            <p className="m-0 text-h2 font-bold tabular-nums text-fg">
              {data.supply.supply}
              <span className="ml-1 text-md font-semibold text-fg-body">주</span>
            </p>
            <p className="m-0 mt-1 flex flex-wrap items-center gap-2 text-xs text-fg-muted">
              {data.supply.source === "replay" && <FlagBadge kind="pre-executed" />}
              체인에서 다시 읽은 값
              <ExplorerLink href={data.supply.explorerUrl}>탐색기에서 mint 보기</ExplorerLink>
            </p>
          </Card>
        )}
        {event.status.code === "closed" && (
          <Alert variant="success" title="소각 · 종료">
            <p className="m-0">
              정산 → 분배 → 소각이 끝났습니다. 데모 리셋으로 처음(S1)부터 다시 돌릴 수 있습니다.
            </p>
          </Alert>
        )}
      </div>
      {/* design.md 12.7 — 분배 · 소각은 devnet 에 남아 되돌릴 수 없으니 둘 다 확인 창을 거친다 */}
      <ConfirmDialog
        open={confirmDistribute}
        onClose={() => setConfirmDistribute(false)}
        tone="danger"
        title="분배를 실행할까요?"
        description="먼저 발행인 지갑에 남은 배정분을 소각하고, 체인 위 보유자에게 1주당 배분액을 가상 원화(vKRW)로 지급합니다. Solana devnet 에 기록되어 되돌릴 수 없습니다."
        confirmLabel="분배 실행"
        onConfirm={() => {
          setConfirmDistribute(false);
          distribute.mutate(false);
        }}
      />
      <ConfirmDialog
        open={confirmBurn}
        onClose={() => setConfirmBurn(false)}
        tone="danger"
        title="남은 토큰을 모두 소각할까요?"
        description="Permanent Delegate 로 보유자 서명 없이 전량을 소각합니다. 체인(devnet)에서 되돌릴 수 없고, 끝나면 공급량이 0 이 됩니다."
        confirmLabel="소각 실행"
        onConfirm={() => {
          setConfirmBurn(false);
          close.mutate(false);
        }}
      />
    </div>
  );
}

/**
 * 덱 v7(§0.9) 워터폴 결과 — 누가 얼마를 어떤 수단으로 받는가. 관객 선순위만 체인 위 분배(서명), 금융사 후순위 ·
 * 운영사 성과보수 · 부산 축제기금은 계좌부 · 신탁 지급 기록(모의). 순서: 발행인 잔량 소각 → 분배 → 전량 소각.
 */
function WaterfallResultCard({ s, payments }: { s: Settlement; payments: LedgerPayment[] | null }) {
  const w = s.waterfall;
  if (!w) return null;
  const statusOf = (key: string) => payments?.find((p) => p.key === key)?.status.label;
  const lines: {
    key: string;
    tone: Extract<SeriesKey, "fan" | "fin" | "ops" | "city">;
    who: string;
    holder: string;
    amount: number;
    ret?: string;
    channel: string;
    status?: string;
  }[] = [
    {
      key: "senior",
      tone: "fan",
      who: w.senior.label,
      holder: `${formatShares(w.senior.units, "short")} 보유자`,
      amount: w.senior.payout,
      ret: formatPercent(w.senior.return.pct, { signed: true }),
      channel: w.senior.channel.label,
    },
    {
      key: "junior",
      tone: "fin",
      who: w.junior.label,
      holder: w.junior.holder,
      amount: w.junior.payout,
      ret: formatPercent(w.junior.return.pct, { signed: true }),
      channel: w.junior.channel.label,
      ...(statusOf("junior") ? { status: statusOf("junior") } : {}),
    },
    {
      key: "operator",
      tone: "ops",
      who: w.operator.label,
      holder: w.operator.holder,
      amount: w.operator.amount,
      channel: w.operator.channel.label,
      ...(statusOf("operator") ? { status: statusOf("operator") } : {}),
    },
    {
      key: "city",
      tone: "city",
      who: w.city.label,
      holder: w.city.holder,
      amount: w.city.total,
      channel: w.city.channel.label,
      ...(statusOf("city") ? { status: statusOf("city") } : {}),
    },
  ];
  return (
    <Card padding="lg">
      <CardHeader eyebrow="WATERFALL · 정산" title="워터폴 결과 — 누가 받나" level={2} />
      <WaterfallBar
        segments={waterfallSegments(w.steps)}
        revenue={w.recoveryPool}
        cost={w.capex}
        shortfall={w.unrecovered}
        extras={[{ label: "부산시 브랜드 로열티(워터폴 앞 공제 · 별도)", amount: w.royalty }]}
        meta={<FlagBadge kind="virtual" label="가상 매출 원장" />}
      />
      <ul className="m-0 mt-4 flex list-none flex-col gap-3 border-t border-line p-0 pt-4">
        {lines.map((l) => (
          <li key={l.key} className="flex flex-col gap-0.5">
            <span className="flex items-center justify-between gap-2 text-sm">
              <span className="flex items-center gap-2 font-semibold text-fg">
                <SeriesDot series={l.tone} />
                {l.who}
              </span>
              <span className="font-bold tabular-nums text-fg">
                {formatWon(l.amount, { style: "exact" })}
              </span>
            </span>
            <span className="pl-4.5 text-xs text-fg-body">
              {l.holder}
              {l.ret ? ` · 수익률 ${l.ret}` : ""}
            </span>
            <span className="flex flex-wrap items-center gap-1.5 pl-4.5 text-xs text-fg-body">
              {l.key === "senior" ? (
                <FlagBadge kind="virtual" label={l.channel} />
              ) : (
                <FlagBadge kind="mock" label={l.channel} />
              )}
              {l.status && <span>{l.status}</span>}
            </span>
          </li>
        ))}
      </ul>
      <p className="m-0 mt-3 text-xs text-fg-body">
        {w.city.note} · 수익률은 축제 1회차 정산 기준 · 연환산 아님.
      </p>
      <p className="m-0 mt-1 text-xs font-semibold text-fg">
        순서: 발행인 잔량 소각 → 관객 선순위 분배(체인) → 전량 소각
      </p>
      {w.nextRound && (
        <p className="m-0 mt-1 text-xs text-fg-body">
          다음 회차 {w.nextRound.label} — {w.nextRound.eligibility}(표시만)
        </p>
      )}
    </Card>
  );
}

function SettlementBody({ event }: { event: Event }) {
  const settled = statusRank(event.status.code) >= statusRank("settled");
  const q = useSettlement(event.id, settled);
  if (!settled) return <SettleCard event={event} />;
  if (q.isPending) return <Skeleton className="h-96" />;
  if (q.isError) return <LoadError what="정산" error={q.error} retry={() => q.refetch()} />;
  if (!q.data) return <SettleCard event={event} />;
  return <SettledBody event={event} data={q.data} />;
}

/** 운영 — 정산 · 분배(S9). docs/api.md §5.7 */
export function SettlementPage() {
  const { list, detail, event } = useCurrentEvent();
  const locked = event && statusRank(event.status.code) < statusRank("operating");
  return (
    <ConsolePage
      header={
        <AppHeader
          variant="console"
          title="정산 · 분배"
          subtitle={
            event ? (
              <span className="inline-flex items-center gap-2">
                {event.code} · {event.name} <StatusBadge status={event.status} />
              </span>
            ) : undefined
          }
          actions={
            <>
              <EventPicker />
              <FlagBadge kind="virtual" />
            </>
          }
        />
      }
    >
      {list.isError ? (
        <LoadError what="종목 목록" error={list.error} retry={() => list.refetch()} />
      ) : detail.isError ? (
        <LoadError what="종목" error={detail.error} retry={() => detail.refetch()} />
      ) : !event ? (
        <Skeleton className="h-96" />
      ) : locked ? (
        <EmptyState
          icon={<Lock />}
          title="매출 연동(가상 판매) 뒤에 열립니다"
          description={`지금 상태는 "${event.status.label}"입니다. 발행 뒤 가상 판매 배치를 모두 돌리면 정산합니다.`}
          action={<ButtonLink href="/operate/sales">매출 연동으로</ButtonLink>}
        />
      ) : (
        <SettlementBody key={event.id} event={event} />
      )}
    </ConsolePage>
  );
}
