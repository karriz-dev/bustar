import { X } from "lucide-react";
import { type ReactNode, useId } from "react";
import { cx } from "../../utils/cx";
import { useModalDialog } from "../Dialog/Dialog";

export interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  /** 시트 아래 고정 행동(예: 청약 금액 확인 → 다음) */
  footer?: ReactNode;
  className?: string;
}

/** 모바일 하단 시트(투자자 앱). 확인 창과 같은 초점 규칙, 아래 안전 영역을 비운다 */
export function BottomSheet({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  className,
}: BottomSheetProps) {
  const ref = useModalDialog(open, onClose);
  const titleId = useId();
  const descId = useId();
  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: 바탕(::backdrop) 클릭은 마우스 보조 수단 — 키보드는 Esc(cancel 이벤트)로 닫는다
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={description ? descId : undefined}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className={cx(
        "mx-auto mt-auto mb-0 max-h-[85dvh] w-full max-w-app rounded-t-xl border border-b-0 border-line bg-surface p-0 text-fg-body shadow-overlay backdrop:bg-scrim open:animate-sheet-in",
        className,
      )}
    >
      <div className="flex max-h-[85dvh] flex-col">
        <div aria-hidden className="mx-auto mt-2 h-1 w-10 rounded-full bg-line-strong" />
        <div className="flex items-start justify-between gap-3 px-5 pt-3">
          <div className="min-w-0">
            <h2 id={titleId} className="m-0 text-h3 font-bold text-fg">
              {title}
            </h2>
            {description && (
              <p id={descId} className="m-0 mt-1 text-sm text-fg-body">
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="-mr-2 inline-flex size-(--bx-touch) shrink-0 items-center justify-center rounded-md text-fg-muted hover:bg-surface-3 hover:text-fg"
          >
            <X aria-hidden className="size-5" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="border-t border-line px-5 pt-3 pb-safe-3">{footer}</div>}
      </div>
    </dialog>
  );
}
