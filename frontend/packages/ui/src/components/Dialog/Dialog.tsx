import { X } from "lucide-react";
import { type ReactNode, useEffect, useId, useRef } from "react";
import { cx } from "../../utils/cx";
import { Button } from "../Button/Button";

/** 열림 · 닫힘을 브라우저 <dialog> 의 showModal 에 맡긴다 — 바깥은 inert, 초점은 창 안에 갇힌다 */
function useModalDialog(open: boolean, onClose: () => void) {
  const ref = useRef<HTMLDialogElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) {
      returnFocus.current = document.activeElement as HTMLElement | null;
      el.showModal();
      // showModal 은 첫 초점 가능 요소(닫기 X)로 초점을 옮긴다 — 안전한 쪽(data-autofocus, 예: 취소)이 있으면 그리로
      el.querySelector<HTMLElement>("[data-autofocus]")?.focus();
      document.documentElement.style.overflow = "hidden";
    } else if (!open && el.open) {
      el.close();
    }
  }, [open]);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onNativeClose = () => {
      document.documentElement.style.overflow = "";
      returnFocus.current?.focus?.();
      if (open) onClose();
    };
    const onCancel = (e: Event) => {
      e.preventDefault();
      onClose();
    };
    el.addEventListener("close", onNativeClose);
    el.addEventListener("cancel", onCancel);
    return () => {
      el.removeEventListener("close", onNativeClose);
      el.removeEventListener("cancel", onCancel);
    };
  }, [open, onClose]);
  useEffect(
    () => () => {
      document.documentElement.style.overflow = "";
    },
    [],
  );
  return ref;
}

export interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  /** 아래 단추 줄. 안전한 쪽(취소)에 autoFocus 를 준다 */
  actions?: ReactNode;
  /** 바깥(어두운 막)을 눌러 닫기. 되돌리기 어려운 확인 창은 false */
  dismissible?: boolean;
  className?: string;
}

/** 확인 창. 제목은 질문으로, 단추는 동사로("배정 확정" · "취소") */
export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  actions,
  dismissible = true,
  className,
}: DialogProps) {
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
        if (dismissible && e.target === e.currentTarget) onClose();
      }}
      className={cx(
        "m-auto w-full max-w-md rounded-lg border border-line bg-surface p-0 text-fg-body shadow-overlay backdrop:bg-scrim open:animate-fade-in",
        className,
      )}
    >
      <div className="flex flex-col gap-4 p-5">
        <div className="flex items-start justify-between gap-3">
          <h2 id={titleId} className="m-0 text-h3 font-bold text-fg">
            {title}
          </h2>
          {dismissible && (
            <button
              type="button"
              onClick={onClose}
              aria-label="닫기"
              className="-mr-2 -mt-2 inline-flex size-(--bx-touch) shrink-0 items-center justify-center rounded-md text-fg-muted hover:bg-surface-3 hover:text-fg"
            >
              <X aria-hidden className="size-5" />
            </button>
          )}
        </div>
        {description && (
          <p id={descId} className="m-0 text-sm text-fg-body">
            {description}
          </p>
        )}
        {children}
        {actions && <div className="flex flex-wrap justify-end gap-2 pt-1">{actions}</div>}
      </div>
    </dialog>
  );
}

export interface ConfirmDialogProps extends Omit<DialogProps, "actions" | "dismissible"> {
  confirmLabel: string;
  cancelLabel?: string;
  onConfirm: () => void;
  /** 되돌리기 어려운 행동(소각 · 배정 확정)이면 danger */
  tone?: "default" | "danger";
  loading?: boolean;
}

/** 묻고 확인받기. 초점은 처음에 "취소"에 둔다 */
export function ConfirmDialog({
  confirmLabel,
  cancelLabel = "취소",
  onConfirm,
  tone = "default",
  loading,
  onClose,
  ...rest
}: ConfirmDialogProps) {
  return (
    <Dialog
      {...rest}
      onClose={onClose}
      dismissible={tone !== "danger"}
      actions={
        <>
          <Button variant="secondary" onClick={onClose} autoFocus data-autofocus>
            {cancelLabel}
          </Button>
          <Button
            variant={tone === "danger" ? "danger" : "primary"}
            onClick={onConfirm}
            loading={loading}
          >
            {confirmLabel}
          </Button>
        </>
      }
    />
  );
}

export { useModalDialog };
