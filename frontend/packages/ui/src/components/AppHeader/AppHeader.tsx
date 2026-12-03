import { ChevronLeft } from "lucide-react";
import type { ReactNode } from "react";
import { cx } from "../../utils/cx";
import { Wordmark } from "../Brand/Wordmark";

export interface AppHeaderProps {
  /** app: 투자자 앱(모바일 웹뷰) · console: 백오피스 */
  variant?: "app" | "console";
  title?: ReactNode;
  /** 제목 아래(콘솔: 종목 · 단계) 또는 옆 보조 줄 */
  subtitle?: ReactNode;
  /** 있으면 뒤로 단추를 보인다 */
  onBack?: () => void;
  backLabel?: string;
  /** 제목 대신 글자 로고(앱 홈) */
  brand?: boolean;
  actions?: ReactNode;
  /** 위에 붙어 있게(기본). 갤러리 예시는 false */
  sticky?: boolean;
  className?: string;
}

/** 앱 머리말. 불투명 바탕(유리 효과 없음), 위 안전 영역을 비운다 */
export function AppHeader({
  variant = "app",
  title,
  subtitle,
  onBack,
  backLabel = "뒤로",
  brand = false,
  actions,
  sticky = true,
  className,
}: AppHeaderProps) {
  const app = variant === "app";
  return (
    <header
      className={cx(
        "z-(--bx-z-sticky) border-b border-line bg-bg",
        sticky && "sticky top-0",
        app && "pt-safe",
        className,
      )}
    >
      <div className={cx("flex min-h-(--bx-header-h) items-center gap-2", app ? "px-2" : "px-6")}>
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            aria-label={backLabel}
            className="inline-flex size-(--bx-touch) shrink-0 items-center justify-center rounded-md text-fg hover:bg-surface-3"
          >
            <ChevronLeft aria-hidden className="size-6" />
          </button>
        )}
        <div className={cx("min-w-0 flex-1", app && !onBack && "pl-2")}>
          {brand ? (
            <Wordmark />
          ) : (
            title && (
              <h1 className={cx("m-0 truncate font-bold text-fg", app ? "text-md" : "text-h3")}>
                {title}
              </h1>
            )
          )}
          {subtitle && <p className="m-0 truncate text-xs text-fg-muted">{subtitle}</p>}
        </div>
        {actions && <div className="flex shrink-0 items-center gap-1">{actions}</div>}
      </div>
    </header>
  );
}
