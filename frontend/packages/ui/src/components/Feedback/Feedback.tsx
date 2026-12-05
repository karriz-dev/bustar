import { AlertOctagon, CheckCircle2, Info, Loader2, X } from "lucide-react";
import type { ReactNode } from "react";
import { cx } from "../../utils/cx";

/* ---------- 빈 상태 ---------- */

export interface EmptyStateProps {
  icon?: ReactNode;
  title: ReactNode;
  /** 왜 비었는지 · 무엇을 하면 채워지는지 */
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({ icon, title, description, action, className }: EmptyStateProps) {
  return (
    <div className={cx("flex flex-col items-center gap-2 px-6 py-10 text-center", className)}>
      {icon && (
        <span
          aria-hidden
          className="mb-1 inline-flex size-12 items-center justify-center rounded-full bg-surface-2 text-fg-muted [&>svg]:size-6"
        >
          {icon}
        </span>
      )}
      <p className="m-0 text-md font-bold text-fg">{title}</p>
      {description && <p className="m-0 max-w-sm text-sm text-fg-body">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

/* ---------- 불러오는 중 ---------- */

export function Spinner({
  label = "불러오는 중",
  className,
}: {
  label?: string;
  className?: string;
}) {
  return (
    <span
      role="status"
      className={cx("inline-flex items-center gap-2 text-sm text-fg-body", className)}
    >
      <Loader2 aria-hidden className="size-4 animate-spin text-fg-muted" />
      <span>{label}</span>
    </span>
  );
}

/** 자리 잡기 막대. 크기는 className 으로(h-4 w-24 등) */
export function Skeleton({ className }: { className?: string }) {
  return (
    <span aria-hidden className={cx("block animate-pulse rounded-sm bg-surface-3", className)} />
  );
}

/* ---------- 토스트 ---------- */

export type ToastTone = "info" | "success" | "danger";

const toastIcon = { info: Info, success: CheckCircle2, danger: AlertOctagon } as const;
const toastIconClass = {
  info: "text-fg-body",
  success: "text-success",
  danger: "text-danger",
} as const;

export interface ToastProps {
  tone?: ToastTone;
  children: ReactNode;
  action?: ReactNode;
  onDismiss?: () => void;
}

/** 잠깐 뜨는 결과 알림. 되돌릴 수 없는 결과 · 오류의 유일한 알림으로 쓰지 않는다(화면에도 남긴다) */
export function Toast({ tone = "info", children, action, onDismiss }: ToastProps) {
  const Icon = toastIcon[tone];
  return (
    <div className="pointer-events-auto flex w-full items-center gap-3 rounded-md border border-line-strong bg-surface-2 px-4 py-3 shadow-overlay animate-fade-in">
      <Icon aria-hidden className={cx("size-5 shrink-0", toastIconClass[tone])} />
      <div className="min-w-0 flex-1 text-sm text-fg">{children}</div>
      {action}
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="알림 닫기"
          className="-mr-1 inline-flex size-8 items-center justify-center rounded-md text-fg-muted hover:bg-surface-3 hover:text-fg"
        >
          <X aria-hidden className="size-4" />
        </button>
      )}
    </div>
  );
}

export interface ToastViewportProps {
  children?: ReactNode;
  /**
   * app(기본): 투자자 앱 — 아래 가운데, 내용 폭(480px), 아래 안전 영역.
   * console: 백오피스 — 오른쪽 아래, 최대 400px, 끝에서 24px(사이드바 · 표를 가로지르지 않게).
   */
  placement?: "app" | "console";
  className?: string;
}

/** 토스트 자리(aria-live). 앱 바닥에 하나 둔다. 목록 상태는 쓰는 쪽이 가진다 */
export function ToastViewport({ children, placement = "app", className }: ToastViewportProps) {
  return (
    <div
      aria-live="polite"
      className={cx(
        "pointer-events-none fixed z-(--bx-z-toast) flex flex-col gap-2",
        placement === "console"
          ? "right-0 bottom-0 w-full max-w-toast p-6"
          : "inset-x-0 bottom-0 mx-auto max-w-app p-4 pb-safe-3",
        className,
      )}
    >
      {children}
    </div>
  );
}
