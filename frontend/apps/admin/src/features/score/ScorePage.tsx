import {
  Alert,
  AppHeader,
  ButtonLink,
  Card,
  CardHeader,
  Checklist,
  ChecklistItem,
  ChecklistSummary,
  EmptyState,
  FlagBadge,
  Skeleton,
} from "@bustar/ui";
import { ArrowRight, FilePlus2 } from "lucide-react";
import { useState } from "react";
import { useFiling } from "../../api/queries/agent";
import type { Event } from "../../api/types";
import { statusRank } from "../../lib/permissions";
import { useSession } from "../../stores/session";
import { AgentSourceBadges } from "../agent/AgentSource";
import { ConsolePage } from "../shell/ConsoleShell";
import { EventPicker, useCurrentEvent } from "../shell/currentEvent";
import { ScoreCard } from "./ScoreCard";
import { SimulationColumn } from "./SimulationColumn";
import { type BoostSelection, LoadError, StatusBadge, sameSelection, savedSelection } from "./view";

const checklistOf = {
  done: "done",
  check: "review",
  evidence: "evidence",
  missing: "missing",
} as const;

/** 아래 12단: 신고서 초안 요약(design.md 12.4) — 자세한 화면은 ③ 증권신고서 */
function FilingSummary({ event }: { event: Event }) {
  const ready = statusRank(event.status.code) >= statusRank("structured");
  const filing = useFiling(ready ? event : undefined);
  const res = filing.data?.data ?? null;
  return (
    <Card className="col-span-12" padding="lg">
      <CardHeader
        eyebrow="ENGINE 2 · 서류"
        title="증권신고서 초안"
        level={2}
        meta={res ? `v${res.filing.version}` : undefined}
        action={
          ready && (
            <ButtonLink href="/issue/filing" size="sm" iconEnd={<ArrowRight />}>
              ③ 증권신고서 열기
            </ButtonLink>
          )
        }
      />
      {!ready ? (
        <p className="m-0 text-sm text-fg-body">
          구조 설계를 확정하면 STAR Agent 가 목차 8개 초안을 쓰고 필수 기재 누락을 점검합니다. 원금
          손실 시작 판매율은 이 화면의 채점 결과에서 그대로 옮깁니다.
        </p>
      ) : filing.isPending ? (
        <Skeleton className="h-24" />
      ) : filing.isError ? (
        <LoadError what="신고서 요약" error={filing.error} retry={() => filing.refetch()} />
      ) : !res ? (
        <p className="m-0 text-sm text-fg-body">
          아직 신고서 초안이 없습니다. ③ 증권신고서에서 만듭니다.
          {filing.data?.from === "mock" && " (M2 주소 연결 전 — 목업)"}
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {filing.data?.from === "mock" && <FlagBadge kind="mock" label="목업 응답" />}
            <AgentSourceBadges agent={res.agent} />
            <ChecklistSummary
              counts={{
                done: res.filing.summary.done,
                review: res.filing.summary.check,
                evidence: res.filing.summary.evidence,
                missing: res.filing.summary.missing,
              }}
            />
          </div>
          <Checklist label="신고서 목차" className="grid grid-cols-2 gap-x-6">
            {[...res.filing.sections]
              .sort((a, b) => a.no - b.no)
              .map((s) => (
                <ChecklistItem
                  key={s.key}
                  label={`${s.no}. ${s.title}`}
                  status={checklistOf[s.status.code]}
                />
              ))}
          </Checklist>
        </div>
      )}
    </Card>
  );
}

/** 종목 하나의 본문. 보강 선택은 화면 상태 — 종목 · 입력 버전이 바뀌면 처음(저장된 값)부터 */
function ScoreBody({ event }: { event: Event }) {
  const role = useSession((s) => s.user?.role);
  const saved: BoostSelection | null = event.input ? savedSelection(event.input) : null;
  const [sel, setSel] = useState<BoostSelection | null>(saved);
  const current = sel ?? saved;
  if (!current) {
    // 상세 응답에는 늘 input 이 실린다(§4.6) — 없으면 계약과 다르다
    return (
      <Alert variant="danger" title="채점 입력을 받지 못했습니다">
        <p>종목 상세 응답에 입력(input)이 없습니다. 새로 고침한 뒤에도 같으면 알려 주세요.</p>
      </Alert>
    );
  }
  const comparing = saved !== null && !sameSelection(current, saved);
  return (
    <div className="grid grid-cols-12 gap-5">
      <ScoreCard event={event} userRole={role} sel={current} onSelChange={setSel} />
      <SimulationColumn eventId={event.id} comparing={comparing} />
      <FilingSummary event={event} />
    </div>
  );
}

/** 발행 콘솔 ① STAR Score — design.md 12.4 · docs/api.md §4(M1) */
export function ScorePage() {
  const { list, detail, event } = useCurrentEvent();
  const empty = list.isSuccess && list.data.items.length === 0;
  return (
    <ConsolePage
      header={
        <AppHeader
          variant="console"
          title="① STAR Score"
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
          description="행사를 등록하면 저장된 입력으로 채점합니다."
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
      ) : (
        <ScoreBody key={`${event.id}-${event.inputVersion}`} event={event} />
      )}
    </ConsolePage>
  );
}
