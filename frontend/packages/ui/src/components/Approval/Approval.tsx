import { CheckCircle2, Clock, type LucideIcon, XCircle } from "lucide-react";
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
  /** 예: APR-0418 */
  code: string;
  title: ReactNode;
  /** 요청한 사람(Maker) · 승인할 사람(Checker) — 같은 사람이면 안 된다 */
  maker?: ReactNode;
  checker?: ReactNode;
  status: ApprovalStatus;
  /** Checker 에게만 보이는 단추(승인 · 반려) */
  actions?: ReactNode;
  className?: string;
}

/** 결재 칸(Maker / Checker). 처리 주체 분리를 글자로 보인다 */
export function ApprovalItem({
  code,
  title,
  maker,
  checker,
  status,
  actions,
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
      <code className="w-20 shrink-0 font-mono text-xs text-fg-muted">{code}</code>
      <div className="min-w-0 flex-1">
        <p className="m-0 text-sm text-fg">{title}</p>
        {(maker || checker) && (
          <p className="m-0 mt-0.5 text-xs text-fg-muted">
            {maker && <>Maker {maker}</>}
            {maker && checker && " → "}
            {checker && <>Checker {checker}</>}
          </p>
        )}
      </div>
      <Badge tone={s.tone} icon={<s.Icon />}>
        {s.label}
      </Badge>
      {actions && <div className="flex gap-2">{actions}</div>}
    </div>
  );
}
