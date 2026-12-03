import {
  Bot,
  CalendarClock,
  Database,
  FlaskConical,
  History,
  type LucideIcon,
  PlugZap,
} from "lucide-react";
import type { HTMLAttributes, ReactNode } from "react";
import { cx } from "../../utils/cx";
import { formatDday } from "../../utils/format";

export type BadgeTone = "neutral" | "accent" | "success" | "warning" | "danger";

const tones: Record<BadgeTone, string> = {
  neutral: "bg-surface-3 text-fg-body",
  accent: "bg-accent-soft text-accent-text",
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning",
  danger: "bg-danger-soft text-danger",
};

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
  /** 상태 배지는 아이콘을 꼭 붙인다(색만으로 구분하지 않기) */
  icon?: ReactNode;
  size?: "sm" | "md";
}

/** 상태 · 분류 표시. 글자 + 아이콘 + 색이 함께 간다 */
export function Badge({
  tone = "neutral",
  icon,
  size = "sm",
  className,
  children,
  ...rest
}: BadgeProps) {
  return (
    <span
      className={cx(
        "inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-sm font-bold",
        size === "sm"
          ? "px-2 py-0.5 text-2xs [&_svg]:size-3"
          : "px-2.5 py-1 text-xs [&_svg]:size-3.5",
        tones[tone],
        className,
      )}
      {...rest}
    >
      {icon && (
        <span aria-hidden className="inline-flex">
          {icon}
        </span>
      )}
      {children}
    </span>
  );
}

/* ---------- Scene ---------- */

export type Scene = "festival" | "stage" | "popup";

export const sceneLabel: Record<Scene, string> = {
  festival: "FESTIVAL",
  stage: "STAGE",
  popup: "POP-UP",
};

const sceneDot: Record<Scene, string> = {
  festival: "bg-scene-festival",
  stage: "bg-scene-stage",
  popup: "bg-scene-popup",
};

export interface SceneBadgeProps extends HTMLAttributes<HTMLSpanElement> {
  scene: Scene;
  /** 장소(예: 광안리) — 있으면 "FESTIVAL · 광안리" */
  place?: string;
}

/** 3 Scenes 표시. 점의 색은 보조, 이름이 본체 */
export function SceneBadge({ scene, place, className, ...rest }: SceneBadgeProps) {
  return (
    <span
      className={cx(
        "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-line-strong bg-bg px-2.5 py-1 text-2xs font-bold text-fg",
        className,
      )}
      {...rest}
    >
      <span aria-hidden className={cx("size-2 rounded-full", sceneDot[scene])} />
      <span className="tracking-eyebrow">{sceneLabel[scene]}</span>
      {place && <span className="font-medium text-fg-body">· {place}</span>}
    </span>
  );
}

/* ---------- 모집 단계 · D-day ---------- */

export type RecruitPhase = "upcoming" | "open" | "closed";

export interface DdayBadgeProps extends HTMLAttributes<HTMLSpanElement> {
  phase: RecruitPhase;
  /** 모집 마감까지(open) 또는 오픈까지(upcoming) 남은 날 */
  daysLeft?: number;
}

/** "모집중 D-12" · "오픈 예정" · "모집 마감" */
export function DdayBadge({ phase, daysLeft, className, ...rest }: DdayBadgeProps) {
  const dday = daysLeft === undefined ? "" : ` ${formatDday(daysLeft)}`;
  const text =
    phase === "open" ? `모집중${dday}` : phase === "upcoming" ? `오픈 예정${dday}` : "모집 마감";
  return (
    <span
      className={cx(
        "inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-2xs font-bold tabular-nums",
        phase === "open"
          ? "bg-accent-fill text-on-accent"
          : "border border-line-strong bg-bg text-fg",
        className,
      )}
      {...rest}
    >
      {phase !== "open" && <CalendarClock aria-hidden className="size-3" />}
      {text}
    </span>
  );
}

/* ---------- 규제 · 대체 경로 표시 ---------- */

export type FlagKind = "virtual" | "mock" | "ai-draft" | "cached" | "pre-executed";

const flags: Record<FlagKind, { label: string; Icon: LucideIcon }> = {
  virtual: { label: "가상 데이터", Icon: Database },
  mock: { label: "모의 연동", Icon: PlugZap },
  "ai-draft": { label: "AI 초안", Icon: Bot },
  cached: { label: "캐시 응답", Icon: FlaskConical },
  "pre-executed": { label: "사전 실행", Icon: History },
};

export interface FlagBadgeProps extends HTMLAttributes<HTMLSpanElement> {
  kind: FlagKind;
  /** 기본 문구를 바꿀 때만(예: "모의 연동 · 예매처") */
  label?: string;
}

/**
 * 가상 데이터 · 모의 연동 · AI 초안 · 캐시 응답 · 사전 실행.
 * 지우거나 흐리게 하지 않는다 — 테두리 배지로 상태 배지와 모양을 달리한다.
 */
export function FlagBadge({ kind, label, className, ...rest }: FlagBadgeProps) {
  const { label: base, Icon } = flags[kind];
  return (
    <span
      className={cx(
        "inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-sm border border-line-strong px-1.5 py-0.5 text-2xs font-semibold text-fg-body",
        className,
      )}
      {...rest}
    >
      <Icon aria-hidden className="size-3" />
      {label ?? base}
    </span>
  );
}
