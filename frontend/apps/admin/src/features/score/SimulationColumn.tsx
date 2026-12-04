import {
  Alert,
  Badge,
  Card,
  CardHeader,
  formatPercent,
  formatWon,
  type Marker,
  Skeleton,
  Slider,
  StatTile,
  Table,
  TBody,
  TD,
  TH,
  THead,
  TR,
} from "@bustar/ui";
import { AlertOctagon } from "lucide-react";
import { useState } from "react";
import { useSimulation } from "../../api/queries/events";
import type { SimRow, Simulation } from "../../api/types";
import { formatTableNumber, splitUnit } from "../../lib/format";
import { LoadError, thresholdText, zoneView } from "./view";

const EOK = 100_000_000;

/** 행의 판매율 글자(서버 pct) */
const rowPct = (r: SimRow | undefined) => (r ? formatPercent(r.sellThrough.pct) : "");

/** 서버 기준선 행(markers)을 슬라이더 눈금으로 — 값은 행 번호(슬라이더가 행을 한 칸씩 움직인다) */
function markersOf(rows: SimRow[]): Marker[] {
  const out: Marker[] = [];
  rows.forEach((r, i) => {
    if (r.markers.includes("lossStart")) {
      out.push({
        value: i,
        label: "원금 손실 시작",
        tone: "danger",
        valueLabel: `${rowPct(r)} 미만`,
      });
    }
    if (r.markers.includes("breakEven")) {
      out.push({ value: i, label: "손익분기", tone: "warning", valueLabel: rowPct(r) });
    }
    if (r.markers.includes("base")) {
      out.push({ value: i, label: "기본 가정", tone: "neutral", valueLabel: rowPct(r) });
    }
  });
  return out;
}

function SimulationCard({
  sim,
  inputVersion,
  comparing,
}: {
  sim: Simulation;
  inputVersion: number;
  comparing: boolean;
}) {
  const rows = sim.rows;
  const baseIndex = Math.max(
    0,
    rows.findIndex((r) => r.markers.includes("base")),
  );
  const [picked, setPicked] = useState<number | null>(null);
  const index = Math.min(picked ?? baseIndex, rows.length - 1);
  const row = rows[index];
  if (!row) return null;
  const view = zoneView[row.zone];
  const ret = splitUnit(formatPercent(row.investorReturn.pct, { signed: true }));
  return (
    <Card padding="lg">
      <CardHeader
        title="판매율 시뮬레이션"
        meta={`투자자 기준 · 저장된 입력 v${inputVersion}`}
        level={2}
      />
      {comparing && (
        <p className="m-0 mb-3 text-xs text-fg-body">
          보강 비교 중입니다 — 슬라이더와 민감도 표는 저장된 입력 기준이고, 확정하면 보강이
          반영됩니다.
        </p>
      )}
      <Slider
        label="티켓 판매율"
        value={index}
        min={0}
        max={rows.length - 1}
        step={1}
        onValueChange={setPicked}
        format={(i) => rowPct(rows[i])}
        getValueText={(i) => {
          const r = rows[i];
          if (!r) return "";
          return `${rowPct(r)}, ${zoneView[r.zone].label}, 투자자 수익률 ${formatPercent(r.investorReturn.pct, { signed: true })}`;
        }}
        markers={markersOf(rows)}
        status={
          <Badge tone={view.tone} size="md" icon={view.icon}>
            {view.label}
          </Badge>
        }
      />
      <div className="mt-4 grid grid-cols-3 gap-2">
        <StatTile label="투자자 수익률" value={ret.value} unit={ret.unit} sub="이 판매율에서" />
        <StatTile
          label="손익분기 판매율"
          {...(sim.breakEven.exists
            ? splitUnit(thresholdText(sim.breakEven))
            : { value: "—", sub: sim.breakEven.note })}
        />
        <StatTile
          label="원금 손실 시작"
          tone="risk"
          {...(sim.lossStart.exists
            ? { ...splitUnit(thresholdText(sim.lossStart)), unit: "% 미만" }
            : { value: "—", sub: sim.lossStart.note })}
        />
      </div>
      <dl className="m-0 mt-3 grid grid-cols-3 gap-2 text-xs">
        <div>
          <dt className="text-fg-muted">영업손익</dt>
          <dd className="m-0 font-semibold tabular-nums text-fg">
            {formatWon(row.operatingProfit, { signed: true })}
          </dd>
        </div>
        <div>
          <dt className="text-fg-muted">후순위 흡수</dt>
          <dd className="m-0 font-semibold tabular-nums text-fg">
            {formatWon(row.subordinatedAbsorbed)}
          </dd>
        </div>
        <div>
          <dt className="text-fg-muted">투자자 손익</dt>
          <dd className="m-0 font-semibold tabular-nums text-fg">
            {formatWon(row.investorProfit, { signed: true })}
          </dd>
        </div>
      </dl>
      {sim.fundingGap !== 0 && (
        <Alert variant="warning" title="조달 합계가 사업비와 맞지 않습니다" className="mt-4">
          <p>
            사업비 {formatWon(sim.projectCost)} · 조달 합계 {formatWon(sim.fundingTotal)}(차이{" "}
            {formatWon(sim.fundingGap, { signed: true })})
          </p>
        </Alert>
      )}
    </Card>
  );
}

