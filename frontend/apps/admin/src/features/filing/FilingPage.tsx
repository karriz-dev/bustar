import {
  Alert,
  AppHeader,
  Badge,
  Button,
  ButtonLink,
  Card,
  CardHeader,
  Checkbox,
  Checklist,
  ChecklistItem,
  type ChecklistStatus,
  ChecklistSummary,
  checklistStatus,
  EmptyState,
  FlagBadge,
  Skeleton,
  toChecklistStatus,
} from "@bustar/ui";
import {
  ArrowRight,
  CheckCircle2,
  FilePlus2,
  FileText,
  Lock,
  RefreshCw,
  XCircle,
} from "lucide-react";
import { useState } from "react";
import { errorMessage } from "../../api/client";
import {
  type DataFrom,
  useDraftFiling,
  useFiling,
  useFilingChecks,
  useFilingVersion,
} from "../../api/queries/agent";
import type {
  Event,
  FilingCheck,
  FilingFacts,
  FilingResponse,
  FilingSection,
  FilingSectionCode,
} from "../../api/types";
import { formatDateTime } from "../../lib/format";
import { canCallAgent, canDo, statusRank } from "../../lib/permissions";
import { useSession } from "../../stores/session";
import { AgentSourceBadges, agentMeta } from "../agent/AgentSource";
import { AnnexStatement } from "../festival/AnnexStatement";
import { LoadError, StatusBadge } from "../score/view";
import { ConsolePage } from "../shell/ConsoleShell";
import { EventPicker, useCurrentEvent } from "../shell/currentEvent";
import {
  ApprovedFilingDownloads,
  isApprovedStatus,
  LockedDownloadButton,
} from "./ApprovedFilingDownloads";
import { FilingDiffCard } from "./FilingDiffCard";
import { FilingPrintButton } from "./FilingPrintButton";

/*
 * 발행 콘솔 ③ 증권신고서 — T08(docs/api.md §6.5 초안). 목차 8개 상태 + 필수 기재 누락 점검.
 * 상태 · 점검 결과는 서버 규칙이 정하고 LLM 은 문단만 쓴다. 화면은 받은 값만 그린다.
 * S3 기재 사항(facts)은 점수 입력이 아니다 — 점검표에만 반영되고 점수는 구조 설계 때 값 그대로(§4.11).
 */

/** 서버 상태 코드 → 라이브러리 Checklist 상태(check = 확인필요 = review) */
const checklistOf: Record<FilingSectionCode, ChecklistStatus> = {
  done: "done",
  check: "review",
  evidence: "evidence",
  missing: "missing",
};

/** 목차 문단을 쓴 쪽(sections[].origin) — 발행인(SPC) 원안 · AI 초안 · 규칙 문장. 문단 없음(none)은 표시 없음 */
function originBadge(origin: string | undefined, kind: string | undefined) {
  if (kind === "issuer_original" || origin === "issuer")
    return <span className="text-2xs text-fg-muted">발행인(SPC) 원안</span>;
  if (origin === "llm") return <FlagBadge kind="ai-draft" />;
  if (origin === "rules") return <FlagBadge kind="fallback" label="규칙 문장" />;
  return undefined;
}

/** 고칠 자리(fix.field)별 화면 입력 — 계약 초안에 있는 것만 */
const factFields: Record<string, { key: keyof FilingFacts; label: string; description: string }> = {
  "facts.conflictDisclosed": {
    key: "conflictDisclosed",
    label: "이해상충 · 발행인 후순위 투자 내용을 신고서에 기재",
    description: "발행인이 후순위로 자기투자해 손실을 먼저 흡수한다는 사실과 이해상충을 적습니다",
  },
};

function MockBadge({ from }: { from: DataFrom | undefined }) {
  return from === "mock" ? <FlagBadge kind="mock" label="목업 응답" /> : null;
}

/* ---------- 누락 점검 ---------- */

function CheckRow({ check }: { check: FilingCheck }) {
  return (
    <li className="flex items-start gap-2 border-b border-line py-2 last:border-b-0">
      {check.ok ? (
        <CheckCircle2 aria-hidden className="mt-0.5 size-4 shrink-0 text-success" />
      ) : (
        <XCircle aria-hidden className="mt-0.5 size-4 shrink-0 text-danger" />
      )}
      <span className="min-w-0 flex-1">
        <span
          className={
            check.ok ? "block text-sm text-fg-body" : "block text-sm font-semibold text-fg"
          }
        >
          <span className="sr-only">{check.ok ? "통과: " : "누락: "}</span>
          {check.label}
        </span>
        <span className="block text-xs text-fg-muted">{check.message}</span>
      </span>
      <Badge
        tone={check.ok ? "success" : "danger"}
        icon={check.ok ? <CheckCircle2 /> : <XCircle />}
      >
        {check.ok ? "통과" : "누락"}
      </Badge>
    </li>
  );
}

