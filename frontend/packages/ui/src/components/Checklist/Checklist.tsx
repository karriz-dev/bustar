import {
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  type LucideIcon,
  Paperclip,
  XCircle,
} from "lucide-react";
import type { ReactNode } from "react";
import { cx } from "../../utils/cx";
import { Badge, type BadgeTone } from "../Badge/Badge";

/** 신고서 항목 상태(04①): 작성완료 · 확인필요 · 근거첨부 · 누락 */
export type ChecklistStatus = "done" | "review" | "evidence" | "missing";

export const checklistStatus: Record<
  ChecklistStatus,
  { label: string; tone: BadgeTone; Icon: LucideIcon; iconClass: string }
> = {
  done: { label: "작성완료", tone: "success", Icon: CheckCircle2, iconClass: "text-success" },
  review: { label: "확인필요", tone: "warning", Icon: AlertTriangle, iconClass: "text-warning" },
  evidence: { label: "근거첨부", tone: "neutral", Icon: Paperclip, iconClass: "text-fg-muted" },
  missing: { label: "누락", tone: "danger", Icon: XCircle, iconClass: "text-danger" },
};

export interface ChecklistItemProps {
  label: ReactNode;
  status: ChecklistStatus;
  /** 둘째 줄(예: 근거 사례 · 누락 사유) */
  detail?: ReactNode;
  /** 있으면 줄 전체가 버튼이 된다(해당 항목 열기) */
  onSelect?: () => void;
  selected?: boolean;
}

export function ChecklistItem({ label, status, detail, onSelect, selected }: ChecklistItemProps) {
  const s = checklistStatus[status];
  const body = (
    <>
      <span className="min-w-0 flex-1">
        <span
          className={cx(
            "block text-sm",
            status === "missing" ? "font-semibold text-fg" : "text-fg-body",
          )}
        >
          {label}
        </span>
        {detail && <span className="mt-0.5 block text-xs text-fg-muted">{detail}</span>}
      </span>
      <Badge tone={s.tone} icon={<s.Icon />}>
        {s.label}
      </Badge>
      {onSelect && <ChevronRight aria-hidden className="size-4 shrink-0 text-fg-muted" />}
    </>
  );
  return (
    <li className="border-b border-line last:border-b-0">
      {onSelect ? (
        <button
          type="button"
          onClick={onSelect}
          aria-current={selected || undefined}
          className={cx(
            "flex min-h-11 w-full items-center gap-3 px-2.5 py-2 text-left transition-colors duration-(--bx-dur-fast) hover:bg-surface-2",
            selected && "bg-surface-2",
          )}
        >
          {body}
        </button>
      ) : (
        <div className="flex min-h-11 items-center gap-3 px-2.5 py-2">{body}</div>
      )}
    </li>
  );
}

export interface ChecklistProps {
  /** 목록 이름(낭독기용) */
  label: string;
  children: ReactNode;
  className?: string;
}

export function Checklist({ label, children, className }: ChecklistProps) {
  return (
    <ul aria-label={label} className={cx("m-0 list-none p-0", className)}>
      {children}
    </ul>
  );
}

/** 상태별 개수 요약(예: 작성완료 5 · 확인필요 1 · 근거첨부 1 · 누락 1) */
export function ChecklistSummary({ counts }: { counts: Partial<Record<ChecklistStatus, number>> }) {
  const order: ChecklistStatus[] = ["done", "review", "evidence", "missing"];
  return (
    <p className="m-0 flex flex-wrap gap-x-3 gap-y-1 text-xs text-fg-body">
      {order
        .filter((k) => (counts[k] ?? 0) > 0)
        .map((k) => {
          const s = checklistStatus[k];
          return (
            <span key={k} className="inline-flex items-center gap-1">
              <s.Icon aria-hidden className={cx("size-3.5", s.iconClass)} />
              {s.label} <strong className="tabular-nums text-fg">{counts[k]}</strong>
            </span>
          );
        })}
    </p>
  );
}
