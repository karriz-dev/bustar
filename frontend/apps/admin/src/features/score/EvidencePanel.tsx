import { Button, FlagBadge, Skeleton } from "@bustar/ui";
import { Sparkles } from "lucide-react";
import type { ReactNode } from "react";
import { errorMessage } from "../../api/client";
import { useGenerateEvidence } from "../../api/queries/agent";
import type { EvidenceIndicator, EvidenceResponse, Role, ScoreResponse } from "../../api/types";
import { canCallAgent } from "../../lib/permissions";
import { AgentSourceBadges, agentMeta } from "../agent/AgentSource";

/*
 * T07 지표별 근거 문장(docs/api.md §6.4 초안). 점수판 지표 옆에 근거 · 출처를 붙인다.
 * 점수는 룰 엔진 값 그대로 — 근거 문장은 점수를 바꾸지 않는다. AI 가 쓴 문장은 "AI 초안"(사람 승인 전).
 */

/** 지표 한 줄 아래 붙이는 근거(첫 문장 + 출처). IndicatorBar 의 note 자리 — 훅이 없는 평범한 함수 */
export function evidenceNote({
  indicator,
  aiDraft,
}: {
  indicator: EvidenceIndicator | undefined;
  aiDraft: boolean;
}): ReactNode {
  const first = indicator?.sentences[0];
  if (!first) return undefined;
  return (
    <>
      {aiDraft && <FlagBadge kind="ai-draft" className="mr-1 align-middle" />}
      <span className="text-fg-body">{first.text}</span>
      <SourceList sources={first.sources} />
    </>
  );
}

function SourceList({ sources }: { sources: { field: string; label: string }[] }) {
  if (sources.length === 0) return null;
  return (
    <span className="text-fg-muted">
      {" "}
      · 출처{" "}
      {sources.map((s, i) => (
        <span key={`${s.field}:${s.label}`}>
          {i > 0 && ", "}
          <span title={`입력 칸 ${s.field}`}>{s.label}</span>
        </span>
      ))}
    </span>
  );
}

/** "근거 보기"를 펼쳤을 때: 그 지표의 근거 문장 전부 */
export function EvidenceSentences({ indicator }: { indicator: EvidenceIndicator | undefined }) {
  if (!indicator || indicator.sentences.length < 2) return null;
  return (
    <ul className="m-0 mb-1 flex list-disc flex-col gap-0.5 pl-36 text-2xs sm:pl-40">
      {indicator.sentences.slice(1).map((s) => (
        <li key={s.text} className="text-fg-body">
          {s.text}
          <SourceList sources={s.sources} />
        </li>
      ))}
    </ul>
  );
}

/** 근거 문장 머리 줄: 출처 배지 · 모델 · 만들기 단추 */
export function EvidenceBar({
  eventId,
  record,
  evidence,
  from,
  loading,
  error,
  retry,
  comparing,
  role,
}: {
  eventId: string;
  record: ScoreResponse;
  evidence: EvidenceResponse | undefined;
  from: "api" | "mock" | undefined;
  loading: boolean;
  error: unknown;
  retry: () => void;
  comparing: boolean;
  role: Role | undefined;
}) {
  const generate = useGenerateEvidence(eventId, record);
  const otherRun = evidence && evidence.runId !== record.run.id;
  const isAi = evidence && evidence.agent.source !== "fallback";
  return (
    <section
      aria-labelledby="evidence-title"
      className="mt-4 flex flex-col gap-2 rounded-md border border-line p-3"
    >
      <div className="flex flex-wrap items-center gap-2">
        <h3 id="evidence-title" className="m-0 text-sm font-bold text-fg">
          지표별 근거
        </h3>
        {from === "mock" && <FlagBadge kind="mock" label="목업 응답" />}
        {evidence && <AgentSourceBadges agent={evidence.agent} />}
        <span className="flex-1" />
        {canCallAgent(role) && (
          <Button
            variant="secondary"
            size="sm"
            iconStart={<Sparkles />}
            loading={generate.isPending}
            disabled={loading}
            onClick={() => generate.mutate()}
          >
            {isAi ? "근거 다시 만들기" : "AI 근거 만들기"}
          </Button>
        )}
      </div>
      {loading ? (
        <>
          <Skeleton className="h-4 w-2/3" />
          <span className="sr-only" role="status">
            근거 문장을 불러오는 중
          </span>
        </>
      ) : error ? (
        <p className="m-0 flex flex-wrap items-center gap-2 text-xs text-danger" role="alert">
          근거 문장을 불러오지 못했습니다. {errorMessage(error)}
          <Button variant="ghost" size="sm" onClick={retry}>
            다시 시도
          </Button>
        </p>
      ) : evidence ? (
        <p className="m-0 text-xs text-fg-muted">
          {agentMeta(evidence.agent)} · 채점 기록 입력 v{evidence.inputVersion} · 합계{" "}
          {evidence.total}점 그대로(근거 문장은 점수를 바꾸지 않습니다)
        </p>
      ) : null}
      {generate.isPending && (
        <p className="m-0 text-xs text-fg-body" role="status">
          AI 가 지표별 근거 문장을 쓰는 중(최대 1분 남짓). 점수는 바뀌지 않습니다.
        </p>
      )}
      {generate.isError && (
        <p className="m-0 text-xs font-medium text-danger" role="alert">
          근거 문장을 만들지 못했습니다. {errorMessage(generate.error)}
        </p>
      )}
      {otherRun && (
        <p className="m-0 text-xs font-medium text-warning">
          이 근거는 다른 채점 기록 기준입니다. 근거를 다시 만들어 주세요.
        </p>
      )}
      {comparing && evidence && (
        <p className="m-0 text-xs text-fg-body">
          보강 비교 중에는 지표 옆 근거를 숨깁니다 — 근거는 저장된 채점 기록 기준입니다.
        </p>
      )}
    </section>
  );
}
