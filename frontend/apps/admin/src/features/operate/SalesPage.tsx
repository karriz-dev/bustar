import {
  Alert,
  AppHeader,
  Button,
  ButtonLink,
  Card,
  CardHeader,
  EmptyState,
  FlagBadge,
  formatCount,
  formatPercent,
  formatWon,
  type Marker,
  SellThroughChart,
  Skeleton,
  StatTile,
  Table,
  TBody,
  TD,
  TH,
  THead,
  TR,
  ZoneBadge,
} from "@bustar/ui";
import { ArrowRight, Lock, PlayCircle } from "lucide-react";
import { errorMessage } from "../../api/client";
import { useSales, useSalesBatch } from "../../api/queries/sales";
import type { Event, Sales, Threshold } from "../../api/types";
import { formatDateTime, splitUnit } from "../../lib/format";
import { statusRank } from "../../lib/permissions";
import { useSession } from "../../stores/session";
import { LoadError, StatusBadge, thresholdText } from "../score/view";
import { ConsolePage } from "../shell/ConsoleShell";
import { EventPicker, useCurrentEvent } from "../shell/currentEvent";
import { SwitchAccountButton } from "../shell/SwitchAccount";

/*
 * 매출 연동 · 판매율 공시(S8) — docs/api.md §5.6. 예매처 · PG 연동은 모의: 운영자가 "가상 판매 배치"를 돌리면
 * 백엔드가 정해진 일정대로 매출 원장에 줄을 넣고, 판매율 · 구간 · 기준선(BRF-27: 손익분기 65.1% · 관객 손실 시작 42.8%)을 원장 · 승인된 채점 기록에서 준다.
 * 화면은 받은 값만 그린다(점을 만들거나 보간하지 않는다).
 */

const SALES_STATES = ["issued", "subscription", "operating"] as const;

/** 서버 기준선 → 그림의 선(값 · 글자 모두 서버 값) */
/** 축 글자 — 서버 배치 이름의 괄호 안(예: "1차 예매(D-45)" → "D-45"). 없으면 이름 그대로 */
export function shortLabel(label: string): string {
  const m = /\(([^()]+)\)\s*$/.exec(label);
  return m?.[1] ?? label;
}

export function salesMarkers(s: Pick<Sales, "breakEven" | "lossStart">): Marker[] {
  const out: Marker[] = [];
  const line = (t: Threshold, label: string, tone: Marker["tone"]) => {
    if (t.exists)
      out.push({
        value: t.sellThrough.pct,
        label,
        tone,
        valueLabel: formatPercent(t.sellThrough.pct),
      });
  };
  line(s.lossStart, "원금 손실 시작", "danger");
  line(s.breakEven, "손익분기", "warning");
  return out;
}