function ChecksCard({
  checks,
  from,
  facts,
  onFactsChange,
  canFix,
  fixing,
  onFix,
  draftExists,
  festival = false,
}: {
  /** 축제 종목이면 보완 칸 이름 · 설명을 서버 점검 문구(label · message)로 — 금융사 후순위(§0.5) */
  festival?: boolean;
  checks: FilingCheck[];
  from: DataFrom | undefined;
  facts: FilingFacts;
  onFactsChange: (next: FilingFacts) => void;
  canFix: boolean;
  fixing: boolean;
  onFix: () => void;
  draftExists: boolean;
}) {
  const failing = checks.filter((c) => !c.ok);
  const fixable = failing.flatMap((c) => {
    const f = c.fix && factFields[c.fix.field];
    if (!f) return [];
    return [festival ? { ...f, label: `${c.label} — 신고서에 기재`, description: c.message } : f];
  });
  return (
    <Card padding="lg">
      <CardHeader
        eyebrow="RULES · 규칙"
        title="필수 기재 누락 점검"
        level={2}
        meta={
          <span className="inline-flex items-center gap-1.5">
            <MockBadge from={from} />
            <span>규칙 점검 · AI 아님</span>
          </span>
        }
      />
      {failing.length > 0 ? (
        <Alert variant="danger" title={`누락 ${failing.length}건 — 승인 전에 고쳐야 합니다`}>
          <ul className="m-0 list-disc pl-4">
            {failing.map((c) => (
              <li key={c.key}>
                <strong>{c.label}</strong> — {c.message}
              </li>
            ))}
          </ul>
        </Alert>
      ) : (
        checks.length > 0 && (
          <Alert variant="success" title="필수 기재 누락이 없습니다">
            <p>점검 {checks.length}건 모두 통과했습니다. 승인은 사람이 합니다(⑤ 승인 · 제출).</p>
          </Alert>
        )
      )}
      {canFix && fixable.length > 0 && (
        <div className="mt-4 flex flex-col gap-3 rounded-md bg-surface-2 p-3">
          <p className="m-0 text-sm font-semibold text-fg">기재 사항 보완</p>
          {fixable.map((f) => (
            <Checkbox
              key={f.key}
              checked={Boolean(facts[f.key])}
              onCheckedChange={(on) => onFactsChange({ ...facts, [f.key]: on })}
              label={f.label}
              description={f.description}
            />
          ))}
          <p className="m-0 text-xs text-fg-muted">
            기재 사항은 점수 입력이 아닙니다 — 신고서 점검표에만 반영되고, 점수는 구조 설계 때 값
            그대로입니다.
          </p>
          <div>
            <Button
              variant="primary"
              size="sm"
              iconStart={<RefreshCw />}
              loading={fixing}
              disabled={!fixable.some((f) => facts[f.key])}
              onClick={onFix}
            >
              {draftExists ? "기재 사항 반영해 새 판 만들기" : "기재 사항 반영해 초안 만들기"}
            </Button>
          </div>
        </div>
      )}
      <ul aria-label="점검 항목" className="m-0 mt-3 list-none p-0">
        {[...failing, ...checks.filter((c) => c.ok)].map((c) => (
          <CheckRow key={c.key} check={c} />
        ))}
      </ul>
    </Card>
  );
}

/* ---------- 목차 · 문단 ---------- */

function SectionDetail({ section, res }: { section: FilingSection; res: FilingResponse }) {
  const s = checklistStatus[checklistOf[section.status.code]];
  const ai = res.agent.source !== "fallback";
  return (
    <Card padding="lg">
      <CardHeader
        eyebrow={`항목 ${section.no}`}
        title={section.title}
        level={2}
        action={
          <Badge tone={s.tone} icon={<s.Icon />} size="md">
            {section.status.label}
          </Badge>
        }
      />
      {section.paragraphs.length === 0 ? (
        <p className="m-0 text-sm text-fg-body">
          {section.status.code === "missing"
            ? "이 항목은 누락되었습니다. 오른쪽 누락 점검에서 기재 사항을 보완하면 다음 판에 채워집니다."
            : "이 항목의 문단이 아직 없습니다."}
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {ai ? <FlagBadge kind="ai-draft" /> : null}
            <span className="text-xs text-fg-muted">
              초안 — 사람이 승인하기 전까지 확정이 아닙니다
            </span>
          </div>
          {section.paragraphs.map((p) => (
            <p key={p} className="m-0 text-sm text-fg-body">
              {p}
            </p>
          ))}
        </div>
      )}
      {section.sources.length > 0 && (
        <p className="m-0 mt-3 text-xs text-fg-muted">
          근거 입력:{" "}
          {section.sources.map((src, i) => (
            <span key={`${src.field}:${src.label}`}>
              {i > 0 && " · "}
              <span title={`입력 칸 ${src.field}`}>{src.label}</span>
            </span>
          ))}
        </p>
      )}
    </Card>
  );
}

