import {
  Alert,
  Badge,
  ButtonLink,
  Card,
  CardHeader,
  ChecklistSummary,
  FlagBadge,
  Skeleton,
} from "@bustar/ui";
import { ArrowRight, CheckCircle2, XCircle } from "lucide-react";
import { useFiling } from "../../api/queries/agent";
import type { Event } from "../../api/types";
import { formatDateTime } from "../../lib/format";
import { statusRank } from "../../lib/permissions";
import { AgentSourceBadges } from "../agent/AgentSource";
import { LoadError } from "../score/view";

/*
 * 결재 대상 신고서 판 요약 — GET /events/{id}/filing(§6.5)의 마지막 판. 상태 · 점검 결과는 서버 규칙 값 그대로.
 * 작성자(createdBy)는 사용자 id 뿐이라 보이지 않는다(이름 칸이 생기면 더한다).
 * AI 가 쓴 문단은 승인 전까지 "초안", 승인 뒤에는 "승인본"(사람이 승인한 판).
 */
export function FilingStatusCard({ event }: { event: Event }) {
  const filing = useFiling(event);
  const res = filing.data?.data ?? null;
  const approved = statusRank(event.status.code) >= statusRank("approved");
  const failing = res?.filing.checks.filter((c) => !c.ok) ?? [];
  return (
    <Card padding="lg">
      <CardHeader
        eyebrow="ENGINE 2 · 서류"
        title="결재 대상 — 증권신고서"
        level={2}
        meta={res ? `v${res.filing.version} · ${formatDateTime(res.filing.createdAt)}` : undefined}
        action={
          <ButtonLink href="/issue/filing" size="sm" iconEnd={<ArrowRight />}>
            ③ 신고서 열기
          </ButtonLink>
        }
      />
      {filing.isPending ? (
        <Skeleton className="h-24" />
      ) : filing.isError ? (
        <LoadError what="신고서" error={filing.error} retry={() => filing.refetch()} />
      ) : !res ? (
        <Alert variant="warning" title="신고서 초안이 없습니다">
          <p>③ 증권신고서에서 초안을 만들고 필수 기재 누락을 없앤 뒤 보냅니다.</p>
        </Alert>
      ) : (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {filing.data?.from === "mock" && <FlagBadge kind="mock" label="목업 응답" />}
            {res.filing.kind === "issuer_original" ? (
              <Badge tone="neutral">{res.filing.kindLabel ?? "발행인(SPC) 원안"}</Badge>
            ) : approved ? (
              <Badge tone="success" icon={<CheckCircle2 />}>
                승인본 — 사람이 승인한 판
              </Badge>
            ) : (
              <>
                <AgentSourceBadges agent={res.agent} />
                <span className="text-xs text-fg-muted">
                  초안 — 사람이 승인하기 전까지 확정이 아닙니다
                </span>
              </>
            )}
          </div>
          <ChecklistSummary
            counts={{
              done: res.filing.summary.done,
              review: res.filing.summary.check,
              evidence: res.filing.summary.evidence,
              missing: res.filing.summary.missing,
            }}
            total={res.filing.summary.sections}
            {...(res.filing.summary.failedChecks !== undefined
              ? { failed: res.filing.summary.failedChecks }
              : {})}
          />
          {failing.length > 0 ? (
            <Alert variant="danger" title={`필수 기재 누락 ${failing.length}건 — 보낼 수 없습니다`}>
              <ul className="m-0 list-disc pl-4">
                {failing.map((c) => (
                  <li key={c.key}>
                    <strong>{c.label}</strong> — {c.message}
                  </li>
                ))}
              </ul>
            </Alert>
          ) : (
            <p className="m-0 flex items-center gap-1.5 text-sm text-fg-body">
              <CheckCircle2 aria-hidden className="size-4 text-success" />
              필수 기재 점검 {res.filing.checks.length}건 모두 통과(규칙 점검)
            </p>
          )}
          {failing.length > 0 && (
            <p className="m-0 flex items-center gap-1.5 text-xs text-fg-muted">
              <XCircle aria-hidden className="size-3.5 text-danger" />③ 에서 기재 사항을 보완해 새
              판을 만들면 풀립니다.
            </p>
          )}
        </div>
      )}
    </Card>
  );
}
