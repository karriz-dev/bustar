import { Circle, CircleCheck } from "lucide-react";
import { type ReactNode, useId } from "react";
import { cx } from "../../utils/cx";

export interface RadioCardOption {
  value: string;
  /** 이름(예: 발행인(SPC)) */
  label: ReactNode;
  /** 이름 옆 보조(예: 계정 아이디 issuer — 모노) */
  sub?: ReactNode;
  /** 한 줄 설명(예: 하는 일) */
  description?: ReactNode;
  /** 아이콘(lucide 요소) — 36px 칸 안에 */
  icon?: ReactNode;
  disabled?: boolean;
}

export interface RadioCardGroupProps {
  /** 묶음 이름(fieldset legend) */
  legend: ReactNode;
  legendHidden?: boolean;
  /** 라디오 name — 없으면 자동 */
  name?: string;
  options: RadioCardOption[];
  value: string | null | undefined;
  onChange: (value: string) => void;
  /** 카드 아래 안내 한 줄 */
  note?: ReactNode;
  /** 2 면 640px 이상에서 두 열 */
  columns?: 1 | 2;
  className?: string;
}

/**
 * 카드 모양 라디오(design.md 7.1) — 콘솔 로그인 역할 카드처럼 고를 것마다 설명이 필요한 곳.
 * 네이티브 라디오라 화살표로 고르고, 초점은 카드 테두리 밖 선으로 보인다. 고름은 테두리 + 아이콘 모양(색만이 아니다).
 */
export function RadioCardGroup({
  legend,
  legendHidden = false,
  name,
  options,
  value,
  onChange,
  note,
  columns = 2,
  className,
}: RadioCardGroupProps) {
  const auto = useId();
  const group = name ?? `bx-radio-${auto.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <fieldset className={cx("m-0 flex min-w-0 flex-col gap-2 border-0 p-0", className)}>
      <legend className={cx(legendHidden ? "sr-only" : "mb-2 p-0 text-sm font-semibold text-fg")}>
        {legend}
      </legend>
      <div className={cx("grid grid-cols-1 gap-2", columns === 2 && "sm:grid-cols-2")}>
        {options.map((o) => {
          const checked = o.value === value;
          return (
            <label
              key={o.value}
              className={cx(
                "relative flex min-h-(--bx-touch) items-start gap-3 rounded-md border bg-surface-2 p-3 transition-colors duration-(--bx-dur-fast)",
                "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus",
                o.disabled
                  ? "cursor-not-allowed border-line"
                  : checked
                    ? "cursor-pointer border-accent"
                    : "cursor-pointer border-line hover:border-line-strong",
              )}
            >
              <input
                type="radio"
                name={group}
                value={o.value}
                checked={checked}
                disabled={o.disabled}
                onChange={() => onChange(o.value)}
                className="sr-only"
              />
              {o.icon && (
                <span
                  aria-hidden
                  className={cx(
                    "inline-flex size-9 shrink-0 items-center justify-center rounded-md bg-surface-3 [&>svg]:size-5",
                    o.disabled ? "text-fg-disabled" : "text-fg",
                  )}
                >
                  {o.icon}
                </span>
              )}
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="flex flex-wrap items-baseline gap-x-2">
                  <span
                    className={cx("text-sm font-bold", o.disabled ? "text-fg-disabled" : "text-fg")}
                  >
                    {o.label}
                  </span>
                  {o.sub && <span className="font-mono text-2xs text-fg-muted">{o.sub}</span>}
                </span>
                {o.description && <span className="text-xs text-fg-body">{o.description}</span>}
              </span>
              {checked ? (
                <CircleCheck aria-hidden className="size-5 shrink-0 text-accent" />
              ) : (
                <Circle aria-hidden className="size-5 shrink-0 text-fg-muted" />
              )}
            </label>
          );
        })}
      </div>
      {note && <p className="m-0 text-xs text-fg-muted">{note}</p>}
    </fieldset>
  );
}
