import {
  Alert,
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  formatWon,
  IndicatorBar,
  IndicatorGroup,
  ScoreDial,
  Skeleton,
  Spinner,
  Toggle,
} from "@bustar/ui";
import { ChevronDown, ChevronUp, Gauge, Lock, Scale } from "lucide-react";
import { type ReactNode, useState } from "react";
import { ApiError, errorMessage } from "../../api/client";
import { useEvidence } from "../../api/queries/agent";
import { useLatestScore, useReinforce, useScoreEvent } from "../../api/queries/events";
import type {
  Event,
  EvidenceIndicator,
  ReinforceResponse,
  Role,
  ScoreIndicator,
  ScoreResult,
} from "../../api/types";
import { canDo, roleCan, statusRank } from "../../lib/permissions";
import { EvidenceBar, EvidenceSentences, evidenceNote } from "./EvidencePanel";
import { StructureConfirm } from "./StructureConfirm";
import {
  type BoostSelection,
  breakdownOf,
  comparisonLabels,
  gradeOf,
  LoadError,
  sameSelection,
  savedSelection,
  thresholdText,
} from "./view";

function ScoreSkeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-4">
      <div className="flex items-center gap-6">
        <Skeleton className="size-40 rounded-full" />
        <div className="flex flex-1 flex-col gap-2">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-4 w-64" />
        </div>
      </div>
      {[0, 1, 2, 3, 4].map((i) => (
        <Skeleton key={i} className="h-4 w-full" />
      ))}
      <span className="sr-only" role="status">
        점수를 불러오는 중
      </span>
    </div>
  );
}

/** 지표 안 채점 항목(규칙 근거) — 합 = 지표 점수 */
function Evidence({ indicator }: { indicator: ScoreIndicator }) {
  return (
    <ul className="m-0 mb-2 flex list-none flex-col gap-0.5 p-0 pl-31 text-2xs sm:pl-35">
      {indicator.items.map((it) => (
        <li key={it.key} className="flex gap-2">
          <span className="w-8 shrink-0 font-semibold tabular-nums text-fg">
            {it.points}/{it.maxPoints}
          </span>
          <span className="text-fg-body">
            {it.label}
            {it.detail && <span className="text-fg-muted"> — {it.detail}</span>}
          </span>
        </li>
      ))}
    </ul>
  );
}

function Indicators({
  result,
  deltas,
  showEvidence,
  evidence,
  aiDraft,
}: {
  result: ScoreResult;
  /** 보강 비교의 지표별 변화(바뀐 지표만) */
  deltas: Map<string, number>;
  showEvidence: boolean;
  /** T07 근거 문장(지표 key → 문장). 보강 비교 중이면 null — 근거는 저장된 채점 기록 기준이라서 */
  evidence: Map<string, EvidenceIndicator> | null;
  aiDraft: boolean;
}) {
  return (
    <div className="mt-5 flex flex-col gap-2">
      {result.groups.map((g) => (
        <IndicatorGroup key={g.key} title={g.name} score={g.score} max={g.max}>
          {g.indicators.map((it) => {
            const d = deltas.get(it.key) ?? 0;
            const ev = evidence?.get(it.key);
            const note = evidenceNote({ indicator: ev, aiDraft });
            return (
              <div key={it.key}>
                <IndicatorBar
                  label={it.name}
                  score={it.score}
                  max={it.max}
                  tone={it.weak ? "weak" : "default"}
                  // 오름 "↑+4" · 내림 "↓−2"(design.md 7.3) — 값은 서버 보강 비교의 deltas 그대로
                  {...(d !== 0 ? { change: d } : {})}
                  {...(note ? { note } : {})}
                />
                {showEvidence && (
                  <>
                    <EvidenceSentences indicator={ev} />
                    <Evidence indicator={it} />
                  </>
                )}
              </div>
            );
          })}
        </IndicatorGroup>
      ))}
    </div>
  );
}