function SensitivityCard({ sim }: { sim: Simulation }) {
  return (
    <Card padding="lg">
      <Table caption="판매율 민감도 · 투자자 기준" density="compact">
        <THead>
          <tr>
            <TH>판매율</TH>
            <TH numeric>총매출(억 원)</TH>
            <TH numeric>영업손익(억 원)</TH>
            <TH numeric>투자자 수익률</TH>
          </tr>
        </THead>
        <TBody>
          {sim.sensitivity.map((r) => {
            const isBase = r.markers.includes("base");
            return (
              <TR key={r.sellThrough.bp} selected={isBase}>
                <TD strong>
                  {rowPct(r)}
                  {isBase && (
                    <span className="ml-1 text-xs font-medium text-accent-text">기본</span>
                  )}
                </TD>
                <TD numeric>{formatTableNumber(r.totalRevenue / EOK)}</TD>
                <TD numeric>{formatTableNumber(r.operatingProfit / EOK, { signed: true })}</TD>
                <TD numeric>
                  <span className="inline-flex items-center justify-end gap-1.5">
                    {r.zone === "loss" && (
                      <Badge tone="danger" icon={<AlertOctagon />}>
                        원금 손실
                      </Badge>
                    )}
                    <span className="font-semibold text-fg">
                      {formatPercent(r.investorReturn.pct, { signed: true, fixed: true })}
                    </span>
                  </span>
                  {r.zone === "absorbed" && (
                    <span className="block text-2xs text-fg-muted">후순위 흡수</span>
                  )}
                </TD>
              </TR>
            );
          })}
        </TBody>
      </Table>
      <ul className="m-0 mt-3 flex list-none flex-col gap-0.5 p-0 text-xs text-fg-muted">
        {sim.assumptions.map((a) => (
          <li key={a}>{a}</li>
        ))}
      </ul>
    </Card>
  );
}

/** 오른쪽 5단: 판매율 슬라이더(서버 일괄 응답 rows + markers) · 민감도 표 */
export function SimulationColumn({ eventId, comparing }: { eventId: string; comparing: boolean }) {
  const q = useSimulation(eventId);
  return (
    <div className="col-span-5 flex flex-col gap-5">
      {q.isPending ? (
        <Card padding="lg">
          <div aria-hidden className="flex flex-col gap-3">
            <Skeleton className="h-6 w-40" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-20 w-full" />
          </div>
          <span className="sr-only" role="status">
            판매율 시뮬레이션을 불러오는 중
          </span>
        </Card>
      ) : q.isError ? (
        <LoadError what="판매율 시뮬레이션" error={q.error} retry={() => q.refetch()} />
      ) : (
        <>
          <SimulationCard
            // 입력이 바뀌면(확정 · 수정) 슬라이더를 새 기본 판매율로
            key={q.data.inputVersion}
            sim={q.data.simulation}
            inputVersion={q.data.inputVersion}
            comparing={comparing}
          />
          <SensitivityCard sim={q.data.simulation} />
        </>
      )}
    </div>
  );
}
