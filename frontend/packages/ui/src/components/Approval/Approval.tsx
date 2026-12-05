import { CheckCircle2, Clock, Info, type LucideIcon, XCircle } from "lucide-react";
import type { ReactNode } from "react";
import { cx } from "../../utils/cx";
import { Badge, type BadgeTone } from "../Badge/Badge";

export type ApprovalStatus = "waiting" | "approved" | "rejected";

export const approvalStatus: Record<
  ApprovalStatus,
  { label: string; tone: BadgeTone; Icon: LucideIcon }
> = {
  waiting: { label: "Checker 대기", tone: "warning", Icon: Clock },
  approved: { label: "승인", tone: "success", Icon: CheckCircle2 },
  rejected: { label: "반려", tone: "danger", Icon: XCircle },
};

export interface ApprovalItemProps {
  /** 예: APR-0418. 결재 번호가 없는 승인 게이트(S5)는 생략 */
  code?: string;
  title: ReactNode;
  /** 요청한 사람(Maker) · 승인할 사람(Checker) — 같은 사람이면 안 된다 */
  maker?: ReactNode;
  checker?: ReactNode;
  status: ApprovalStatus;
  /** 둘째 줄(예: 증권신고서 v3 · 필수 점검 7/7 통과) */
  detail?: ReactNode;
  /** 요청 · 승인 시각(예: 2026.12.07 14:02) — 상태 배지 옆 */
  time?: string;
  /** Checker 에게만 보이는 단추(승인 · 반려) */
  actions?: ReactNode;
  /**
   * 단추가 없을 때 그 이유(예: 요청한 사람(Maker)은 승인할 수 없습니다. 증권사(Checker) 계정으로 승인합니다.).
   * actions 가 있으면 보이지 않는다
   */
  actionNote?: ReactNode;
  className?: string;
}

/** 결재 칸(Maker / Checker). 처리 주체 분리를 글자로 보인다 */
export function ApprovalItem({
  code,
  title,
  maker,
  checker,
  status,
  detail,
  time,
  actions,
  actionNote,
  className,
}: ApprovalItemProps) {
  const s = approvalStatus[status];
  return (
    <div
      className={cx(
        "flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line py-2.5 last:border-b-0",
        className,
      )}
    >
      {code && <code className="w-20 shrink-0 font-mono text-xs text-fg-muted">{code}</code>}
      {/* 좁은 칸(콘솔 4단 · 모바일)에서는 상태 배지 줄이 다음 줄로 내려가 내용이 한 글자 폭으로 눌리지 않게 */}
      <div className="min-w-48 flex-1">
        <p className="m-0 text-sm text-fg">{title}</p>
        {(maker || checker) && (
          <p className="m-0 mt-0.5 text-xs text-fg-muted">
            {maker && <>Maker {maker}</>}
            {maker && checker && " → "}
            {checker && <>Checker {checker}</>}
          </p>
        )}
        {detail && <p className="m-0 mt-0.5 text-xs text-fg-body">{detail}</p>}
      </div>
      <span className="flex shrink-0 items-center gap-2">
        {time && <span className="text-2xs tabular-nums text-fg-muted">{time}</span>}
        <Badge tone={s.tone} icon={<s.Icon />}>
          {s.label}
        </Badge>
      </span>
      {actions && <div className="flex gap-2">{actions}</div>}
      {!actions && actionNote && (
        <p className="m-0 flex w-full items-start gap-1.5 text-xs text-fg-body">
          <Info aria-hidden className="mt-0.5 size-3.5 shrink-0 text-fg-muted" />
          <span>{actionNote}</span>
        </p>
      )}
    </div>
  );
}
