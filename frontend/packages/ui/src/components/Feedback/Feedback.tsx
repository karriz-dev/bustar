import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  Info,
  Loader2,
  X,
} from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { cx } from "../../utils/cx";
import { LinkBase } from "../Link/Link";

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

export type ToastTone = "info" | "success" | "warning" | "danger";

const toastIcon = {
  info: Info,
  success: CheckCircle2,
  warning: AlertTriangle,
  danger: AlertOctagon,
} as const;
const toastIconClass = {
  info: "text-fg-body",
  success: "text-success",
  warning: "text-warning",
  danger: "text-danger",
} as const;

export interface ToastProps {
  tone?: ToastTone;
  /** 굵은 첫 줄 — 도착 알림의 제목(design.md 7.1 · 12.16). 없으면 children 한 줄 */
  title?: ReactNode;
  children?: ReactNode;
  /** tone 기본 아이콘 대신(도착 알림은 notificationTone(type).icon) */
  icon?: ReactNode;
  /** 있으면 아이콘 · 제목 · 본문 전체가 링크(UIProvider 로 주입한 라우터 링크) — 도착 알림의 link */
  href?: string;
  /** 본체를 누를 때. href 와 함께면 이동과 함께 불린다(토스트 닫기 등). href 가 없으면 본체가 단추 */
  onClick?: () => void;
  action?: ReactNode;
  onDismiss?: () => void;
  /**
   * ms. 주면 그 시간이 지나 onDismiss 를 부른다(도착 알림 6초 — NOTIFICATION_TOAST_MS).
   * 포인터 · 초점이 토스트 안에 있는 동안은 멈추고, 나가면 처음부터 다시 센다. 없으면 쓰는 쪽 타이머.
   */
  duration?: number;
}

/**
 * 잠깐 뜨는 결과 · 도착 알림. 되돌릴 수 없는 결과 · 오류의 유일한 알림으로 쓰지 않는다(화면에도 남긴다).
 * href · onClick 을 주면 본체가 하나의 링크 · 단추(끝에 ›), 닫기는 따로(44px).
 */
export function Toast({
  tone = "info",
  title,
  children,
  icon,
  href,
  onClick,
  action,
  onDismiss,
  duration,
}: ToastProps) {
  const Icon = toastIcon[tone] ?? Info;
  const pressable = href !== undefined || onClick !== undefined;
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const held = hovered || focused;
  const dismissRef = useRef(onDismiss);
  dismissRef.current = onDismiss;

  // 멈춤 감지(행동이 아니라 시간 세기만 — 누르는 것은 안의 링크 · 단추)
  const rootRef = useRef<HTMLDivElement>(null);
  const timed = Boolean(duration && duration > 0);
  useEffect(() => {
    const el = rootRef.current;
    if (!el || !timed) return;
    const enter = () => setHovered(true);
    const leave = () => setHovered(false);
    const focusIn = () => setFocused(true);
    const focusOut = (e: FocusEvent) => {
      if (!el.contains(e.relatedTarget as Node | null)) setFocused(false);
    };
    el.addEventListener("pointerenter", enter);
    el.addEventListener("pointerleave", leave);
    el.addEventListener("focusin", focusIn);
    el.addEventListener("focusout", focusOut);
    return () => {
      el.removeEventListener("pointerenter", enter);
      el.removeEventListener("pointerleave", leave);
      el.removeEventListener("focusin", focusIn);
      el.removeEventListener("focusout", focusOut);
    };
  }, [timed]);

  useEffect(() => {
    if (!duration || duration <= 0 || held) return;
    const t = window.setTimeout(() => dismissRef.current?.(), duration);
    return () => window.clearTimeout(t);
  }, [duration, held]);

  const glyph = (
    <span
      aria-hidden
      className={cx(
        "inline-flex shrink-0 [&>svg]:size-5",
        title && "mt-0.5",
        toastIconClass[tone] ?? toastIconClass.info,
      )}
    >
      {icon ?? <Icon />}
    </span>
  );
  const text = (
    <span className="block min-w-0 flex-1 text-sm">
      {title && <span className="block font-bold text-fg">{title}</span>}
      {children !== undefined && children !== null && (
        <span className={cx("block", title ? "text-fg-body" : "text-fg")}>{children}</span>
      )}
    </span>
  );
  const pressClass =
    "flex min-w-0 flex-1 items-start gap-3 rounded-sm px-3 py-2 text-left transition-colors duration-(--bx-dur-fast) hover:bg-surface-3";
  const chevron = (
    <ChevronRight aria-hidden className="size-4 shrink-0 self-center text-fg-muted" />
  );

  return (
    <div
      ref={rootRef}
      data-tone={tone}
      className={cx(
        "pointer-events-auto flex w-full rounded-md border border-line-strong bg-surface-2 shadow-overlay animate-fade-in",
        pressable ? "items-start gap-1 p-1" : "gap-3 px-4 py-3",
        !pressable && (title ? "items-start" : "items-center"),
      )}
    >
      {pressable ? (
        href !== undefined ? (
          <LinkBase href={href} onClick={onClick} className={pressClass}>
            {glyph}
            {text}
            {chevron}
          </LinkBase>
        ) : (
          <button type="button" onClick={onClick} className={pressClass}>
            {glyph}
            {text}
            {chevron}
          </button>
        )
      ) : (
        <>
          {glyph}
          {text}
        </>
      )}
      {action && <span className={cx("shrink-0", pressable && "self-center")}>{action}</span>}
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="알림 닫기"
          className={cx(
            "inline-flex size-(--bx-touch) shrink-0 items-center justify-center rounded-md text-fg-muted hover:bg-surface-3 hover:text-fg",
            !pressable && "-my-1.5 -mr-2.5",
          )}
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
   * app(기본): 투자자 앱 결과 토스트 — 아래 가운데, 내용 폭(480px), 아래 안전 영역.
   * app-top: 투자자 앱 도착 알림(실시간) — 머리말 바로 아래, 내용 폭. 하단 탭 · 하단 고정 행동 줄 · 원금 비보장 줄을 가리지 않게.
   * console: 백오피스 — 오른쪽 아래, 최대 400px, 끝에서 24px(사이드바 · 표를 가로지르지 않게).
   */
  placement?: "app" | "app-top" | "console";
  className?: string;
}

/** 토스트 자리(aria-live). 앱 뿌리에 늘 둔다(처음부터 있어야 읽힌다). 목록 상태는 쓰는 쪽이 가진다 */
export function ToastViewport({ children, placement = "app", className }: ToastViewportProps) {
  return (
    <div
      aria-live="polite"
      data-placement={placement}
      className={cx(
        "pointer-events-none fixed z-(--bx-z-toast) flex flex-col gap-2",
        placement === "console"
          ? "right-0 bottom-0 w-full max-w-toast p-6"
          : placement === "app-top"
            ? "inset-x-0 top-below-header mx-auto max-w-app px-4 pt-2"
            : "inset-x-0 bottom-0 mx-auto max-w-app p-4 pb-safe-3",
        className,
      )}
    >
      {children}
    </div>
  );
}
