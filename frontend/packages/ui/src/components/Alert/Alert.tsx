import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Info,
  type LucideIcon,
  ShieldAlert,
} from "lucide-react";
import type { ReactNode } from "react";
import { cx } from "../../utils/cx";

export type AlertVariant = "info" | "success" | "warning" | "danger" | "regulatory";

const styles: Record<AlertVariant, { box: string; icon: string; Icon: LucideIcon; sr: string }> = {
  info: { box: "border-line-strong bg-surface-2", icon: "text-fg-body", Icon: Info, sr: "안내" },
  success: {
    box: "border-success bg-success-soft",
    icon: "text-success",
    Icon: CheckCircle2,
    sr: "완료",
  },
  warning: {
    box: "border-warning bg-warning-soft",
    icon: "text-warning",
    Icon: AlertTriangle,
    sr: "주의",
  },
  danger: {
    box: "border-danger bg-danger-soft",
    icon: "text-danger",
    Icon: AlertOctagon,
    sr: "위험",
  },
  regulatory: {
    box: "border-line-strong bg-surface-2",
    icon: "text-fg",
    Icon: ShieldAlert,
    sr: "투자 위험 고지",
  },
};

export interface AlertProps {
  variant?: AlertVariant;
  title?: ReactNode;
  children?: ReactNode;
  /** 오른쪽 또는 아래 행동(예: 자세히 보기) */
  action?: ReactNode;
  /** 새로 생긴 오류처럼 즉시 읽혀야 할 때만 true(role="alert") */
  live?: boolean;
  className?: string;
}

/**
 * 알림 박스. regulatory(규제 고지)는 장식 없이 본문 크기 · 진한 글자로 둔다 —
 * 원금 비보장 · 손실 시작 판매율 · 투자 위험 고지는 이 변형을 쓴다.
 */
export function Alert({
  variant = "info",
  title,
  children,
  action,
  live = false,
  className,
}: AlertProps) {
  const s = styles[variant];
  const regulatory = variant === "regulatory";
  return (
    <div
      role={live ? "alert" : "note"}
      className={cx("flex gap-3 rounded-md border p-4", s.box, className)}
    >
      <s.Icon aria-hidden className={cx("mt-0.5 size-5 shrink-0", s.icon)} />
      <div className="min-w-0 flex-1">
        <span className="sr-only">{s.sr}: </span>
        {title && (
          <p className={cx("m-0 font-bold text-fg", regulatory ? "text-md" : "text-sm")}>{title}</p>
        )}
        {children && (
          <div
            className={cx(
              title && "mt-1",
              regulatory ? "text-sm text-fg" : "text-sm text-fg-body",
              "[&_p]:m-0",
            )}
          >
            {children}
          </div>
        )}
        {action && <div className="mt-3">{action}</div>}
      </div>
    </div>
  );
}

export interface DataNoticeProps {
  /** 기본: 화면 예시 · 가상 데이터 · 모의 연동 */
  items?: string[];
  /** bar: 화면 바닥글 띠 · inline: 카드 안 한 줄 */
  variant?: "bar" | "inline";
  className?: string;
}

/** 모든 화면의 "가상 데이터 · 모의 연동" 고지. 지우거나 흐리게(투명도 · 비활성 색) 하지 않는다 */
export function DataNotice({
  items = ["화면 예시", "가상 데이터", "모의 연동"],
  variant = "bar",
  className,
}: DataNoticeProps) {
  return (
    <p
      className={cx(
        "m-0 flex items-center gap-1.5 text-xs font-medium text-fg-muted",
        variant === "bar" && "justify-center border-t border-line bg-bg px-4 py-2",
        className,
      )}
    >
      <Info aria-hidden className="size-3.5 shrink-0" />
      <span>{items.join(" · ")}</span>
    </p>
  );
}
