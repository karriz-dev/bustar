import {
  Alert,
  Button,
  Card,
  CardHeader,
  ConfirmDialog,
  cx,
  FlagBadge,
  formatEok,
  formatPercent,
  formatSignedPercent,
  formatWon,
  IssueGateCard,
  SensitivityTable,
  Skeleton,
  Slider,
  StatTile,
  Table,
  TBody,
  TD,
  TH,
  THead,
  TR,
  TrancheBar,
  WaterfallBar,
  ZoneBadge,
} from "@bustar/ui";
import { CheckCheck } from "lucide-react";
import { useState } from "react";
import { ApiError, errorMessage } from "../../api/client";
import { usePresets, useSimulation, useStructure } from "../../api/queries/events";
import type { Event, PresetCode, Role, SimRow, Simulation } from "../../api/types";
import { canDo, roleCan, statusRank } from "../../lib/permissions";
import { useToasts } from "../../stores/toast";
import { segmentsOfRow, sensitivityRows } from "../festival/adapters";
import { LoadError } from "./view";

/*
 * 덱 v7 11 · 12장 — 축제 종목(BRF-27)의 STAR Score 시뮬레이터. 보강 토글(72 → 78) 대신 프리셋 전환:
 *   발행 게이트(GET /events/{id}/presets — 기본 → 발행 적합 65.1% / 보수 → 발행하지 않음 91.1%, 기준 80%)
 *   → 판매율 슬라이더(GET /simulation?preset= — 서버 행) · 워터폴 · 관객 · 금융사 · 부산시 환원
 *   → 민감도 표 · 사업비 내역 · 조달(관객 선순위 · 금융사 후순위).
 * 숫자 · 판정은 모두 서버 값. 화면은 다시 계산하지 않는다.
 */

export const PRESET_CODES: PresetCode[] = ["base", "conservative", "optimistic"];

export function isPresetCode(v: string | undefined | null): v is PresetCode {
  return v === "base" || v === "conservative" || v === "optimistic";
}

/** 발행 게이트 줄(덱 12장) + 프리셋 고르기 */
export function GateSection({
  event,
  preset,
  onPreset,
}: {
  event: Event;
  preset: PresetCode;
  onPreset: (p: PresetCode) => void;
}) {
  const q = usePresets(event.id);
  return (
    <Card className="col-span-12" padding="lg">
      <CardHeader
        eyebrow="STAR Score 발행 게이트"
        title="이 라인업이면 증권이 되는가"
        level={2}
        meta="손익분기 판매율이 80% 이하일 때만 발행 · 저장 안 한 계산"
      />
      {q.isPending ? (
        <div aria-hidden className="grid grid-cols-3 gap-4">
          <Skeleton className="h-44" />
          <Skeleton className="h-44" />
          <Skeleton className="h-44" />
        </div>
      ) : q.isError ? (
        <LoadError what="프리셋 · 발행 게이트" error={q.error} retry={() => q.refetch()} />
      ) : (
        <>
          <fieldset className="m-0 mb-4 flex flex-wrap items-center gap-2 border-0 p-0">
            <legend className="sr-only">시나리오 고르기</legend>
            <span className="mr-1 text-sm font-semibold text-fg">시나리오</span>
            {q.data.presets.map((p) => {
              const on = p.code === preset;
              return (
                <Button
                  key={p.code}
                  size="sm"
                  variant={on ? "primary" : "secondary"}
                  aria-pressed={on}
                  onClick={() => isPresetCode(p.code) && onPreset(p.code)}
                >
                  {p.label}
                  {q.data.current === p.code ? " · 저장된 입력" : ""}
                </Button>
              );
            })}
          </fieldset>
          <div className="grid grid-cols-3 gap-4">
            {q.data.presets.map((p) => (
              <button
                key={p.code}
                type="button"
                aria-pressed={p.code === preset}
                className={cx(
                  "flex cursor-pointer flex-col gap-2 rounded-lg border-0 bg-transparent p-0 text-left",
                  p.code === preset && "outline-2 outline-offset-2 outline-accent",
                )}
                aria-label={`${p.label} 시나리오 보기 — ${p.gate.label}, 손익분기 ${p.breakEven.exists ? formatPercent(p.breakEven.sellThrough.pct) : "없음"}`}
                onClick={() => isPresetCode(p.code) && onPreset(p.code)}
              >
                <IssueGateCard
                  verdict={p.gate.passed ? "pass" : "fail"}
                  breakEven={p.gate.breakEven.sellThrough.pct}
                  threshold={p.gate.limit.pct}
                  scenario={p.label}
                  assumptions={p.description}
                  {...(p.lossStart.exists ? { lossStart: p.lossStart.sellThrough.pct } : {})}
                  className="h-full"
                />
                <span className="px-1 text-xs text-fg-body">
                  STAR Score{" "}
                  <span className="font-semibold tabular-nums text-fg">{p.score.total}점</span> ·{" "}
                  {p.score.verdict.label}
                  {p.code === preset ? " · 보는 중" : ""}
                </span>
              </button>
            ))}
          </div>
          <p className="m-0 mt-3 text-xs text-fg-body">
            개런티는 비공개라 추정치입니다. 손실이 시작되는 판매율을 신고서 첫 장과 앱 첫 칸에
            씁니다 — 숫자가 안 맞으면 발행하지 않는 것이 신뢰입니다.
          </p>
        </>
      )}
    </Card>
  );
}

