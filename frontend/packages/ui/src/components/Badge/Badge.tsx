import {
  AlertOctagon,
  AlertTriangle,
  Bot,
  CalendarClock,
  CalendarX2,
  CheckCircle2,
  CircleDot,
  Database,
  FileClock,
  FlaskConical,
  History,
  Info,
  ListChecks,
  type LucideIcon,
  PlugZap,
  TrendingUp,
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

/**
 * 모집 단계. open 만 채움 핑크(지금 청약할 수 있음), 나머지는 테두리.
 * v7 축제 종목 단계(design.md 7.2): preparing 준비 중 · subscription-soon 청약 예정 · operating 운영 중 · settled 정산 · ended 종료
 */
export type RecruitPhase =
  | "preparing"
  | "upcoming"
  | "subscription-soon"
  | "open"
  | "operating"
  | "settled"
  | "closed"
  | "ended";

const phaseText: Record<Exclude<RecruitPhase, "open">, { label: string; Icon: LucideIcon }> = {
  preparing: { label: "준비 중", Icon: FileClock },
  upcoming: { label: "오픈 예정", Icon: CalendarClock },
  "subscription-soon": { label: "청약 예정", Icon: CalendarClock },
  operating: { label: "운영 중", Icon: CircleDot },
  settled: { label: "정산", Icon: CheckCircle2 },
  closed: { label: "모집 마감", Icon: CalendarClock },
  ended: { label: "종료", Icon: CalendarX2 },
};

/**
 * 서버 festival.phase.code(api.md §0.4) → RecruitPhase.
 * opening_soon → upcoming · recruiting → open · closed → ended, 모르는 값은 upcoming
 */
export function recruitPhaseFromCode(code: string | null | undefined): RecruitPhase {
  switch (code) {
    case "preparing":
      return "preparing";
    case "opening_soon":
      return "upcoming";
    case "subscription_soon":
      return "subscription-soon";
    case "recruiting":
      return "open";
    case "operating":
      return "operating";
    case "settled":
      return "settled";
    case "closed":
      return "ended";
    default:
      return "upcoming";
  }
}

export interface DdayBadgeProps extends HTMLAttributes<HTMLSpanElement> {
  phase: RecruitPhase;
  /** 모집 마감까지(open) 또는 오픈까지(upcoming) 남은 날 */
  daysLeft?: number;
  /** 단계 이름을 바꿀 때(예: 서버 phase.label). D-day 는 뒤에 그대로 붙는다 */
  label?: string;
}

/** "모집중 D-12" · "준비 중" · "오픈 예정" · "모집 마감" … */
export function DdayBadge({ phase, daysLeft, label, className, ...rest }: DdayBadgeProps) {
  const counts =
    phase === "open" ||
    phase === "upcoming" ||
    phase === "preparing" ||
    phase === "subscription-soon";
  const dday = daysLeft === undefined || !counts ? "" : ` ${formatDday(daysLeft)}`;
  const open = phase === "open";
  const p = open ? null : (phaseText[phase] ?? phaseText.upcoming);
  const name = label ?? (open ? "모집중" : (p?.label ?? ""));
  const Icon = p?.Icon;
  return (
    <span
      className={cx(
        "inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-2xs font-bold tabular-nums",
        open ? "bg-accent-fill text-on-accent" : "border border-line-strong bg-bg text-fg",
        className,
      )}
      data-phase={phase}
      {...rest}
    >
      {Icon && <Icon aria-hidden className="size-3" />}
      {name}
      {dday}
    </span>
  );
}

/* ---------- 규제 · 대체 경로 표시 ---------- */

/**
 * 규제 · 대체 경로 표시 종류. STAR Agent 출처(agent.source)와 짝:
 * live → ai-draft · cache → ai-draft + cached · fallback → fallback 하나(규칙 문장, AI 초안 아님)
 */
export type FlagKind =
  | "virtual"
  | "mock"
  | "ai-draft"
  | "cached"
  | "fallback"
  | "pre-executed"
  | "example";

/** 실제 행사명(부락페 · BIFF) 옆 — design.md 9장 "실제 행사명"(D-36) */
export const EXAMPLE_EVENT_TEXT = "예시 · 주최 측과 협의된 상품 아님";

const flags: Record<FlagKind, { label: string; Icon: LucideIcon }> = {
  virtual: { label: "가상 데이터", Icon: Database },
  mock: { label: "모의 연동", Icon: PlugZap },
  "ai-draft": { label: "AI 초안", Icon: Bot },
  cached: { label: "캐시 응답", Icon: FlaskConical },
  fallback: { label: "대체 응답", Icon: ListChecks },
  "pre-executed": { label: "사전 실행", Icon: History },
  example: { label: EXAMPLE_EVENT_TEXT, Icon: Info },
};

export interface FlagBadgeProps extends HTMLAttributes<HTMLSpanElement> {
  kind: FlagKind;
  /** 기본 문구를 바꿀 때만(예: "모의 연동 · 예매처") */
  label?: string;
}

/**
 * 가상 데이터 · 모의 연동 · AI 초안 · 캐시 응답 · 대체 응답 · 사전 실행.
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

/* ---------- 판매율 구간 ---------- */

/** 판매율 구간(api.md §4.12 · §5.6 · §5.7 zone) */
export type SellThroughZone = "profit" | "absorbed" | "loss";

/**
 * 구간 이름 · 색 · 아이콘. 이익 구간도 초록을 쓰지 않는다(원칙 ③ — 위험색은 원금 손실 상태에만)
 */
export const sellThroughZone: Record<
  SellThroughZone,
  { label: string; tone: BadgeTone; Icon: LucideIcon }
> = {
  profit: { label: "이익 분배 구간", tone: "neutral", Icon: TrendingUp },
  absorbed: { label: "후순위 흡수 구간 · 이익 없음", tone: "warning", Icon: AlertTriangle },
  loss: { label: "원금 손실 구간", tone: "danger", Icon: AlertOctagon },
};

/**
 * v7 트랜치 구조(관객 선순위 · 금융사 후순위)의 구간 이름 — SellThroughRiskBar 띠 이름과 같은 말(design.md 7.2 · 7.8)
 */
export const trancheZone: Record<
  SellThroughZone,
  { label: string; tone: BadgeTone; Icon: LucideIcon }
> = {
  profit: { label: "이익 분배 구간", tone: "neutral", Icon: TrendingUp },
  absorbed: { label: "금융사 흡수 구간 · 이익 없음", tone: "warning", Icon: AlertTriangle },
  loss: { label: "관객 원금 손실 구간", tone: "danger", Icon: AlertOctagon },
};

export interface ZoneBadgeProps extends HTMLAttributes<HTMLSpanElement> {
  /** 백엔드 zone 그대로(모르는 값이면 그리지 않는다) */
  zone: SellThroughZone | (string & {});
  size?: "sm" | "md";
  /** issuer(기본 — 발행인 후순위 구조) · tranche(v7 — 관객 선순위 · 금융사 후순위) */
  structure?: "issuer" | "tranche";
}

/** 판매율 구간 배지 — 판단은 백엔드 zone, 화면은 이름만 붙인다 */
export function ZoneBadge({ zone, size = "sm", structure = "issuer", ...rest }: ZoneBadgeProps) {
  const z = (structure === "tranche" ? trancheZone : sellThroughZone)[zone as SellThroughZone];
  if (!z) return null;
  return (
    <Badge tone={z.tone} size={size} icon={<z.Icon />} {...rest}>
      {z.label}
    </Badge>
  );
}
