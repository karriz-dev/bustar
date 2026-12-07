import { ArrowDown, FileText, Info, Landmark } from "lucide-react";
import { type ReactNode, useId } from "react";
import { cx } from "../../utils/cx";
import { SeriesDot, type SeriesKey } from "../_shared/series";
import { Badge } from "../Badge/Badge";

/** 자금 줄의 계열 — fan 관객 선순위 · fin 금융사 후순위 · city 부산(예산 · 기금) · ops 운영사 · neutral 그 밖(협찬 · 입장권) */
export type FundingTone = Extract<SeriesKey, "fan" | "fin" | "city" | "ops"> | "neutral";

export interface LayerFunding {
  label: ReactNode;
  tone?: FundingTone;
}

export interface LayerSpec {
  /** 영문 머리(기본 "UPSIDE · 투자" · "BASELINE · 예산") */
  eyebrow?: ReactNode;
  /** 층 이름(기본 "스케일" · "뼈대") */
  title?: ReactNode;
  /** 한 줄(기본 "세계적 무대를 키우는 층" · "모두의 축제로 지키는 층") */
  lead?: ReactNode;
  /** 무엇을 — 이 층이 맡는 것 */
  what: ReactNode[];
  /** 누구 돈으로 — 줄마다 계열 점 */
  funding: LayerFunding[];
  /** compact 에서 무엇을 대신 쓰는 한 줄(없으면 what 을 " · " 로 잇는다) */
  summary?: ReactNode;
}

/** 가운데 화살표 줄 기본 문구(덱 v7 07장) */
export const BASELINE_UPSIDE_CYCLE_TEXT = "초과이익 50%가 다음 해 뼈대로 내려옵니다";
/** 아래 한 줄 기본 문구 — 투자가 부진해도 축제는 열린다(원칙 ⑩) */
export const BASELINE_NOTE_TEXT =
  "투자가 부진해도 축제는 열립니다 — 메인 스테이지와 무료 프로그램은 예산으로 지킵니다.";

export interface BaselineUpsideProps {
  /** 위 층 — 이 증권이 사는 층 */
  upside: LayerSpec;
  /** 아래 층 — 예산이 지키는 층 */
  baseline: LayerSpec;
  /** 가운데 화살표 줄(기본 "초과이익 50%가 다음 해 뼈대로 내려옵니다") */
  cycle?: ReactNode;
  /** 맨 아래 한 줄(기본 BASELINE_NOTE_TEXT, false 면 뺀다) */
  note?: ReactNode | false;
  /** full: 콘솔 · 신고서(층마다 머리 · 무엇을 · 누구 돈으로) · compact: 종목 페이지(층마다 머리 + 한 줄 + 자금 점) */
  variant?: "full" | "compact";
  /** 층 이름의 제목 수준(기본 3) */
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

const defaults = {
  upside: {
    eyebrow: "UPSIDE · 투자",
    title: "스케일",
    lead: "세계적 무대를 키우는 층",
  },
  baseline: {
    eyebrow: "BASELINE · 예산",
    title: "뼈대",
    lead: "모두의 축제로 지키는 층",
  },
} as const;

type Which = "upside" | "baseline";

function LayerBadge({ which }: { which: Which }) {
  return which === "upside" ? (
    <Badge tone="neutral" icon={<FileText />}>
      투자계약증권
    </Badge>
  ) : (
    <Badge tone="neutral" icon={<Landmark />}>
      예산 · 증권 아님
    </Badge>
  );
}

function FundingList({ items, size }: { items: LayerFunding[]; size: "sm" | "xs" }) {
  return (
    <ul
      className={cx(
        "m-0 flex list-none flex-col gap-1.5 p-0",
        size === "sm" ? "text-sm text-fg" : "text-xs text-fg",
      )}
    >
      {items.map((f, i) => (
        // 자금 줄은 순서가 바뀌지 않는 정적 목록이다
        // biome-ignore lint/suspicious/noArrayIndexKey: 정적 목록
        <li key={i} className="flex items-start gap-2">
          <SeriesDot series={f.tone ?? "neutral"} className="mt-1.5" />
          <span className="min-w-0">{f.label}</span>
        </li>
      ))}
    </ul>
  );
}

function LayerHead({
  which,
  spec,
  id,
  level,
  compact,
}: {
  which: Which;
  spec: LayerSpec;
  id: string;
  level: 2 | 3 | 4;
  compact: boolean;
}) {
  const Heading = `h${level}` as "h2" | "h3" | "h4";
  const d = defaults[which];
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <p
        className="m-0 text-2xs font-bold uppercase tracking-eyebrow text-accent-text"
        id={`${id}-eyebrow`}
      >
        {spec.eyebrow ?? d.eyebrow}
      </p>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <Heading
          id={`${id}-title`}
          className={cx("m-0 font-bold tracking-tight text-fg", compact ? "text-h3" : "text-h2")}
        >
          {spec.title ?? d.title}
        </Heading>
        <LayerBadge which={which} />
      </div>
      {!compact && <p className="m-0 text-sm text-fg-body">{spec.lead ?? d.lead}</p>}
    </div>
  );
}

