import {
  Alert,
  AppHeader,
  ApprovalItem,
  type ApprovalStatus,
  Button,
  ButtonLink,
  Card,
  CardHeader,
  ConfirmDialog,
  EmptyState,
  FlagBadge,
  formatShares,
  formatWon,
  Skeleton,
} from "@bustar/ui";
import { ArrowRight, Lock, Stamp } from "lucide-react";
import { useState } from "react";
import { ApiError, errorMessage } from "../../api/client";
import { useFiling } from "../../api/queries/agent";
import { useApprove } from "../../api/queries/approval";
import type { Event } from "../../api/types";
import { formatDateTime } from "../../lib/format";
import { canDo, statusRank } from "../../lib/permissions";
import { ROLE_NAME } from "../../lib/roles";
import { useSession } from "../../stores/session";
import { LoadError, StatusBadge } from "../score/view";
import { ConsolePage } from "../shell/ConsoleShell";
import { EventPicker, useCurrentEvent } from "../shell/currentEvent";
import { SwitchAccountButton } from "../shell/SwitchAccount";
import { DisclosedMetrics } from "./DisclosedMetrics";
import { FilingStatusCard } from "./FilingStatusCard";

/*
 * ⑤ 승인 · 제출(S5) — docs/api.md §5.2. 광고 심사 → 승인. Maker(광고 심사로 보낸 사람 — 발행사)와
 * Checker(승인하는 사람 — 증권사)가 같으면 서버가 409 MAKER_CHECKER 로 막는다. 화면은 결과만 그린다.
 * 승인되면 공개 종목에 투자 정보가 실리고(§5.1, D-24) STAR Launch 가 열린다(승인 전 발행은 서버가 409).
 * DART 제출은 모의 연동이다.
 */

function ApproveErrorText({ error }: { error: unknown }) {
  if (error instanceof ApiError && error.code === "ADS_NOT_REVIEWED") {
    const codes = Array.isArray(error.details?.pendingCodes) ? error.details.pendingCodes : [];
    return (
      <>
        <p className="m-0">{error.message}</p>
        {codes.length > 0 && (
          <p className="m-0 mt-1 font-mono text-xs text-fg-muted">
            미심사 {codes.map(String).join(" · ")}
          </p>
        )}
        <div className="mt-2">
          <ButtonLink href="/issue/ad-review" size="sm" iconEnd={<ArrowRight />}>
            ④ 광고 심사에서 분류하기
          </ButtonLink>
        </div>
      </>
    );
  }
  if (error instanceof ApiError && error.code === "FILING_INCOMPLETE") {
    const failed = Array.isArray(error.details?.failedChecks) ? error.details.failedChecks : [];
    return (
      <>
        <p className="m-0">{error.message}</p>
        {failed.length > 0 && (
          <p className="m-0 mt-1 font-mono text-xs text-fg-muted">
            {failed.map(String).join(" · ")}
          </p>
        )}
      </>
    );
  }
  return <p className="m-0">{errorMessage(error)}</p>;
}

