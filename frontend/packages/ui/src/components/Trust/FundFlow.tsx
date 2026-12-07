import { CheckCircle2, ChevronRight, CircleDashed, CircleDot, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cx } from "../../utils/cx";
import { type TrustChannel, TrustChannelTag } from "./TrustChannelTag";

/** 자금 흐름 단계 키(신고서 부록 7 `fundFlow` 순서) */
export type FundFlowKey = "subscribe" | "trust" | "drawdown" | "revenue" | "settle" | "payout";

export interface FundFlowStep {
  key: string;
  /** 이름(예: 마일스톤 인출) */
  label: ReactNode;
  /** 한 줄 — 누가 · 어디로(size="sm" 에서는 숨김) */
  description?: ReactNode;
  /** 이 단계가 기록되는 길 — 신탁(모의) · 체인(devnet) · 둘 다 */
  channels?: TrustChannel[];
}

/** 기본 여섯 단계(design.md 7.10 · 부록 7). 쓰는 쪽이 steps 로 바꿀 수 있다 */
export const FUND_FLOW_STEPS: FundFlowStep[] = [
  { key: "subscribe", label: "청약금", description: "관객 청약금 입금" },
  {
    key: "trust",
    label: "신탁 보관",
    description: "신탁사 A 분리 보관 · 출자금 함께",
    channels: ["trust"],
  },
  {
    key: "drawdown",
    label: "마일스톤 인출",
    description: "M1~M4 · 발행인 요청 → 신탁 승인",
    channels: ["trust"],
  },
  {
    key: "revenue",
    label: "매출 집계",
    description: "업그레이드권 · 확장 존 → 신탁 매출금 · 일 1회 공시",
    channels: ["trust"],
  },
  {
    key: "settle",
    label: "워터폴 정산",
    description: "D+45 · 발행인 요청 → 신탁 확정",
    channels: ["trust"],
  },
  {
    key: "payout",
    label: "지급 · 소각",
    description: "관객 = 체인 분배 · 그 밖 = 신탁 지급 · 소각 · 청산",
    channels: ["chain", "trust"],
  },
];

type FlowState = "done" | "current" | "todo" | "neutral";

const flowState: Record<FlowState, { label: string; Icon: LucideIcon | null; icon: string }> = {
  done: { label: "끝남", Icon: CheckCircle2, icon: "text-success" },
  current: { label: "지금", Icon: CircleDot, icon: "text-accent" },
  todo: { label: "남음", Icon: CircleDashed, icon: "text-fg-muted" },
  neutral: { label: "", Icon: null, icon: "" },
};

export interface FundFlowProps {
  /** 지금 단계 키. 없으면 모두 중립(설명용 — 신고서 부록 · 안내) */
  current?: string | null | undefined;
  steps?: FundFlowStep[];
  /** md: 한 줄 설명 · 경로 태그까지 · sm: 이름만(카드 안 · 투자자 앱) */
  size?: "md" | "sm";
  /** 낭독기 목록 이름 */
  label?: string;
  className?: string;
}

/**
 * 자금 흐름 띠 — 청약금 → 신탁 → 마일스톤 인출 → 매출 집계 → 워터폴 정산 → 지급 · 소각(design.md 7.10).
 * 지금 칸은 테두리 + 글자 "지금"(면을 핑크로 채우지 않는다), 앞 칸은 끝남, 뒤 칸은 남음.
 */
export function FundFlow({
  current,
  steps = FUND_FLOW_STEPS,
  size = "md",
  label = "자금 흐름",
  className,
}: FundFlowProps) {
  const at = current ? steps.findIndex((s) => s.key === current) : -1;
  return (
    <ol
      aria-label={label}
      className={cx(
        "m-0 grid list-none grid-cols-2 gap-2 p-0",
        size === "md" ? "sm:grid-cols-3 lg:grid-cols-6" : "sm:grid-cols-3",
        className,
      )}
    >
      {steps.map((step, i) => {
        const state: FlowState =
          at < 0 ? "neutral" : i < at ? "done" : i === at ? "current" : "todo";
        const s = flowState[state];
        const Icon = s.Icon;
        const last = i === steps.length - 1;
        return (
          <li
            key={step.key}
            aria-current={state === "current" ? "step" : undefined}
            className="relative flex min-w-0"
          >
            <div
              className={cx(
                "flex min-w-0 flex-1 flex-col gap-1 rounded-md bg-surface-2 px-3",
                size === "md" ? "py-2.5" : "py-2",
                // 지금 칸: 테두리 + 안쪽 링 = 2px(칸 크기가 바뀌지 않게)
                state === "current"
                  ? "border border-accent ring-1 ring-accent ring-inset"
                  : "border border-line",
              )}
            >
              <div className="flex items-center gap-1.5">
                <span className="font-mono text-2xs text-fg-muted">{i + 1}</span>
                {Icon && <Icon aria-hidden className={cx("size-3.5 shrink-0", s.icon)} />}
                {state !== "neutral" && (
                  <span
                    className={cx(
                      "text-2xs font-bold",
                      state === "current" ? "text-accent-text" : "text-fg-muted",
                    )}
                  >
                    {s.label}
                  </span>
                )}
              </div>
              <p
                className={cx(
                  "m-0 text-sm text-fg",
                  state === "current" ? "font-bold" : "font-semibold",
                )}
              >
                <span className="sr-only">{i + 1}단계 </span>
                {step.label}
                {state !== "neutral" && <span className="sr-only">: {s.label}</span>}
              </p>
              {size === "md" && step.description && (
                <p className="m-0 text-xs text-fg-body">{step.description}</p>
              )}
              {size === "md" && step.channels && step.channels.length > 0 && (
                <span className="mt-auto flex flex-wrap gap-1 pt-1">
                  {step.channels.map((c) => (
                    <TrustChannelTag key={c} channel={c} />
                  ))}
                </span>
              )}
            </div>
            {size === "md" && !last && (
              <ChevronRight
                aria-hidden
                className="absolute top-1/2 -right-2 z-10 hidden size-3.5 -translate-y-1/2 text-fg-muted lg:block"
              />
            )}
          </li>
        );
      })}
    </ol>
  );
}
