import { type ReactNode, useId } from "react";
import { cx } from "../../utils/cx";

export interface ToggleProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  label: ReactNode;
  /** 켜면 무엇이 바뀌는지(예: 현금흐름 +4) */
  description?: ReactNode;
  disabled?: boolean;
  id?: string;
  className?: string;
}

/** 켜고 끄기(role="switch"). 보강 장치 토글 · 설정 */
export function Toggle({
  checked,
  onCheckedChange,
  label,
  description,
  disabled,
  id,
  className,
}: ToggleProps) {
  const auto = useId();
  const switchId = id ?? `bx-toggle-${auto}`;
  const descId = description ? `${switchId}-desc` : undefined;
  return (
    <div className={cx("flex min-h-(--bx-touch) items-center justify-between gap-4", className)}>
      <div className="min-w-0">
        <label
          htmlFor={switchId}
          className={cx(
            "block text-sm font-semibold",
            disabled ? "text-fg-disabled" : "text-fg",
            !disabled && "cursor-pointer",
          )}
        >
          {label}
        </label>
        {description && (
          <p id={descId} className="m-0 text-xs text-fg-muted">
            {description}
          </p>
        )}
      </div>
      <button
        id={switchId}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-describedby={descId}
        disabled={disabled}
        onClick={() => onCheckedChange(!checked)}
        className={cx(
          "relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors duration-(--bx-dur-fast) disabled:cursor-not-allowed",
          disabled
            ? checked
              ? "border-line-strong bg-surface-3"
              : "border-line bg-surface-2"
            : checked
              ? "border-accent-fill bg-accent-fill"
              : "border-line-strong bg-surface-3",
        )}
      >
        <span
          aria-hidden
          className={cx(
            "inline-block size-5 rounded-full transition-transform duration-(--bx-dur-base) ease-out",
            checked ? "translate-x-6" : "translate-x-0.5",
            checked && !disabled ? "bg-on-accent" : "bg-fg-muted",
          )}
        />
      </button>
    </div>
  );
}
