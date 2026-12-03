import { AlertTriangle, ArrowUp } from "lucide-react";
import type { ReactNode } from "react";
import { cx } from "../../utils/cx";

export interface IndicatorBarProps {
  label: ReactNode;
  score: number;
  max: number;
  /** 보강 장치로 오른 점수(예: +4) */
  change?: number;
  /** weak: 보강이 필요한 지표. 기본은 score/max 가 weakBelow 미만일 때 */
  tone?: "default" | "weak";
  weakBelow?: number;
  /** 근거 한 줄(LLM 이 뽑은 근거 · 출처) */
  note?: ReactNode;
  className?: string;
}

/** STAR Score 10지표의 한 줄 */
export function IndicatorBar({
  label,
  score,
  max,
  change,
  tone,
  weakBelow = 0.5,
  note,
  className,
}: IndicatorBarProps) {
  const ratio = max > 0 ? Math.min(1, Math.max(0, score / max)) : 0;
  const weak = (tone ?? (ratio < weakBelow ? "weak" : "default")) === "weak";
  return (
    <div className={cx("py-1.5", className)}>
      <div className="flex items-center gap-3">
        <span className="w-28 shrink-0 text-xs text-fg-body sm:w-32">{label}</span>
        <div aria-hidden className="h-2 flex-1 overflow-hidden rounded-full bg-surface-3">
          <div
            className={cx(
              "h-full rounded-full transition-[width] duration-(--bx-dur-slow) ease-out",
              weak ? "bg-warning" : "bg-accent",
            )}
            style={{ width: `${ratio * 100}%` }}
          />
        </div>
        <span className="flex w-20 shrink-0 items-center justify-end gap-1 text-xs tabular-nums">
          {weak && (
            <>
              <AlertTriangle aria-hidden className="size-3.5 text-warning" />
              <span className="sr-only">보강 필요, </span>
            </>
          )}
          {change !== undefined && change !== 0 && (
            <span className="inline-flex items-center font-bold text-accent-text">
              <ArrowUp aria-hidden className="size-3" />
              <span className="sr-only">보강으로 </span>
              {change > 0 ? `+${change}` : change}
            </span>
          )}
          <span className="font-semibold text-fg">{score}</span>
          <span className="text-fg-muted">/{max}</span>
        </span>
      </div>
      {note && <p className="m-0 mt-1 pl-31 text-2xs text-fg-muted sm:pl-35">{note}</p>}
    </div>
  );
}

export interface IndicatorGroupProps {
  title: ReactNode;
  score: number;
  max: number;
  children: ReactNode;
  className?: string;
}

/** 묶음(자산안정성 35 · 구조화 35 · 실행가능성 30) 머리 */
export function IndicatorGroup({ title, score, max, children, className }: IndicatorGroupProps) {
  return (
    <section className={cx("py-1", className)}>
      <div className="flex items-baseline justify-between border-b border-line pb-1">
        <h4 className="m-0 text-2xs font-bold text-fg-muted">{title}</h4>
        <span className="text-2xs font-bold tabular-nums text-fg-body">
          {score}/{max}
        </span>
      </div>
      {children}
    </section>
  );
}