/** 구조 설계 확정(프리셋) — POST /structure { preset }. 게이트 실패면 서버가 409 ISSUE_GATE_FAILED */
export function FestivalStructureConfirm({
  event,
  userRole: role,
  preset,
}: {
  event: Event;
  userRole: Role | undefined;
  preset: PresetCode;
}) {
  const [open, setOpen] = useState(false);
  const presets = usePresets(event.id);
  const structure = useStructure(event.id);
  const show = useToasts((s) => s.show);
  if (!roleCan(role, "structure")) return null;
  const p = presets.data?.presets.find((x) => x.code === preset);
  const confirmed =
    statusRank(event.status.code) >= statusRank("structured") && presets.data?.current === preset;
  const gateFailed = p ? !p.gate.passed : false;
  const allowed = canDo(event, role, "structure") && !confirmed && !gateFailed;
  const why = confirmed
    ? `지금 ${p?.label ?? "프리셋"} 입력으로 구조 설계가 확정되어 있습니다.`
    : gateFailed
      ? `${p?.label ?? "이 시나리오"}는 발행 게이트를 통과하지 못해 구조 설계로 가지 않습니다(${p?.gate.reason ?? ""}).`
      : allowed
        ? `${p?.label ?? "프리셋"} 입력을 저장하고 구조 설계 채점 기록을 남깁니다.`
        : `지금 상태(${event.status.label})에서는 구조 설계를 확정할 수 없습니다.`;
  const conflictGate =
    structure.error instanceof ApiError && structure.error.code === "ISSUE_GATE_FAILED";
  const close = () => {
    if (structure.isPending) return;
    structure.reset();
    setOpen(false);
  };
  return (
    <div className="mt-4 flex flex-col gap-1.5 border-t border-line pt-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p
          id="festival-structure-why"
          className={cx("m-0 text-xs", gateFailed ? "font-semibold text-danger" : "text-fg-body")}
        >
          {why}
        </p>
        <Button
          size="sm"
          iconStart={<CheckCheck />}
          disabled={!allowed}
          aria-describedby="festival-structure-why"
          onClick={() => setOpen(true)}
        >
          구조 설계 확정
        </Button>
      </div>
      <ConfirmDialog
        open={open}
        onClose={close}
        title={`${p?.label ?? "이 프리셋"}으로 구조 설계를 확정할까요?`}
        description="프리셋 입력이 저장되고 입력 버전이 오릅니다. 확정 뒤에는 다시 채점하지 않습니다."
        confirmLabel="구조 설계 확정"
        loading={structure.isPending}
        onConfirm={() =>
          structure.mutate(
            { preset },
            {
              onSuccess: (res) => {
                show(
                  `구조 설계를 확정했습니다 — ${res.result.total}점 · ${res.result.gate?.label ?? res.result.verdict.label}`,
                  "success",
                );
                setOpen(false);
              },
            },
          )
        }
      >
        {p && (
          <ul className="m-0 flex list-none flex-col gap-1 p-0 text-sm text-fg-body">
            <li>
              시나리오: <strong className="text-fg">{p.description}</strong>
            </li>
            <li>
              사업비 <strong className="text-fg">{formatWon(p.capex)}</strong> · 관객 선순위{" "}
              <strong className="text-fg">{formatWon(p.senior)}</strong> · 금융사 후순위{" "}
              <strong className="text-fg">{formatWon(p.junior)}</strong>
            </li>
            <li>
              발행 게이트: <strong className="text-fg">{p.gate.label}</strong> · {p.gate.reason}
            </li>
          </ul>
        )}
        {structure.isError && (
          <p role="alert" className="m-0 text-sm font-medium text-danger">
            {conflictGate ? "발행 게이트를 통과하지 못했습니다. " : "확정하지 못했습니다. "}
            {errorMessage(structure.error)}
          </p>
        )}
      </ConfirmDialog>
    </div>
  );
}

