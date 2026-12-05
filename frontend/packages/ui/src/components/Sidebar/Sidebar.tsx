import { Check, Lock } from "lucide-react";
import type { ReactNode } from "react";
import { cx } from "../../utils/cx";
import { LinkBase } from "../Link/Link";

export interface SidebarItem {
  id: string;
  label: ReactNode;
  /** 발행 단계 번호(① STAR Score …) */
  step?: number;
  icon?: ReactNode;
  /** 있으면 링크(UIProvider 로 주입한 라우터 링크), 없으면 단추 + onNavigate */
  href?: string;
  /** done: 끝난 단계(✓) · locked: 앞 단계 승인 전(자물쇠 + 이유) */
  status?: "done" | "locked";
  lockedReason?: string;
}

export interface SidebarGroup {
  /** 예: ISSUE · OPERATE */
  label: string;
  items: SidebarItem[];
}

export interface SidebarProps {
  groups: SidebarGroup[];
  value: string;
  onNavigate?: (id: string) => void;
  header?: ReactNode;
  footer?: ReactNode;
  label?: string;
  className?: string;
}

/** 백오피스 사이드바. 현재 위치는 배경 + 굵기 + 왼쪽 표시선(글자 색만으로 구분하지 않음) */
export function Sidebar({
  groups,
  value,
  onNavigate,
  header,
  footer,
  label = "메뉴",
  className,
}: SidebarProps) {
  return (
    <nav
      aria-label={label}
      className={cx(
        "flex h-full w-(--bx-sidebar-w) shrink-0 flex-col border-r border-line bg-bg",
        className,
      )}
    >
      {header && (
        <div className="flex min-h-(--bx-header-h) items-center border-b border-line px-5">
          {header}
        </div>
      )}
      <div className="flex-1 overflow-y-auto py-3">
        {groups.map((g) => (
          <div key={g.label} className="mb-3">
            <p className="m-0 px-5 pt-2 pb-1 text-2xs font-bold uppercase tracking-eyebrow text-fg-muted">
              {g.label}
            </p>
            <ul className="m-0 list-none p-0">
              {g.items.map((item) => {
                const active = item.id === value;
                const locked = item.status === "locked";
                const inner = (
                  <>
                    <span
                      aria-hidden
                      className={cx(
                        "absolute inset-y-1.5 left-0 w-0.75 rounded-r-full",
                        active ? "bg-accent" : "bg-transparent",
                      )}
                    />
                    {item.step !== undefined && (
                      <span
                        aria-hidden
                        className={cx(
                          "inline-flex size-5 shrink-0 items-center justify-center rounded-full border text-2xs font-bold tabular-nums",
                          active
                            ? "border-accent text-accent-text"
                            : "border-line-strong text-fg-muted",
                        )}
                      >
                        {item.step}
                      </span>
                    )}
                    {item.icon && (
                      <span aria-hidden className="inline-flex shrink-0 [&>svg]:size-4">
                        {item.icon}
                      </span>
                    )}
                    <span className="min-w-0 flex-1 truncate">
                      {item.step !== undefined && <span className="sr-only">{item.step}단계 </span>}
                      {item.label}
                    </span>
                    {item.status === "done" && (
                      <>
                        <Check aria-hidden className="size-4 shrink-0 text-success" />
                        <span className="sr-only">(완료)</span>
                      </>
                    )}
                    {locked && (
                      <>
                        <Lock aria-hidden className="size-3.5 shrink-0 text-fg-muted" />
                        <span className="sr-only">
                          (잠김{item.lockedReason ? `: ${item.lockedReason}` : ""})
                        </span>
                      </>
                    )}
                  </>
                );
                const cls = cx(
                  "relative flex min-h-10 w-full items-center gap-2.5 px-5 text-left text-sm transition-colors duration-(--bx-dur-fast)",
                  active
                    ? "bg-accent-soft font-bold text-fg"
                    : "text-fg-body hover:bg-surface-2 hover:text-fg",
                  locked &&
                    "cursor-not-allowed text-fg-muted hover:bg-transparent hover:text-fg-muted",
                );
                return (
                  <li key={item.id}>
                    {item.href && !locked ? (
                      <LinkBase
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        onClick={() => onNavigate?.(item.id)}
                        className={cls}
                      >
                        {inner}
                      </LinkBase>
                    ) : (
                      <button
                        type="button"
                        aria-current={active ? "page" : undefined}
                        aria-disabled={locked || undefined}
                        title={locked ? item.lockedReason : undefined}
                        onClick={() => {
                          if (!locked) onNavigate?.(item.id);
                        }}
                        className={cls}
                      >
                        {inner}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
      {footer && <div className="border-t border-line p-4">{footer}</div>}
    </nav>
  );
}
