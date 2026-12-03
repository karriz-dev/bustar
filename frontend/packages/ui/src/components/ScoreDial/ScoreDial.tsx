import type { ReactNode } from "react";
import { cx } from "../../utils/cx";
import { Badge, type BadgeTone } from "../Badge/Badge";

/** STAR Score 구간(06 각주): 85+ 적극추진 · 70~84 조건부추진 · 50~69 구조보완 · 50 미만 보류 */
export type ScoreGrade = "적극추진" | "조건부추진" | "구조보완" | "보류";

const gradeTone: Record<ScoreGrade, BadgeTone> = {
  적극추진: "success",
  조건부추진: "accent",
  구조보완: "warning",
  보류: "danger",
};

export interface ScoreDialProps {
  score: number;
  max?: number;
  /** 판정은 백엔드가 준 값을 그대로 */
  grade: ScoreGrade;
  label?: ReactNode;
  /** 묶음 소계(예: 자산안정성 20/35 · 구조화 28/35 · 실행가능성 24/30) */
  breakdown?: ReactNode;
  /** 비교 점수(예: { label: "보강 시", score: 78 }) */
  comparison?: { label: string; score: number };
  /** 링 위 구간 눈금 */
  thresholds?: number[];
  size?: "md" | "lg";
  className?: string;
}

/** STAR Score 원형 점수판. 숫자 · 판정 글자가 본체이고 링은 그림이다 */
export function ScoreDial({
  score,
  max = 100,
  grade,
  label = "STAR Score",
  breakdown,
  comparison,
  thresholds = [50, 70, 85],
  size = "md",
  className,
}: ScoreDialProps) {
  const r = 50;
  const c = 2 * Math.PI * r;
  const ratio = Math.min(1, Math.max(0, score / max));
  const dim = size === "lg" ? "size-40" : "size-32";
  return (
    <div className={cx("flex flex-wrap items-center gap-5", className)}>
      <div className={cx("relative shrink-0", dim)}>
        <svg aria-hidden viewBox="0 0 120 120" className="size-full -rotate-90">
          <circle cx="60" cy="60" r={r} fill="none" strokeWidth="10" className="stroke-surface-3" />
          <circle
            cx="60"
            cy="60"
            r={r}
            fill="none"
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={`${c * ratio} ${c}`}
            className="stroke-accent transition-[stroke-dasharray] duration-(--bx-dur-slow) ease-out"
          />
          {thresholds.map((t) => {
            const a = (t / max) * 2 * Math.PI;
            const x1 = 60 + (r - 7) * Math.cos(a);
            const y1 = 60 + (r - 7) * Math.sin(a);
            const x2 = 60 + (r + 7) * Math.cos(a);
            const y2 = 60 + (r + 7) * Math.sin(a);
            return (
              <line
                key={t}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                strokeWidth="1.5"
                className="stroke-bg"
              />
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span
            className={cx(
              "font-bold tabular-nums tracking-tight text-accent",
              size === "lg" ? "text-hero" : "text-display",
            )}
          >
            {score}
          </span>
          <span className="text-2xs tabular-nums text-fg-muted">/ {max}</span>
        </div>
      </div>
      <div className="flex min-w-0 flex-col gap-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-bold text-fg">{label}</span>
          <Badge tone={gradeTone[grade]} size="md">
            {grade}
          </Badge>
        </div>
        {breakdown && <div className="text-xs text-fg-body tabular-nums">{breakdown}</div>}
        {comparison && (
          <p className="m-0 text-xs text-fg-body">
            {comparison.label}{" "}
            <strong className="text-sm font-bold tabular-nums text-fg">{comparison.score}점</strong>
          </p>
        )}
      </div>
    </div>
  );
}
