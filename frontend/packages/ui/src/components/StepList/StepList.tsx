import {
  CheckCircle2,
  CircleDashed,
  CircleDot,
  Loader2,
  type LucideIcon,
  XCircle,
} from "lucide-react";
import type { ReactNode } from "react";
import { cx } from "../../utils/cx";

/** 단계 하나의 상태 — 모양(아이콘) + 색 + 낭독기 글자로 가른다 */
export type StepState = "done" | "current" | "todo" | "failed";

export const stepState: Record<
  StepState,
  { label: string; Icon: LucideIcon; icon: string; text: string }
> = {
  done: { label: "완료", Icon: CheckCircle2, icon: "text-success", text: "text-fg" },
  current: { label: "진행 중", Icon: CircleDot, icon: "text-accent", text: "text-fg" },
  todo: { label: "남음", Icon: CircleDashed, icon: "text-line-strong", text: "text-fg-muted" },
  failed: { label: "실패", Icon: XCircle, icon: "text-danger", text: "text-fg" },
};

export interface StepItem {
  id: string;
  label: ReactNode;
  /** 단계 아래 설명(무엇을 하는 단계인지 · 결과) */
  description?: ReactNode;
  state: StepState;
  /** 지금 기다리는 중(current 일 때 도는 아이콘 — 체인 응답 · 지갑 만들기) */
  busy?: boolean;
  /** 오른쪽 보조(시각 · 배지). 없으면 current · failed 는 상태 글자("진행 중" · "실패") */
  meta?: ReactNode;
}

export interface StepListProps {
  steps: StepItem[];
  /** 낭독기용 목록 이름(예: "KYC 진행 단계") */
  label: string;
  className?: string;
}

/**
 * 세로 단계 표시 — 지갑 만들기 · KYC · 청약 → 배정 → 토큰 받기처럼 순서가 있는 일.
 * 순서 목록(<ol>), 지금 단계는 aria-current="step". 색만으로 가르지 않는다(아이콘 모양 + 글자).
 */
export function StepList({ steps, label, className }: StepListProps) {
  return (
    <ol aria-label={label} className={cx("m-0 flex list-none flex-col p-0", className)}>
      {steps.map((step, i) => {
        const s = stepState[step.state];
        const Icon = step.state === "current" && step.busy ? Loader2 : s.Icon;
        const last = i === steps.length - 1;
        const meta =
          step.meta ??
          (step.state === "current" || step.state === "failed" ? (
            <span
              className={cx(
                "text-2xs font-bold",
                step.state === "failed" ? "text-danger" : "text-accent-text",
              )}
            >
              {s.label}
            </span>
          ) : null);
        return (
          <li
            key={step.id}
            aria-current={step.state === "current" ? "step" : undefined}
            className="relative flex gap-3"
          >
            <span aria-hidden className="relative flex w-5 shrink-0 flex-col items-center">
              <Icon
                className={cx(
                  "mt-0.5 size-5 shrink-0",
                  s.icon,
                  step.state === "current" && step.busy && "animate-spin",
                )}
              />
              {!last && <span className="my-1 w-px flex-1 bg-line" />}
            </span>
            <div className={cx("flex min-w-0 flex-1 flex-col gap-0.5", !last && "pb-4")}>
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                <p
                  className={cx(
                    "m-0 text-sm",
                    step.state === "current" ? "font-bold" : "font-semibold",
                    s.text,
                  )}
                >
                  <span className="sr-only">
                    {i + 1}단계 {s.label}:{" "}
                  </span>
                  {step.label}
                </p>
                {meta && (
                  <span className="shrink-0 tabular-nums text-2xs text-fg-muted">{meta}</span>
                )}
              </div>
              {step.description && (
                <p
                  className={cx(
                    "m-0 text-xs",
                    step.state === "failed" ? "font-medium text-danger" : "text-fg-body",
                  )}
                >
                  {step.description}
                </p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