const rowPct = (r: SimRow | undefined) => (r ? formatPercent(r.sellThrough.pct) : "");

function markersOf(rows: SimRow[]) {
  const out: {
    value: number;
    label: string;
    tone: "danger" | "warning" | "neutral";
    valueLabel: string;
  }[] = [];
  rows.forEach((r, i) => {
    if (r.markers.includes("lossStart"))
      out.push({
        value: i,
        label: "관객 손실 시작",
        tone: "danger",
        valueLabel: `${rowPct(r)} 미만`,
      });
    if (r.markers.includes("breakEven"))
      out.push({ value: i, label: "손익분기", tone: "warning", valueLabel: rowPct(r) });
    if (r.markers.includes("base"))
      out.push({ value: i, label: "기본 판매율", tone: "neutral", valueLabel: rowPct(r) });
  });
  return out;
}

/** 오른쪽 5단: 판매율 슬라이더(서버 rows) · 관객 · 금융사 · 부산시 · 워터폴 */
function SliderCard({ sim, presetLabel }: { sim: Simulation; presetLabel: string }) {
  const rows = sim.rows;
  const baseIndex = Math.max(
    0,
    rows.findIndex((r) => r.markers.includes("base")),
  );
  const [picked, setPicked] = useState<number | null>(null);
  const index = Math.min(picked ?? baseIndex, rows.length - 1);
  const row = rows[index];
  const f = row?.festival;
  if (!row || !f) {
    return (
      <Alert variant="warning" title="축제 시뮬레이션 칸이 없습니다">
        <p>응답의 rows[].festival 이 비어 있습니다(§0.7). 백엔드 판을 확인해 주세요.</p>
      </Alert>
    );
  }
  return (
    <Card padding="lg">
      <CardHeader
        title="업그레이드권 판매율 시뮬레이션"
        meta={`${presetLabel} · 서버 계산`}
        level={2}
      />
      <Slider
        label="업그레이드권 판매율"
        value={index}
        min={0}
        max={rows.length - 1}
        step={1}
        onValueChange={setPicked}
        format={(i) => rowPct(rows[i])}
        getValueText={(i) => {
          const r = rows[i];
          if (!r?.festival) return rowPct(r);
          return `${rowPct(r)}, 관객 ${formatSignedPercent(r.festival.senior.return.pct)}, 금융사 ${formatSignedPercent(r.festival.junior.return.pct)}`;
        }}
        markers={markersOf(rows)}
        status={<ZoneBadge zone={row.zone} structure="tranche" />}
      />
      <div className="mt-4 grid grid-cols-3 gap-2">
        <StatTile
          label="관객 (선순위)"
          value={formatSignedPercent(f.senior.return.pct).slice(0, -1)}
          unit="%"
          sub={`1주 ${formatWon(f.senior.perUnitPayout, { style: "exact" })}`}
          tone={row.zone === "loss" ? "risk" : "default"}
        />
        <StatTile
          label="금융사 (후순위)"
          value={formatSignedPercent(f.junior.return.pct).slice(0, -1)}
          unit="%"
          sub="손실을 먼저 흡수"
        />
        <StatTile
          label="부산시 환원"
          value={formatEok(f.city.total)}
          unit="억 원"
          sub={`로열티 ${formatEok(f.city.royalty)} + 기금 ${formatEok(f.city.fund)}`}
        />
      </div>
      <dl className="m-0 mt-3 grid grid-cols-3 gap-2 text-xs">
        <div>
          <dt className="text-fg-muted">업그레이드권</dt>
          <dd className="m-0 font-semibold tabular-nums text-fg">
            {f.upgradeSold.toLocaleString("ko-KR")}장
          </dd>
        </div>
        <div>
          <dt className="text-fg-muted">총판매</dt>
          <dd className="m-0 font-semibold tabular-nums text-fg">{formatEok(f.grossSales)}억 원</dd>
        </div>
        <div>
          <dt className="text-fg-muted">사업 손익</dt>
          <dd className="m-0 font-semibold tabular-nums text-fg">
            {formatEok(f.businessProfit, { signed: true })}억 원
          </dd>
        </div>
      </dl>
      <div className="mt-4 border-t border-line pt-4">
        <WaterfallBar
          segments={segmentsOfRow(f)}
          revenue={f.recoveryPool}
          cost={f.capex}
          shortfall={f.waterfall.unrecovered}
          extras={[{ label: "부산시 브랜드 로열티(워터폴 앞 공제 · 별도)", amount: f.royalty }]}
          meta={<FlagBadge kind="virtual" label="설명용 가정" />}
        />
      </div>
      {sim.festival?.waterfallOrder && (
        <p className="m-0 mt-3 text-xs text-fg-body">배분 순서 {sim.festival.waterfallOrder}</p>
      )}
    </Card>
  );
}