/** 판 고르기 — 지난 판은 읽기 전용(GET ?version=). 서버 판일 때만 */
function VersionPicker({
  latest,
  viewing,
  onView,
}: {
  latest: number;
  viewing: number;
  onView: (version: number | null) => void;
}) {
  if (latest < 2) return null;
  const versions = Array.from({ length: latest }, (_, i) => latest - i);
  return (
    <fieldset className="m-0 mb-3 flex flex-wrap items-center gap-1.5 border-0 p-0">
      <legend className="float-left mr-1 text-xs text-fg-muted">판</legend>
      {versions.map((v) => (
        <Button
          key={v}
          size="sm"
          variant={v === viewing ? "secondary" : "ghost"}
          aria-pressed={v === viewing}
          onClick={() => onView(v === latest ? null : v)}
        >
          v{v}
          {v === latest ? " · 최신" : ""}
        </Button>
      ))}
    </fieldset>
  );
}

function OutlineCard({
  res,
  from,
  latest,
  onView,
  selected,
  onSelect,
}: {
  res: FilingResponse;
  from: DataFrom;
  /** 최신 판 번호 */
  latest: number;
  onView: (version: number | null) => void;
  selected: string;
  onSelect: (key: string) => void;
}) {
  const f = res.filing;
  const old = f.version !== latest;
  return (
    <Card padding="lg">
      <CardHeader
        eyebrow="ENGINE 2 · 서류"
        title="증권신고서 목차 · 투자계약증권"
        level={2}
        meta={`v${f.version} · ${formatDateTime(f.createdAt)}`}
      />
      {from === "api" && <VersionPicker latest={latest} viewing={f.version} onView={onView} />}
      {old && (
        <p className="m-0 mb-3 text-xs text-warning">
          지난 판(v{f.version})을 보는 중입니다 — 읽기 전용. 고치려면 최신 판(v{latest})으로.
        </p>
      )}
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <MockBadge from={from} />
        {f.kind === "issuer_original" ? (
          <Badge tone="neutral" icon={<FileText />}>
            {f.kindLabel ?? "발행인(SPC) 원안"}
          </Badge>
        ) : (
          <AgentSourceBadges agent={res.agent} />
        )}
        <span className="text-xs text-fg-muted">{agentMeta(res.agent)}</span>
      </div>
      <div className="mb-2">
        <ChecklistSummary
          counts={{
            done: f.summary.done,
            review: f.summary.check,
            evidence: f.summary.evidence,
            missing: f.summary.missing,
          }}
          total={f.summary.sections}
          {...(f.summary.failedChecks !== undefined ? { failed: f.summary.failedChecks } : {})}
        />
      </div>
      <Checklist label={`신고서 목차 ${f.summary.sections}개`}>
        {[...f.sections]
          .sort((a, b) => a.no - b.no)
          .map((s) => (
            <ChecklistItem
              key={s.key}
              no={s.no}
              label={s.title}
              status={toChecklistStatus(checklistOf[s.status.code] ?? s.status.code)}
              meta={originBadge(s.origin, f.kind)}
              selected={s.key === selected}
              onSelect={() => onSelect(s.key)}
            />
          ))}
      </Checklist>
    </Card>
  );
}

/* ---------- 본문 ---------- */