function ApprovalBody({ event }: { event: Event }) {
  const user = useSession((s) => s.user);
  const role = user?.role;
  const approve = useApprove(event.id);
  const approved = statusRank(event.status.code) >= statusRank("approved");
  const status: ApprovalStatus = approved ? "approved" : "waiting";
  const canApprove = canDo(event, role, "approve");
  const result = approve.data;
  // design.md 12.5 — 승인은 확인 창을 거친다(제목에 결재 대상 신고서 판)
  const [confirmOpen, setConfirmOpen] = useState(false);
  const filingVersion = useFiling(event).data?.data?.filing.version;
  const makerChecker = approve.error instanceof ApiError && approve.error.code === "MAKER_CHECKER";

  return (
    <div className="grid grid-cols-12 gap-5">
      <div className="col-span-7 flex flex-col gap-5">
        <Card padding="lg">
          <CardHeader
            eyebrow="MAKER / CHECKER · 결재"
            title="증권신고서 승인 · 제출"
            level={2}
            meta={<FlagBadge kind="mock" label="DART 제출 · 모의 연동" />}
          />
          <p className="m-0 mb-3 text-sm text-fg-body">
            AI 가 쓴 신고서와 광고 분류는 사람이 승인해야 확정됩니다. 광고 심사로 보낸 사람(Maker)과
            승인하는 사람(Checker)은 달라야 하고, 같으면 서버가 막습니다.
          </p>
          <ApprovalItem
            code={event.code}
            title={`${event.name} — 증권신고서 승인`}
            maker={ROLE_NAME.issuer}
            checker={ROLE_NAME.broker}
            status={status}
            {...(result
              ? {
                  time: formatDateTime(result.approval.approvedAt),
                  detail: `증권신고서 v${result.approval.filingVersion} 승인`,
                }
              : {})}
            {...(canApprove && !approved
              ? {
                  actions: (
                    <Button
                      variant="primary"
                      size="sm"
                      iconStart={<Stamp />}
                      loading={approve.isPending}
                      onClick={() => setConfirmOpen(true)}
                    >
                      승인
                    </Button>
                  ),
                }
              : {})}
            {...(!approved && !canApprove
              ? {
                  actionNote:
                    role === "issuer"
                      ? "광고 심사로 보낸 발행인(SPC · Maker)은 승인할 수 없습니다. 승인은 증권사(Checker) 계정으로 합니다."
                      : "승인은 증권사(Checker)가 합니다.",
                }
              : {})}
          />
          {!approved && !canApprove && role !== "broker" && (
            <div className="mt-3 flex justify-end">
              <SwitchAccountButton username="broker" label="증권사로 바꿔 승인" />
            </div>
          )}
          {approve.isError && (
            <div className="mt-3">
              <Alert
                variant="danger"
                title={
                  makerChecker ? "같은 사람이 보내고 승인할 수 없습니다" : "승인하지 못했습니다"
                }
                live
              >
                <ApproveErrorText error={approve.error} />
                {makerChecker && (
                  <div className="mt-2">
                    <SwitchAccountButton username="broker" label="증권사로 바꿔 승인" />
                  </div>
                )}
              </Alert>
            </div>
          )}
          {result && (
            <div className="mt-3">
              <Alert variant="success" title="승인했습니다" live>
                <p className="m-0">
                  신고서 v{result.approval.filingVersion} ·{" "}
                  {formatDateTime(result.approval.approvedAt)} · 승인한 사람:{" "}
                  {user?.displayName ?? "지금 계정"}. 투자자 앱에 투자 정보가 공시되고 STAR Launch
                  가 열렸습니다.
                </p>
              </Alert>
            </div>
          )}
          {approved && (
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <ButtonLink href="/issue/launch" variant="primary" iconEnd={<ArrowRight />}>
                STAR Launch 로 — 발행
              </ButtonLink>
              <span className="text-xs text-fg-muted">
                승인된 값({formatShares(event.offering.units, "short")} · 1주{" "}
                {formatWon(event.offering.unitPrice)})으로 발행합니다.
              </span>
            </div>
          )}
        </Card>
        <FilingStatusCard event={event} />
      </div>
      <ConfirmDialog
        open={confirmOpen}
        onClose={() => {
          if (!approve.isPending) setConfirmOpen(false);
        }}
        title={
          filingVersion ? `증권신고서 v${filingVersion} 를 승인할까요?` : "증권신고서를 승인할까요?"
        }
        description="승인하면 공개 종목 페이지에 손익분기 · 원금 손실 시작 판매율이 공시되고 발행할 수 있습니다."
        confirmLabel="승인"
        loading={approve.isPending}
        onConfirm={() => approve.mutate(undefined, { onSettled: () => setConfirmOpen(false) })}
      />
      <div className="col-span-5">
        <DisclosedMetrics event={event} />
      </div>
    </div>
  );
}

/** 발행 콘솔 ⑤ 승인 · 제출 — design.md 12.3 · docs/api.md §5.2 */
export function ApprovalPage() {
  const { list, detail, event } = useCurrentEvent();
  const locked = event && statusRank(event.status.code) < statusRank("ad_review");
  return (
    <ConsolePage
      header={
        <AppHeader
          variant="console"
          title="⑤ 승인 · 제출"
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
          title="④ 광고 심사 뒤에 열립니다"
          description={`지금 상태는 "${event.status.label}"입니다. ④ 광고 심사에서 발행인(SPC)이 신고서를 광고 심사로 보내면 증권사가 여기서 승인합니다.`}
          action={<ButtonLink href="/issue/ad-review">④ 광고 심사로</ButtonLink>}
        />
      ) : (
        <ApprovalBody key={event.id} event={event} />
      )}
    </ConsolePage>
  );
}
