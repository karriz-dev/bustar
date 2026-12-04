import {
  Alert,
  AppHeader,
  ButtonLink,
  Card,
  CardHeader,
  EmptyState,
  FlagBadge,
  Skeleton,
} from "@bustar/ui";
import { FilePlus2, FileText } from "lucide-react";
import { useState } from "react";
import type { Event } from "../../api/types";
import { useSession } from "../../stores/session";
import { ConsolePage } from "../shell/ConsoleShell";
import { EventPicker, useCurrentEvent } from "../shell/currentEvent";
import { ScoreCard } from "./ScoreCard";
import { SimulationColumn } from "./SimulationColumn";
import { type BoostSelection, LoadError, StatusBadge, sameSelection, savedSelection } from "./view";

/** 아래 12단: 신고서 초안 요약 자리 — M2(12-07) 계약 전이라 비워 둔다(목업 값을 그리지 않는다) */
function FilingSummary() {
  return (
    <Card className="col-span-12" padding="lg">
      <CardHeader eyebrow="ENGINE 2 · 서류" title="증권신고서 초안" level={2} />
      <EmptyState
        icon={<FileText />}
        title="신고서 초안은 아직 연결 전입니다"
        description="STAR Agent 의 목차 · 누락 점검 · 정정 diff 는 M2 계약(12-07)이 나오면 이 자리에 요약됩니다. 원금 손실 시작 판매율은 이 화면의 채점 결과에서 그대로 옮깁니다."
      />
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
      <FilingSummary />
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