export function FilingBody({ event }: { event: Event }) {
  const role = useSession((s) => s.user?.role);
  const filing = useFiling(event);
  const res = filing.data?.data ?? null;
  const checksQuery = useFilingChecks(event, filing.isSuccess && res === null);
  const draft = useDraftFiling(event);
  const [factsEdit, setFactsEdit] = useState<FilingFacts | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  // 지난 판 보기(null = 최신). 지난 판은 읽기 전용
  const [viewVersion, setViewVersion] = useState<number | null>(null);
  const older = useFilingVersion(event, viewVersion);
  const shown = viewVersion !== null && older.data ? older.data : res;
  const readOnly = shown !== res;

  const canDraft = canCallAgent(role) && canDo(event, role, "draft_filing");
  const facts: FilingFacts = factsEdit ?? res?.filing.facts ?? {};
  const sections = shown ? [...shown.filing.sections].sort((a, b) => a.no - b.no) : [];
  const firstMissing = sections.find((s) => s.status.code === "missing") ?? sections[0];
  const current = sections.find((s) => s.key === selected) ?? firstMissing;

  const runDraft = (next: FilingFacts) =>
    draft.mutate(Object.keys(next).length > 0 ? { facts: next } : {}, {
      onSuccess: () => {
        setFactsEdit(null);
        setViewVersion(null);
      },
    });

  if (filing.isPending) {
    return (
      <div aria-hidden className="grid grid-cols-12 gap-5">
        <Skeleton className="col-span-7 h-96" />
        <Skeleton className="col-span-5 h-96" />
        <span className="sr-only" role="status">
          신고서를 불러오는 중
        </span>
      </div>
    );
  }
  if (filing.isError) {
    return <LoadError what="신고서" error={filing.error} retry={() => filing.refetch()} />;
  }

  const draftButton =
    canDraft && !readOnly ? (
      <Button
        variant={res ? "secondary" : "primary"}
        size="sm"
        iconStart={res ? <RefreshCw /> : <FilePlus2 />}
        loading={draft.isPending}
        onClick={() => runDraft(facts)}
      >
        {res ? "다시 만들기(새 판)" : "신고서 초안 만들기"}
      </Button>
    ) : null;

  return (
    <div className="flex flex-col gap-5">
      {draft.isPending && (
        <Alert variant="info" title="STAR Agent 가 신고서 초안을 쓰는 중입니다">
          <p role="status">
            목차 8개 문단을 쓰고 규칙으로 누락을 점검합니다(최대 1분 남짓). 다 쓰면 새 판으로
            쌓입니다.
          </p>
        </Alert>
      )}
      {draft.isError && (
        <Alert variant="danger" title="신고서 초안을 만들지 못했습니다" live>
          <p>{errorMessage(draft.error)}</p>
        </Alert>
      )}
      {!res ? (
        <div className="grid grid-cols-12 gap-5">
          <Card className="col-span-7" padding="lg">
            <CardHeader eyebrow="ENGINE 2 · 서류" title="증권신고서 초안" level={2} />
            <EmptyState
              icon={<FileText />}
              title="아직 신고서 초안이 없습니다"
              description="구조 설계 확정 값으로 목차 8개와 항목별 초안 문단을 만들고, 필수 기재 누락을 규칙으로 점검합니다. 원금 손실 시작 판매율은 저장된 채점 · 시뮬 결과에서 옮깁니다."
              action={
                draftButton ?? (
                  <p className="m-0 text-xs text-fg-muted">
                    초안은 발행인(SPC) · 플랫폼 운영자가 만듭니다.
                  </p>
                )
              }
            />
          </Card>
          <div className="col-span-5">
            {checksQuery.isError ? (
              <LoadError
                what="점검표"
                error={checksQuery.error}
                retry={() => checksQuery.refetch()}
              />
            ) : checksQuery.data ? (
              <ChecksCard
                checks={checksQuery.data.data.checks}
                from={checksQuery.data.from}
                facts={facts}
                onFactsChange={setFactsEdit}
                canFix={canDraft}
                fixing={draft.isPending}
                onFix={() => runDraft(facts)}
                draftExists={false}
                festival={Boolean(event.festival)}
              />
            ) : (
              <Skeleton className="h-64" />
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-12 gap-5">
          <div className="col-span-7 flex flex-col gap-5">
            <div className="flex min-h-9 flex-wrap items-center justify-end gap-2">
              {filing.data?.from === "api" && !isApprovedStatus(event) && <LockedDownloadButton />}
              {filing.data?.from === "api" && (
                <FilingPrintButton eventId={event.id} version={(shown ?? res).filing.version} />
              )}
              {draftButton}
            </div>
            {older.isError && (
              <LoadError what="지난 판" error={older.error} retry={() => older.refetch()} />
            )}
            <OutlineCard
              res={shown ?? res}
              from={filing.data?.from ?? "api"}
              latest={res.filing.version}
              onView={setViewVersion}
              selected={current?.key ?? ""}
              onSelect={setSelected}
            />
            {filing.data?.from === "api" && res.filing.version >= 2 && (
              <FilingDiffCard event={event} latest={res.filing.version} />
            )}
          </div>
          <div className="col-span-5 flex flex-col gap-5">
            {filing.data?.from === "api" && isApprovedStatus(event) && (
              <ApprovedFilingDownloads event={event} latest={res.filing.version} />
            )}
            {!readOnly &&
              res.filing.checks.length > 0 &&
              res.filing.checks.every((c) => c.ok) &&
              statusRank(event.status.code) === statusRank("filing_draft") && (
                <Alert
                  variant="success"
                  title="필수 기재 점검을 모두 통과했습니다"
                  action={
                    <ButtonLink
                      href="/issue/ad-review"
                      size="sm"
                      variant="primary"
                      iconEnd={<ArrowRight />}
                    >
                      ④ 광고 심사로
                    </ButtonLink>
                  }
                >
                  <p className="m-0">
                    다음은 홍보 문구 분류와 광고 심사(발행인(SPC) → 증권사 승인)입니다.
                  </p>
                </Alert>
              )}
            <ChecksCard
              checks={(shown ?? res).filing.checks}
              from={filing.data?.from}
              facts={readOnly ? (shown ?? res).filing.facts : facts}
              onFactsChange={setFactsEdit}
              canFix={canDraft && !readOnly}
              fixing={draft.isPending}
              onFix={() => runDraft(facts)}
              draftExists
              festival={Boolean(event.festival)}
            />
            {current && <SectionDetail section={current} res={shown ?? res} />}
          </div>
          <AnnexCard res={shown ?? res} />
        </div>
      )}
    </div>
  );
}

/**
 * 가상 발행인 · 재무제표 부록(§0.12, D-38) — 서버 annex 표 그대로. 회사 · 숫자는 모두 가상, 인쇄본(PDF)에도 같은 표.
 */
function AnnexCard({ res }: { res: FilingResponse }) {
  const a = res.filing.annex;
  if (!a) return null;
  return (
    <Card className="col-span-12" padding="lg">
      <CardHeader
        eyebrow="제2부 · 발행인에 관한 사항"
        title="가상 발행인(SPC) · 재무 정보"
        level={2}
        meta={
          <span className="inline-flex items-center gap-2">
            <FlagBadge kind="virtual" label="가상 발행인 · 가상 재무" />
            기준일 {a.asOf.replaceAll("-", ".")}
          </span>
        }
      />
      <p className="m-0 mb-4 text-sm font-semibold text-fg">{a.notice}</p>
      <div className="flex flex-col gap-6">
        {a.tables.map((t) => (
          <AnnexStatement key={t.key} table={t} />
        ))}
      </div>
      <p className="m-0 mt-4 text-xs text-fg-body">
        표의 금액 단위는 백만 원입니다(서버 원 단위 값을 줄여 적음).
      </p>
    </Card>
  );
}

/** 발행 콘솔 ③ 증권신고서 — design.md 12.3 · docs/api.md §6.5 */
export function FilingPage() {
  const { list, detail, event } = useCurrentEvent();
  const empty = list.isSuccess && list.data.items.length === 0;
  const locked = event && statusRank(event.status.code) < statusRank("structured");
  return (
    <ConsolePage
      header={
        <AppHeader
          variant="console"
          title="③ 증권신고서"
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
      ) : empty ? (
        <EmptyState
          icon={<FilePlus2 />}
          title="등록한 행사가 없습니다"
          description="행사를 등록하고 채점 · 구조 설계를 마치면 신고서 초안을 만듭니다."
          action={<ButtonLink href="/issue/register/new">행사 등록</ButtonLink>}
        />
      ) : detail.isError ? (
        <LoadError what="종목" error={detail.error} retry={() => detail.refetch()} />
      ) : !event ? (
        <div aria-hidden className="grid grid-cols-12 gap-5">
          <Skeleton className="col-span-7 h-96" />
          <Skeleton className="col-span-5 h-96" />
          <span className="sr-only" role="status">
            종목을 불러오는 중
          </span>
        </div>
      ) : locked ? (
        <EmptyState
          icon={<Lock />}
          title="② 구조 설계 확정 뒤에 열립니다"
          description={`지금 상태는 "${event.status.label}"입니다. ① STAR Score 에서 보강을 적용해 구조 설계를 확정하면 신고서 초안을 만들 수 있습니다.`}
          action={<ButtonLink href="/issue/score">① STAR Score 로</ButtonLink>}
        />
      ) : (
        <FilingBody key={event.id} event={event} />
      )}
    </ConsolePage>
  );
}
