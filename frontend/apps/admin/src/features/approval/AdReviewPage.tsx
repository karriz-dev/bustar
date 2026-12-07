import {
  Alert,
  AppHeader,
  Button,
  ButtonLink,
  Card,
  CardHeader,
  EmptyState,
  FlagBadge,
  Skeleton,
} from "@bustar/ui";
import { ArrowRight, Lock, Send } from "lucide-react";
import { ApiError, errorMessage } from "../../api/client";
import { useSubmitAds } from "../../api/queries/approval";
import type { Event } from "../../api/types";
import { canDo, statusRank } from "../../lib/permissions";
import { useSession } from "../../stores/session";
import { AdClassifyCard } from "../adreview/AdClassifyCard";
import { LoadError, StatusBadge } from "../score/view";
import { ConsolePage } from "../shell/ConsoleShell";
import { EventPicker, useCurrentEvent } from "../shell/currentEvent";
import { SwitchAccountButton } from "../shell/SwitchAccount";
import { FilingStatusCard } from "./FilingStatusCard";

/*
 * ④ 광고 심사(S4 · S5 앞) — 홍보 문구 3분류(T10) + 광고 심사로 보내기(T11, docs/api.md §5.2).
 * 광고 심사로 보내는 사람이 Maker(발행사 · 운영자)다. 신고서 필수 점검이 모두 통과해야 서버가 받는다(409 FILING_INCOMPLETE).
 */

function SubmitError({ error }: { error: unknown }) {
  const failed =
    error instanceof ApiError && Array.isArray(error.details?.failedChecks)
      ? error.details.failedChecks.map(String)
      : [];
  return (
    <Alert variant="danger" title="광고 심사로 보내지 못했습니다" live>
      <p className="m-0">{errorMessage(error)}</p>
      {failed.length > 0 && (
        <p className="m-0 mt-1 font-mono text-xs text-fg-muted">{failed.join(" · ")}</p>
      )}
      {error instanceof ApiError &&
        (error.code === "FILING_INCOMPLETE" || error.code === "FILING_NOT_FOUND") && (
          <div className="mt-2">
            <ButtonLink href="/issue/filing" size="sm" iconEnd={<ArrowRight />}>
              ③ 증권신고서에서 고치기
            </ButtonLink>
          </div>
        )}
    </Alert>
  );
}

function SubmitCard({ event }: { event: Event }) {
  const role = useSession((s) => s.user?.role);
  const submit = useSubmitAds(event.id);
  const inReview = event.status.code === "ad_review";
  const past = statusRank(event.status.code) > statusRank("ad_review");
  const canSubmit = canDo(event, role, "submit_ads") && event.status.code === "filing_draft";
  return (
    <Card padding="lg">
      <CardHeader eyebrow="MAKER · 요청" title="광고 심사로 보내기" level={2} />
      {past ? (
        <p className="m-0 text-sm text-fg-body">
          승인까지 끝난 종목입니다. 다음 단계는 STAR Launch(발행)입니다.
        </p>
      ) : inReview ? (
        <div className="flex flex-col gap-3">
          <Alert variant="info" title="광고 심사 중 — 증권사(Checker) 승인 대기">
            <p className="m-0">
              발행인(SPC)이 신고서와 홍보 문구를 광고 심사로 보냈습니다. ⑤ 승인 · 제출에서 증권사가
              승인합니다.
            </p>
          </Alert>
          <div>
            <ButtonLink href="/issue/approval" variant="primary" iconEnd={<ArrowRight />}>
              ⑤ 승인 · 제출로
            </ButtonLink>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <p className="m-0 text-sm text-fg-body">
            마지막 신고서 판과 홍보 문구 분류를 증권사 심사로 보냅니다. 보낸 사람이 Maker 로 남고,
            승인은 다른 사람(증권사 · Checker)이 합니다.
          </p>
          {canSubmit ? (
            <div>
              <Button
                variant="primary"
                iconStart={<Send />}
                loading={submit.isPending}
                onClick={() => submit.mutate()}
              >
                광고 심사로 보내기
              </Button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-3 rounded-md bg-surface-2 p-3">
              <p className="m-0 flex-1 text-sm text-fg-body">
                광고 심사로 보내기는 발행인(SPC · Maker)이 합니다.
              </p>
              {role !== "issuer" && role !== "operator" && (
                <SwitchAccountButton username="issuer" label="발행인(SPC)으로 바꿔 보내기" />
              )}
            </div>
          )}
          {submit.isError && <SubmitError error={submit.error} />}
        </div>
      )}
    </Card>
  );
}

/** 발행 콘솔 ④ 광고 심사 — design.md 12.3 · docs/api.md §5.2 */
export function AdReviewPage() {
  const { list, detail, event } = useCurrentEvent();
  const locked = event && statusRank(event.status.code) < statusRank("filing_draft");
  return (
    <ConsolePage
      header={
        <AppHeader
          variant="console"
          title="④ 광고 심사"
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
          title="③ 신고서 작성 뒤에 열립니다"
          description={`지금 상태는 "${event.status.label}"입니다. ③ 증권신고서에서 초안을 만들면 홍보 문구를 분류하고 광고 심사로 보냅니다.`}
          action={<ButtonLink href="/issue/filing">③ 증권신고서로</ButtonLink>}
        />
      ) : (
        <div key={event.id} className="grid grid-cols-12 gap-5">
          <div className="col-span-7">
            <AdClassifyCard event={event} />
          </div>
          <div className="col-span-5 flex flex-col gap-5">
            <SubmitCard event={event} />
            <FilingStatusCard event={event} />
          </div>
        </div>
      )}
    </ConsolePage>
  );
}