function ScoreAction({
  event,
  userRole: role,
  stale,
  hasScore,
}: {
  event: Event;
  userRole: Role | undefined;
  stale: boolean;
  hasScore: boolean;
}) {
  const score = useScoreEvent(event.id);
  if (!roleCan(role, "score")) return null;
  const allowed = canDo(event, role, "score");
  const conflict = score.error instanceof ApiError && score.error.status === 409;
  return (
    <div className="flex flex-col gap-2">
      {allowed && (
        <div>
          <Button
            variant={!hasScore || stale ? "primary" : "secondary"}
            size="sm"
            iconStart={<Gauge />}
            loading={score.isPending}
            onClick={() => score.mutate()}
          >
            {hasScore ? "다시 채점" : "채점하기"}
          </Button>
        </div>
      )}
      {score.isError && (
        <Alert
          variant={conflict ? "info" : "danger"}
          title={
            conflict && statusRank(event.status.code) >= statusRank("structured")
              ? "구조 설계가 확정된 종목입니다"
              : "채점하지 못했습니다"
          }
          live
        >
          <p>{errorMessage(score.error)}</p>
          {conflict && (
            <p className="m-0 mt-1 text-sm">
              구조 설계 확정 뒤에는 다시 채점하지 않습니다(신고서에서 고친 기재 사항은 누락 점검에만
              반영). 구조를 바꾸려면 행사 등록에서 입력을 고쳐 처음부터 채점합니다.
            </p>
          )}
        </Alert>
      )}
    </div>
  );
}

/** 보강 토글 · 비교 결과 · 구조 설계 확정 */
function ReinforcePanel({
  event,
  userRole: role,
  sel,
  onSelChange,
  compare,
  changed,
}: {
  event: Event;
  userRole: Role | undefined;
  sel: BoostSelection;
  onSelChange: (next: BoostSelection) => void;
  compare: ReinforceResponse | undefined;
  changed: boolean;
}) {
  const input = event.input;
  if (!input) return null;
  const saved = savedSelection(input);
  const c = changed ? compare?.comparison : undefined;
  const lossBefore = c && thresholdText(c.before.keyFigures.lossStart, " 미만");
  const lossAfter = c && thresholdText(c.after.keyFigures.lossStart, " 미만");
  const beBefore = c && thresholdText(c.before.keyFigures.breakEven);
  const beAfter = c && thresholdText(c.after.keyFigures.breakEven);
  return (
    <Card tone="inset" className="mt-5">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
        <h3 className="m-0 text-sm font-bold text-fg">보강 시뮬레이션</h3>
        {changed ? (
          <Badge tone="neutral" icon={<Scale />}>
            비교 계산 · 저장 안 함
          </Badge>
        ) : (
          <span className="text-xs text-fg-muted">저장된 입력 v{event.inputVersion}</span>
        )}
      </div>
      <Toggle
        checked={sel.subordinatedAmount > 0}
        disabled={saved.subordinatedAmount <= 0}
        onCheckedChange={(on) =>
          onSelChange({ ...sel, subordinatedAmount: on ? saved.subordinatedAmount : 0 })
        }
        label={`발행인 후순위 자기투자 ${saved.subordinatedAmount > 0 ? formatWon(saved.subordinatedAmount) : ""}`}
        description={
          saved.subordinatedAmount > 0
            ? "기본 구조에 반영됨 · 끄면 후순위 없이 비교합니다"
            : "후순위 금액이 0원입니다 — 행사 등록에서 금액을 넣으면 켤 수 있습니다"
        }
      />
      <Toggle
        checked={sel.rainInsurance}
        onCheckedChange={(on) => onSelChange({ ...sel, rainInsurance: on })}
        label="우천 · 취소 보험 가입"
      />
      <Toggle
        checked={sel.sponsorPrepayConfirmed}
        onCheckedChange={(on) => onSelChange({ ...sel, sponsorPrepayConfirmed: on })}
        label={`협찬 선입금 ${formatWon(input.sponsorPrepayAmount)} 확정`}
        description="끄면 LOI(확정 전)"
      />
      {c && (
        <div className="mt-2 border-t border-line pt-3 text-xs text-fg-body" aria-live="polite">
          <p className="m-0 font-semibold text-fg">
            합계 {c.before.total} → {c.after.total} ({c.totalDelta >= 0 ? "+" : "−"}
            {Math.abs(c.totalDelta)}) · {c.after.verdict.label}
          </p>
          {c.deltas.length > 0 && (
            <ul className="m-0 mt-1 list-none p-0">
              {c.deltas.map((d) => (
                <li key={d.key} className="tabular-nums">
                  {d.name} {d.before} → {d.after} ({d.delta >= 0 ? "+" : "−"}
                  {Math.abs(d.delta)})
                </li>
              ))}
            </ul>
          )}
          {lossBefore !== lossAfter && (
            <p className="m-0 mt-1 font-semibold text-danger">
              원금 손실 시작 {lossBefore} → {lossAfter}
            </p>
          )}
          {beBefore !== beAfter && (
            <p className="m-0 mt-1 font-semibold text-fg">
              손익분기 {beBefore} → {beAfter}
            </p>
          )}
        </div>
      )}
      <StructureConfirm event={event} userRole={role} sel={sel} preview={c?.after} />
    </Card>
  );
}

