import {
  AppHeader,
  Card,
  CardHeader,
  FlagBadge,
  formatCount,
  formatPercent,
  formatWon,
  type Marker,
  SellThroughChart,
  Skeleton,
  ZoneBadge,
} from "@bustar/ui";
import { usePublicEvent } from "../../api/queries/approval";
import type {
  Event,
  PublicEvent,
  PublicMetrics,
  PublicSales,
  PublicSettlement,
} from "../../api/types";
import { formatDateTime } from "../../lib/format";
import { DisclosedMetrics } from "../approval/DisclosedMetrics";
import { LoadError, StatusBadge } from "../score/view";
import { ConsolePage } from "../shell/ConsoleShell";
import { EventPicker, useCurrentEvent } from "../shell/currentEvent";
import { shortLabel } from "./SalesPage";

/*
 * 공시 — 투자자 앱(공개 페이지)에 지금 실린 것: 투자 정보(metrics, D-24) · 판매율(sales) · 정산 보고(settlement).
 * GET /public/events/{code}(docs/api.md §5.1) 그대로. 점수 · 등급은 공개판에 없다(D-25).
 */

/**
 * 공시 판매율 그림의 기준선 — 손익분기는 공개 sales.breakEven, 원금 손실 시작은 같은 공개 응답의 metrics.lossStart(승인 뒤 공시값).
 * 손실 정보를 수익보다 약하게 두지 않는다(design.md 9) — 두 선을 같이 그린다. 값 · 글자는 모두 서버 값.
 */
function publicMarkers(sales: PublicSales, metrics: PublicMetrics): Marker[] {
  const out: Marker[] = [];
  if (metrics.disclosed && metrics.lossStart.exists)
    out.push({
      value: metrics.lossStart.sellThrough.pct,
      label: "원금 손실 시작",
      tone: "danger",
      valueLabel: formatPercent(metrics.lossStart.sellThrough.pct),
    });
  if (sales.breakEven.exists)
    out.push({
      value: sales.breakEven.sellThrough.pct,
      label: "손익분기",
      tone: "warning",
      valueLabel: formatPercent(sales.breakEven.sellThrough.pct),
    });
  return out;
}

function PublicSalesCard({ pub }: { pub: PublicEvent }) {
  const sales = pub.sales;
  return (
    <Card padding="lg">
      <CardHeader eyebrow="S8 · 공시" title="판매율 공시" level={2} />
      {!sales ? (
        <p className="m-0 text-sm text-fg-muted">
          아직 판매율 공시가 없습니다. 승인 · 발행 뒤 가상 판매 배치를 돌리면 여기에 쌓입니다.
        </p>
      ) : (
        <SellThroughChart
          title={`${sales.product?.label ?? "티켓"} 판매율`}
          points={sales.history.map((h) => ({
            label: h.label,
            shortLabel: shortLabel(h.label),
            value: h.sellThrough.pct,
          }))}
          markers={publicMarkers(sales, pub.metrics)}
          {...(pub.metrics.disclosed ? {} : { markersWithheld: pub.metrics.notice || true })}
          current={formatPercent(sales.sellThrough.pct)}
          meta={<FlagBadge kind="virtual" label={sales.notice || "가상 예매 데이터 · 모의 연동"} />}
          footnote={
            <>
              {formatCount(sales.ticketsSold, "장")} / {formatCount(sales.ticketCapacity, "장")}
              {sales.product?.code === "upgrade_pass"
                ? ""
                : ` · 협찬 확정 ${formatWon(sales.sponsor.confirmed)}`}
              {sales.asOf && ` · 기준 ${formatDateTime(sales.asOf)}`}
            </>
          }
        />
      )}
    </Card>
  );
}

function PublicSettlementCard({
  settlement: s,
}: {
  settlement: PublicSettlement | null | undefined;
}) {
  return (
    <Card padding="lg">
      <CardHeader
        eyebrow="S9 · 공시"
        title="정산 보고"
        level={2}
        meta={s ? formatDateTime(s.createdAt) : undefined}
      />
      {/* 정산 금액은 정확한 금액(design.md 4.5) — 4.6억처럼 줄이면 4억 5,680만이 흐려진다 */}
      {!s ? (
        <p className="m-0 text-sm text-fg-muted">정산 뒤에 정산 보고가 공시됩니다.</p>
      ) : (
        <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5 text-sm">
          <dt className="text-fg-muted">매출 합계</dt>
          <dd className="m-0 tabular-nums text-fg">
            {formatWon(s.revenue.total, { style: "exact" })}
          </dd>
          <dt className="text-fg-muted">사업비</dt>
          <dd className="m-0 tabular-nums text-fg">
            {formatWon(s.projectCost, { style: "exact" })}
          </dd>
          <dt className="text-fg-muted">영업이익</dt>
          <dd className="m-0 tabular-nums text-fg">
            {formatWon(s.operatingProfit, { style: "exact", signed: true })}
          </dd>
          <dt className="text-fg-muted">투자자 배분</dt>
          <dd className="m-0 tabular-nums text-fg">
            {formatWon(s.investor.payout, { style: "exact" })} · 수익률{" "}
            {formatPercent(s.investor.return.pct, { signed: true })} · 1주당{" "}
            {formatWon(s.investor.perUnitPayout, { style: "exact" })}
          </dd>
          <dt className="text-fg-muted">구간</dt>
          <dd className="m-0 text-fg">
            <ZoneBadge zone={s.zone} />
          </dd>
          <dt className="sr-only">고지</dt>
          <dd className="col-span-2 m-0 pt-1 text-xs text-fg-muted">{s.notice}</dd>
        </dl>
      )}
    </Card>
  );
}

function DisclosureBody({ event }: { event: Event }) {
  const pub = usePublicEvent(event.code);
  return (
    <div className="grid grid-cols-12 gap-5">
      <div className="col-span-7 flex flex-col gap-5">
        {pub.isPending ? (
          <Skeleton className="h-64" />
        ) : pub.isError ? (
          <LoadError what="공개 종목" error={pub.error} retry={() => pub.refetch()} />
        ) : (
          <>
            <PublicSalesCard pub={pub.data} />
            <PublicSettlementCard settlement={pub.data.settlement} />
          </>
        )}
      </div>
      <div className="col-span-5">
        <DisclosedMetrics event={event} />
      </div>
    </div>
  );
}

/** 운영 — 공시. 투자자 앱에 실린 값 그대로 */
export function DisclosurePage() {
  const { list, detail, event } = useCurrentEvent();
  return (
    <ConsolePage
      header={
        <AppHeader
          variant="console"
          title="공시"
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
      ) : (
        <DisclosureBody key={event.id} event={event} />
      )}
    </ConsolePage>
  );
}