function FullLayer({ which, spec, level }: { which: Which; spec: LayerSpec; level: 2 | 3 | 4 }) {
  const id = useId();
  return (
    <div className="@container rounded-lg border border-line bg-surface p-4">
      <div className="grid grid-cols-1 gap-4 @2xl:grid-cols-[11rem_minmax(0,1fr)_minmax(0,1fr)]">
        <LayerHead which={which} spec={spec} id={id} level={level} compact={false} />
        <div className="flex flex-col gap-2">
          <p className="m-0 text-2xs font-bold text-fg-muted">무엇을</p>
          <ul className="m-0 flex list-none flex-col gap-1.5 p-0 text-sm text-fg">
            {spec.what.map((w, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: 정적 목록
              <li key={i} className="flex items-start gap-2">
                <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-fg-muted" />
                <span className="min-w-0">{w}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="flex flex-col gap-2">
          <p className="m-0 text-2xs font-bold text-fg-muted">누구 돈으로</p>
          <FundingList items={spec.funding} size="sm" />
        </div>
      </div>
    </div>
  );
}

function CompactLayer({ which, spec, level }: { which: Which; spec: LayerSpec; level: 2 | 3 | 4 }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-2">
      <LayerHead which={which} spec={spec} id={id} level={level} compact />
      <p className="m-0 text-sm text-fg-body">{spec.summary ?? joinWhat(spec.what)}</p>
      <FundingList items={spec.funding} size="xs" />
    </div>
  );
}

function joinWhat(items: ReactNode[]): ReactNode {
  if (items.every((i) => typeof i === "string")) return (items as string[]).join(" · ");
  return items.map((it, i) => (
    // biome-ignore lint/suspicious/noArrayIndexKey: 정적 목록
    <span key={i}>
      {i > 0 && " · "}
      {it}
    </span>
  ));
}

function CycleLine({ text, compact }: { text: ReactNode; compact: boolean }) {
  return (
    <p
      className={cx(
        "m-0 flex items-center gap-2 font-semibold text-fg",
        compact ? "py-1 text-xs" : "justify-center py-1 text-sm",
      )}
    >
      <ArrowDown aria-hidden className="size-4 shrink-0 text-fg-body" />
      <SeriesDot series="city" />
      <span>{text}</span>
    </p>
  );
}

/**
 * Baseline · Upside 두 층 그림(design.md 1.1 · 7.8, 덱 v7 07장).
 * 위 = UPSIDE(투자 · 스케일 — 이 증권이 사는 층), 가운데 = 초과이익 50% → 다음 해 뼈대, 아래 = BASELINE(예산 · 뼈대).
 * 금액 · 이름은 받은 그대로 적는다(계산하지 않는다).
 */
export function BaselineUpside({
  upside,
  baseline,
  cycle = BASELINE_UPSIDE_CYCLE_TEXT,
  note,
  variant = "full",
  headingLevel = 3,
  className,
}: BaselineUpsideProps) {
  const compact = variant === "compact";
  const noteText = note === false ? null : (note ?? BASELINE_NOTE_TEXT);
  const noteLine = noteText ? (
    <p className="m-0 flex items-start gap-1.5 text-xs text-fg-body">
      <Info aria-hidden className="mt-0.5 size-3.5 shrink-0 text-fg-muted" />
      <span>{noteText}</span>
    </p>
  ) : null;

  if (compact) {
    return (
      <div
        className={cx("flex flex-col gap-3 rounded-lg bg-surface p-4", className)}
        data-variant="compact"
      >
        <CompactLayer which="upside" spec={upside} level={headingLevel} />
        <div className="border-y border-line">
          <CycleLine text={cycle} compact />
        </div>
        <CompactLayer which="baseline" spec={baseline} level={headingLevel} />
        {noteLine}
      </div>
    );
  }
  return (
    <div className={cx("flex flex-col gap-1", className)} data-variant="full">
      <FullLayer which="upside" spec={upside} level={headingLevel} />
      <CycleLine text={cycle} compact={false} />
      <FullLayer which="baseline" spec={baseline} level={headingLevel} />
      {noteLine && <div className="pt-2">{noteLine}</div>}
    </div>
  );
}
