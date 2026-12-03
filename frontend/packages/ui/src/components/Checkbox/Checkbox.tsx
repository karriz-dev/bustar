import { Check } from "lucide-react";
import { type ReactNode, useId } from "react";
import { cx } from "../../utils/cx";

export interface CheckboxProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  label: ReactNode;
  description?: ReactNode;
  disabled?: boolean;
  id?: string;
  className?: string;
}

/** 동의 · 확인 체크. 위험 고지 확인 같은 곳은 미리 체크해 두지 않는다 */
export function Checkbox({
  checked,
  onCheckedChange,
  label,
  description,
  disabled,
  id,
  className,
}: CheckboxProps) {
  const auto = useId();
  const boxId = id ?? `bx-check-${auto}`;
  const descId = description ? `${boxId}-desc` : undefined;
  return (
    <div className={cx("flex min-h-(--bx-touch) items-start gap-3 py-2.5", className)}>
      <span className="relative mt-0.5 inline-flex size-5 shrink-0">
        <input
          id={boxId}
          type="checkbox"
          checked={checked}
          disabled={disabled}
          aria-describedby={descId}
          onChange={(e) => onCheckedChange(e.currentTarget.checked)}
          className="peer size-5 cursor-pointer appearance-none rounded-sm border border-line-strong bg-surface-2 checked:border-accent-fill checked:bg-accent-fill disabled:cursor-not-allowed disabled:border-line disabled:bg-surface-2"
        />
        <Check
          aria-hidden
          strokeWidth={3}
          className="pointer-events-none absolute inset-0.5 size-4 text-on-accent opacity-0 peer-checked:opacity-100"
        />
      </span>
      <div className="min-w-0">
        <label
          htmlFor={boxId}
          className={cx(
            "block text-sm font-semibold",
            disabled ? "text-fg-muted" : "cursor-pointer text-fg",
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
    </div>
  );
}