function SalesBody({ event }: { event: Event }) {
  const role = useSession((s) => s.user?.role);
  const sales = useSales(event.id);
  const batch = useSalesBatch(event.id);
  const canRun =
    role === "operator" && (SALES_STATES as readonly string[]).includes(event.status.code);

  if (sales.isPending) return <Skeleton className="h-96" />;
  if (sales.isError)
    return <LoadError what="판매율" error={sales.error} retry={() => sales.refetch()} />;
  const { sales: s, ledger } = sales.data;
  const now = splitUnit(formatPercent(s.sellThrough.pct));

  return (
    <div className="flex flex-col gap-5">
      <Card padding="lg">
        <CardHeader
          eyebrow="S8 · 매출 연동"
          title="가상 판매 배치"
          level={2}
          meta={<FlagBadge kind="mock" label={s.notice} />}
          action={
            canRun && !s.complete ? (
              <Button
                variant="primary"
                size="sm"
                iconStart={<PlayCircle />}
                loading={batch.isPending}
                onClick={() => batch.mutate(1)}
              >
                {s.nextBatch ? `가상 판매 배치 — ${s.nextBatch.label}` : "가상 판매 배치"}
              </Button>
            ) : undefined
          }
        />
        <p className="m-0 text-sm text-fg-body">
          예매처 · PG 매출 연동은 모의입니다. 배치를 한 번 돌릴 때마다 정해진 일정대로 매출 원장에
          줄이 쌓이고, 판매율은 원장에서 계산됩니다(배치 {s.batchesDone}/{s.batchesTotal}
          {s.complete ? " · 모두 끝남" : ""}).
          {!canRun && !s.complete && " 배치는 플랫폼 운영자가 돌립니다."}
        </p>
        {role !== "operator" && !s.complete && (
          <div className="mt-3">
            <SwitchAccountButton username="operator" label="플랫폼 운영자로 바꿔 이어 하기" />
          </div>
        )}
        {batch.isError && (
          <div className="mt-3">
            <Alert variant="danger" title="배치를 돌리지 못했습니다" live>
              <p className="m-0">{errorMessage(batch.error)}</p>
            </Alert>
          </div>
        )}
        {batch.data && batch.data.added.length > 0 && (
          <p className="m-0 mt-3 text-sm text-fg" role="status">
            {batch.data.added.map((a) => a.label).join(" · ")} 반영 — 원장{" "}
            {batch.data.added.reduce((n, a) => n + a.entries.length, 0)}줄 추가
          </p>
        )}
        {s.complete && (
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <ButtonLink href="/operate/settlement" variant="primary" iconEnd={<ArrowRight />}>
              정산 · 분배로
            </ButtonLink>
            <span className="text-xs text-fg-muted">배치가 모두 끝나야 정산할 수 있습니다.</span>
          </div>
        )}
      </Card>

      <div className="grid grid-cols-12 gap-5">
        <Card padding="lg" className="col-span-8">
          <SellThroughChart
            title={`${s.product?.label ?? "티켓"} 판매율 — 백오피스 공시`}
            points={s.history.map((h) => ({
              label: h.label,
              shortLabel: shortLabel(h.label),
              value: h.sellThrough.pct,
            }))}
            markers={salesMarkers(s)}
            current={formatPercent(s.sellThrough.pct)}
            status={
              <ZoneBadge zone={s.zone} {...(s.festival ? { structure: "tranche" as const } : {})} />
            }
            meta={
              <>
                <FlagBadge kind="virtual" label="가상 예매 데이터" />
                <FlagBadge kind="mock" label="예매처 · 모의 연동" />
              </>
            }
            footnote={
              <>
                {formatCount(s.ticketsSold, "장")} / {formatCount(s.ticketCapacity, "장")} · 기본
                판매율 가정 {formatPercent(s.baseSellThrough.pct)}
                {s.asOf && ` · 기준 ${formatDateTime(s.asOf)}`}
              </>
            }
          />
        </Card>
        <div className="col-span-4 flex flex-col gap-3">
          <StatTile
            label="지금 판매율"
            value={now.value}
            unit={now.unit}
            sub={`${formatCount(s.ticketsSold, "장")} 판매`}
          />
          <StatTile
            tone="risk"
            label="손익분기 판매율"
            value={splitUnit(thresholdText(s.breakEven)).value}
            unit={splitUnit(thresholdText(s.breakEven)).unit}
            sub="승인된 신고서의 값 · 이 아래면 이익 분배 없음"
          />
          {/* design.md 12.6 — 위험 칸 둘(손익분기 · 원금 손실 시작)을 같은 크기로 나란히 */}
          <StatTile
            tone="risk"
            label="원금 손실 시작"
            {...(s.lossStart.exists
              ? { ...splitUnit(thresholdText(s.lossStart)), unit: "% 미만" }
              : { value: "—" })}
            sub={
              s.lossStart.exists
                ? s.festival
                  ? "승인된 신고서의 값 · 금융사 후순위 소진 뒤 관객 원금 손실"
                  : "승인된 신고서의 값 · 후순위 소진 뒤 원금 손실"
                : s.lossStart.note
            }
          />
          <StatTile
            label="매출 합계(원장)"
            value={splitUnit(formatWon(s.revenue.total, { style: "exact" })).value}
            unit={splitUnit(formatWon(s.revenue.total, { style: "exact" })).unit}
            sub={
              s.festival
                ? `업그레이드권 ${formatWon(s.revenue.ticket)} · 확장 존 F&B · MD ${formatWon(s.revenue.fnbMd)} · 회수재원 ${formatWon(s.festival.recoveryPool)}`
                : `티켓 ${formatWon(s.revenue.ticket)} · 협찬 ${formatWon(s.revenue.sponsor)} · F&B · MD ${formatWon(s.revenue.fnbMd)}`
            }
          />
        </div>
      </div>

      <Card padding="lg">
        <CardHeader
          eyebrow="LEDGER · 원장"
          title="매출 원장(덧붙이기만)"
          level={2}
          meta={`${ledger.length}줄`}
        />
        {ledger.length === 0 ? (
          <p className="m-0 text-sm text-fg-muted">
            아직 원장이 비어 있습니다. 가상 판매 배치를 돌리면 줄이 쌓입니다.
          </p>
        ) : (
          <Table caption="매출 원장" captionHidden density="compact">
            <THead>
              <TR>
                <TH>배치</TH>
                <TH>항목</TH>
                <TH>채널</TH>
                <TH numeric>수량</TH>
                <TH numeric>금액(원)</TH>
                <TH>기록 시각</TH>
              </TR>
            </THead>
            <TBody>
              {ledger.map((l) => (
                <TR key={`${l.batchNo}-${l.entryNo}`}>
                  <TD numeric>{l.batchNo}</TD>
                  <TD>{l.label}</TD>
                  <TD>{l.channel.label}</TD>
                  <TD numeric>{l.quantity > 0 ? formatCount(l.quantity, "장") : "—"}</TD>
                  <TD numeric>{formatWon(l.amount, { style: "exact", unit: false })}</TD>
                  <TD className="whitespace-nowrap tabular-nums">{formatDateTime(l.createdAt)}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
        )}
      </Card>
    </div>
  );
}

/** 운영 — 매출 연동(S8). docs/api.md §5.6 */
export function SalesPage() {
  const { list, detail, event } = useCurrentEvent();
  const locked = event && statusRank(event.status.code) < statusRank("issued");
  return (
    <ConsolePage
      header={
        <AppHeader
          variant="console"
          title="매출 연동"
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
          title="STAR Launch 발행 뒤에 열립니다"
          description={`지금 상태는 "${event.status.label}"입니다. 승인 → 발행(mint)을 마치면 가상 판매 배치로 판매율을 공시합니다.`}
          action={<ButtonLink href="/issue/launch">STAR Launch 로</ButtonLink>}
        />
      ) : (
        <SalesBody key={event.id} event={event} />
      )}
    </ConsolePage>
  );
}
