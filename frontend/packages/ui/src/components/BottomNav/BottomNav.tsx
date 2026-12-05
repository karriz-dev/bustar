import type { ReactNode } from "react";
import { cx } from "../../utils/cx";
import { LinkBase } from "../Link/Link";

export interface BottomNavItem {
  id: string;
  label: string;
  icon: ReactNode;
  /** 있으면 링크(UIProvider 로 주입한 라우터 링크), 없으면 단추 + onNavigate */
  href?: string;
  /** 새 소식 개수(예: 공시) */
  badge?: number;
}

export interface BottomNavProps {
  items: BottomNavItem[];
  value: string;
  onNavigate?: (id: string) => void;
  /** fixed: 화면 아래 고정(기본) · static: 갤러리 예시 */
  position?: "fixed" | "static";
  label?: string;
  className?: string;
}

/** 모바일 하단 탭(투자자 앱). 3~5개, 아이콘 + 글자, 아래 안전 영역을 비운다. 종목 상세처럼 하단 행동 버튼이 있는 화면에서는 숨긴다 */
export function BottomNav({
  items,
  value,
  onNavigate,
  position = "fixed",
  label = "주 메뉴",
  className,
}: BottomNavProps) {
  return (
    <nav
      aria-label={label}
      className={cx(
        "z-(--bx-z-nav) border-t border-line bg-bg pb-safe",
        position === "fixed" && "fixed inset-x-0 bottom-0 mx-auto max-w-app",
        className,
      )}
    >
      <ul className="m-0 grid list-none auto-cols-fr grid-flow-col p-0">
        {items.map((item) => {
          const active = item.id === value;
          const inner = (
            <>
              <span
                aria-hidden
                className={cx(
                  "absolute top-0 h-0.5 w-8 rounded-full",
                  active ? "bg-accent" : "bg-transparent",
                )}
              />
              <span aria-hidden className="relative [&>svg]:size-6">
                {item.icon}
                {item.badge !== undefined && item.badge > 0 && (
                  <span className="absolute -top-1 -right-2 min-w-4 rounded-full bg-accent-fill px-1 text-center text-2xs font-bold leading-4 text-on-accent">
                    {item.badge}
                  </span>
                )}
              </span>
              <span
                className={cx(
                  "text-2xs",
                  active ? "font-bold text-fg" : "font-medium text-fg-muted",
                )}
              >
                {item.label}
                {item.badge ? <span className="sr-only"> 새 소식 {item.badge}개</span> : null}
              </span>
            </>
          );
          const cls = cx(
            "relative flex min-h-(--bx-bottomnav-h) w-full flex-col items-center justify-center gap-1",
            active ? "text-accent-text" : "text-fg-muted hover:text-fg",
          );
          return (
            <li key={item.id} className="flex">
              {item.href ? (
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
                  onClick={() => onNavigate?.(item.id)}
                  className={cls}
                >
                  {inner}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