function CostsCard({ sim }: { sim: Simulation }) {
  const fs = sim.festival;
  if (!fs) return null;
  return (
    <Card padding="lg" className="col-span-12">
      <CardHeader title="사업비와 조달" level={2} meta={fs.preset?.label} />
      <div className="grid grid-cols-2 gap-8">
        <Table caption="Upside 사업비 내역 (억 원)" density="compact">
          <THead>
            <tr>
              <TH>항목</TH>
              <TH numeric>금액</TH>
            </tr>
          </THead>
          <TBody>
            {fs.costs.map((c) => (
              <TR key={c.key}>
                <TD>{c.label}</TD>
                <TD numeric>{formatEok(c.amount, { digits: 2 })}</TD>
              </TR>
            ))}
            <TR>
              <TD strong>사업비 합계</TD>
              <TD numeric strong>
                {formatEok(fs.capex, { digits: 2 })}
              </TD>
            </TR>
          </TBody>
        </Table>
        <div className="flex flex-col gap-3">
          <TrancheBar
            total={fs.capex}
            totalLabel="Upside 사업비"
            tranches={[
              {
                key: "fan",
                amount: fs.senior,
                note: `${formatWon(fs.unitPrice)} × ${fs.seniorUnits.toLocaleString("ko-KR")}주 · 목표 ${formatPercent(fs.terms.seniorTarget.pct)} · 토큰(devnet)`,
              },
              {
                key: "fin",
                amount: fs.junior,
                note: `목표 ${formatPercent(fs.terms.juniorTarget.pct)} · 계좌부 · 신탁 기록(모의)`,
              },
            ]}
          />
          <ul className="m-0 flex list-none flex-col gap-0.5 p-0 text-xs text-fg-body">
            {fs.notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        </div>
      </div>
    </Card>
  );
}

/** 시뮬레이터(오른쪽 5단 슬라이더 + 아래 줄 민감도 · 사업비) — 프리셋은 위 게이트 줄에서 고른다 */
export function FestivalSimulation({
  eventId,
  preset,
  slot,
}: {
  eventId: string;
  preset: PresetCode;
  slot: "slider" | "tables";
}) {
  const q = useSimulation(eventId, preset);
  const presetLabel = q.data?.simulation.festival?.preset?.label ?? "";
  if (slot === "slider") {
    return (
      <div className="col-span-5 flex flex-col gap-5">
        {q.isPending ? (
          <Card padding="lg">
            <div aria-hidden className="flex flex-col gap-3">
              <Skeleton className="h-6 w-40" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-40 w-full" />
            </div>
            <span className="sr-only" role="status">
              판매율 시뮬레이션을 불러오는 중
            </span>
          </Card>
        ) : q.isError ? (
          <LoadError what="판매율 시뮬레이션" error={q.error} retry={() => q.refetch()} />
        ) : (
          <div aria-busy={q.isPlaceholderData}>
            {q.isPlaceholderData && (
              <p role="status" className="m-0 mb-2 text-xs font-semibold text-fg-body">
                시나리오를 다시 계산하는 중…
              </p>
            )}
            <SliderCard
              key={`${preset}-${q.data.inputVersion}`}
              sim={q.data.simulation}
              presetLabel={presetLabel}
            />
          </div>
        )}
      </div>
    );
  }
  if (!q.data) return null;
  return (
    <>
      <Card padding="lg" className="col-span-12">
        <CardHeader
          title="판매율 민감도"
          level={2}
          meta={
            <span className="inline-flex items-center gap-2">
              {presetLabel}
              <FlagBadge kind="virtual" label="설명용 가정" />
            </span>
          }
        />
        <SensitivityTable
          rows={sensitivityRows(q.data.simulation.sensitivity)}
          caption="판매율 민감도 — 서버 계산 줄"
          captionHidden
        />
      </Card>
      <CostsCard sim={q.data.simulation} />
    </>
  );
}
