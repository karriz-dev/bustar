import { AppHeader, ButtonLink, EmptyState, FlagBadge, FundFlow, Skeleton } from "@bustar/ui";
import { Landmark, Lock } from "lucide-react";
import type { ReactNode } from "react";
import { isApiError } from "../../api/client";
import { useTrust } from "../../api/queries/trust";
import type { Event, StatusCode, TrustResponse } from "../../api/types";
import { statusRank } from "../../lib/permissions";
import { LoadError, StatusBadge } from "../score/view";
import { ConsolePage } from "../shell/ConsoleShell";
import { EventPicker, useCurrentEvent } from "../shell/currentEvent";
import { flowCurrent } from "./model";

/*
 * TRUST · 신탁 세 화면의 공통 틀(design.md 12.19): 머리(제목 · 종목 · 신탁 모의 배지) → 자금 흐름 띠(지금 칸 = 서버 신탁 단계) → 본문.
 * 원장 · 인출 · 정산 요청은 GET /events/{id}/trust 한 번으로 읽는다(api.md §0.15.2). 막는 것은 서버다.
 */

/** 본문이 쓰는 종목 값 — id · 상태 · allowedActions 만(시험에서 신탁 응답의 event 를 그대로 넣을 수 있게) */
export type TrustEvent = Pick<Event, "id" | "status" | "allowedActions">;

export interface TrustBodyProps {
  event: TrustEvent;
  trust: TrustResponse;
}

export function TrustScreen({
  title,
  opensAt,
  lockedText,
  lockedAction,
  children,
}: {
  title: string;
  /** 이 상태 전이면 잠김 안내(메뉴의 opensAt 과 같게). 없으면 늘 연다 */
  opensAt?: StatusCode;
  lockedText?: string;
  lockedAction?: ReactNode;
  children: (props: TrustBodyProps) => ReactNode;
}) {
  const { list, detail, event } = useCurrentEvent();
  const locked = event && opensAt ? statusRank(event.status.code) < statusRank(opensAt) : false;
  return (
    <ConsolePage
      header={
        <AppHeader
          variant="console"
          title={title}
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
              <FlagBadge kind="mock" label="신탁 · 모의 연동" />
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
          title={lockedText ?? "앞 단계 뒤에 열립니다"}
          description={`지금 상태는 "${event.status.label}"입니다.`}
          {...(lockedAction ? { action: lockedAction } : {})}
        />
      ) : (
        <TrustLoader key={event.id} event={event}>
          {children}
        </TrustLoader>
      )}
    </ConsolePage>
  );
}

function TrustLoader({
  event,
  children,
}: {
  event: Event;
  children: (props: TrustBodyProps) => ReactNode;
}) {
  const q = useTrust(event.id);
  if (q.isPending) {
    return (
      <div className="flex flex-col gap-5">
        <Skeleton className="h-24" />
        <Skeleton className="h-96" />
        <span role="status" className="sr-only">
          신탁 계좌를 불러오는 중
        </span>
      </div>
    );
  }
  if (q.isError) {
    // 축제(v7) 종목이 아니면 신탁 원장이 없다(409 STATE_CONFLICT · not_festival)
    if (isApiError(q.error, "STATE_CONFLICT") && q.error.details?.reason === "not_festival") {
      return (
        <EmptyState
          icon={<Landmark />}
          title="신탁 계좌(모의)는 축제 종목에만 있습니다"
          description="이 종목은 신탁 원장 · 마일스톤 인출이 없는 이전 흐름입니다. 정산은 정산 · 분배 화면에서 봅니다."
          action={<ButtonLink href="/operate/settlement">정산 · 분배로</ButtonLink>}
        />
      );
    }
    return <LoadError what="신탁 계좌" error={q.error} retry={() => q.refetch()} />;
  }
  const trust = q.data;
  return (
    <div className="flex flex-col gap-5">
      <FundFlow
        current={flowCurrent(trust.stage.code, Boolean(trust.settlementRequest))}
        label={`자금 흐름 — 지금: ${trust.stage.label}`}
      />
      {children({ event, trust })}
    </div>
  );
}