/** 왼쪽 7단: 점수판 · 10지표 · 보강 */
export function ScoreCard({
  event,
  userRole: role,
  sel,
  onSelChange,
  festivalPanel,
}: {
  event: Event;
  userRole: Role | undefined;
  sel: BoostSelection;
  onSelChange: (next: BoostSelection) => void;
  /** 덱 v7 축제 종목(§0.6): 보강 토글 대신 프리셋 구조 설계 확정 칸. 주면 보강 비교 · 힌트를 부르지 않는다 */
  festivalPanel?: ReactNode;
}) {
  const festival = festivalPanel !== undefined;
  const [showEvidence, setShowEvidence] = useState(false);
  const latest = useLatestScore(event.id, event.latestScore !== null);
  const saved = event.input ? savedSelection(event.input) : sel;
  const changed = !sameSelection(sel, saved);
  const record = latest.data;
  // 토글을 바꿨으면 그 선택으로 비교(저장 안 함). 이전 선택의 결과는 새 결과가 올 때까지 유지
  const compare = useReinforce(
    event.id,
    event.inputVersion,
    record && changed && !festival ? sel : null,
  );
  const structured = statusRank(event.status.code) >= statusRank("structured");
  // 바꾸지 않았을 때의 "보강 시 78점" — 본문 없이 불러 서버의 덱 기본 보강으로 비교. 확정 뒤에는 부르지 않는다
  const hint = useReinforce(
    event.id,
    event.inputVersion,
    record && !changed && !structured && !festival ? "default" : null,
  );

  const evidence = useEvidence(event.id, record);

  const stale = Boolean(record?.run.stale || event.latestScore?.stale);
  const cmp = changed ? compare.data?.comparison : undefined;

  // 무엇을 점수판에 그리나: 바꿨으면 비교 결과(after), 아니면 저장된 마지막 채점
  const shown: ScoreResult | undefined = cmp ? cmp.after : record?.result;
  const deltas = new Map(cmp ? cmp.deltas.map((d) => [d.key, d.delta]) : []);
  // 근거 문장은 저장된 채점 기록 기준 — 보강 비교 중이거나 다른 기록의 근거면 지표 옆에 붙이지 않는다
  const ev = evidence.data?.data;
  const evidenceMap =
    !cmp && ev && record && ev.runId === record.run.id
      ? new Map(ev.indicators.map((i) => [i.key, i]))
      : null;
  // 확정 뒤에는 "보강 시 N점" 힌트를 두지 않는다(확정 구조는 다시 채점하지 않는다)
  const hintCmp = !changed && !stale && !structured ? hint.data?.comparison : undefined;
  const labels = comparisonLabels(structured, sel, saved);
  const comparison = cmp
    ? { label: labels.baseline, score: cmp.before.total }
    : hintCmp && hintCmp.totalDelta !== 0
      ? { label: "보강 시", score: hintCmp.after.total }
      : undefined;

  return (
    <Card className="col-span-7" padding="lg">
      <CardHeader
        eyebrow="ENGINE 1 · 진단"
        title="STAR Score"
        meta={shown ? `규칙판 ${shown.rulesVersion} · 룰 엔진` : "룰 엔진"}
        level={2}
        action={
          shown && (
            <Button
              variant="ghost"
              size="sm"
              iconEnd={showEvidence ? <ChevronUp /> : <ChevronDown />}
              aria-expanded={showEvidence}
              onClick={() => setShowEvidence((v) => !v)}
            >
              근거 보기
            </Button>
          )
        }
      />
      <div className="mb-4 flex flex-col gap-3">
        {stale && (
          <Alert variant="warning" title="채점 뒤 입력이 바뀌었습니다">
            <p>
              지금 점수는 입력 v{record?.run.inputVersion ?? event.latestScore?.inputVersion}{" "}
              기준입니다 (현재 입력 v{event.inputVersion}). 다시 채점해야 새 입력이 반영됩니다.
            </p>
          </Alert>
        )}
        {structured && !stale && (
          <Alert variant="success" title="구조 설계 확정됨">
            <p>
              보강을 입력에 저장하고 구조 설계 채점을 남겼습니다(입력 v{event.inputVersion}). 확정
              뒤에는 다시 채점하지 않습니다.
            </p>
          </Alert>
        )}
        {latest.isSuccess && record && (
          <ScoreAction event={event} userRole={role} stale={stale} hasScore />
        )}
      </div>

      {latest.isPending ? (
        <ScoreSkeleton />
      ) : latest.isError ? (
        <LoadError what="점수" error={latest.error} retry={() => latest.refetch()} />
      ) : !record || !shown ? (
        <EmptyState
          icon={<Lock />}
          title="아직 채점하지 않았습니다"
          description={`저장된 입력(v${event.inputVersion})으로 룰 엔진이 10지표 · 100점을 채점합니다. 점수 · 판정은 서버가 냅니다.`}
          action={<ScoreAction event={event} userRole={role} stale={false} hasScore={false} />}
        />
      ) : (
        <>
          <div className="flex items-start gap-4">
            <ScoreDial
              size="lg"
              label={cmp ? labels.dial : structured ? "종합 점수 · 확정 구조" : "종합 점수"}
              score={shown.total}
              max={shown.max}
              grade={gradeOf(shown.verdict)}
              thresholds={shown.bands}
              breakdown={breakdownOf(shown)}
              {...(comparison ? { comparison } : {})}
              className="flex-1"
            />
            {changed && compare.isFetching && (
              <Spinner label="다시 채점하는 중" className="shrink-0" />
            )}
          </div>
          <p className="m-0 mt-2 text-xs text-fg-body">{shown.verdict.guidance}</p>
          {changed && compare.isError && (
            <div className="mt-3">
              <LoadError what="보강 비교" error={compare.error} retry={() => compare.refetch()} />
            </div>
          )}
          <EvidenceBar
            eventId={event.id}
            record={record}
            evidence={ev}
            from={evidence.data?.from}
            loading={evidence.isPending}
            error={evidence.error}
            retry={() => evidence.refetch()}
            comparing={Boolean(cmp)}
            role={role}
          />
          <Indicators
            result={shown}
            deltas={deltas}
            showEvidence={showEvidence}
            evidence={evidenceMap}
            aiDraft={Boolean(ev && ev.agent.source !== "fallback")}
          />
          {festival ? (
            festivalPanel
          ) : (
            <ReinforcePanel
              event={event}
              userRole={role}
              sel={sel}
              onSelChange={onSelChange}
              compare={compare.data}
              changed={changed}
            />
          )}
        </>
      )}
    </Card>
  );
}
