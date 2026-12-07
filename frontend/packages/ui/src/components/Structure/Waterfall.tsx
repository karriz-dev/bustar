import { AlertOctagon } from "lucide-react";
import { type ReactNode, useId } from "react";
import { cx } from "../../utils/cx";
import { formatEok } from "../../utils/format";
import { SeriesDot, type SeriesKey, seriesBg } from "../_shared/series";

/**
 * 회수재원 배분 조각(덱 v7 09장 순서 · 11장 워터폴). 백엔드가 준 순서대로 그린다.
 * fan-principal 관객 원금 · fin-principal 금융사 원금 · ops-fee 운영사 성과보수 ·
 * fan-return 관객 수익 · fin-return 금융사 수익 · city-fund 부산 축제기금
 */
export type WaterfallKey =
  | "fan-principal"
  | "fin-principal"
  | "ops-fee"
  | "fan-return"
  | "fin-return"
  | "city-fund";

export const waterfallPart: Record<WaterfallKey, { label: string; series: SeriesKey }> = {
  "fan-principal": { label: "관객 원금", series: "fan" },
  "fin-principal": { label: "금융사 원금", series: "fin" },
  "ops-fee": { label: "운영사 성과보수", series: "ops" },
  "fan-return": { label: "관객 수익", series: "fan-gain" },
  "fin-return": { label: "금융사 수익", series: "fin-gain" },
  "city-fund": { label: "부산 축제기금", series: "city" },
};

export interface WaterfallSegment {
  key: WaterfallKey;
  /** 금액(원) — 백엔드 값. 0 이면 막대에 그리지 않고 범례에 0.0억으로 */
  amount: number;
  /** 이름을 바꿀 때(기본 waterfallPart) */
  label?: ReactNode;
}

export interface WaterfallExtra {
  label: ReactNode;
  /** 금액(원) */
  amount: number;
}

export interface WaterfallBarProps {
  /** 배분 순서대로(백엔드 순서 그대로 그린다) */
  segments: WaterfallSegment[];
  /** 회수재원(원) */
  revenue: number;
  /** 사업비(원) — 막대 위 점선 */
  cost: number;
  /** 미회수 손실(원, 0 보다 클 때만) — 회수재원이 사업비에 못 미친 몫. 백엔드 값 */
  shortfall?: number;
  /** 막대 밖 덧붙임 줄(예: 부산시 로열티(별도)) */
  extras?: WaterfallExtra[];
  /** 머리 제목(기본 "회수재원 ○억은 어디로 가는가") */
  title?: ReactNode;
  /** 머리 오른쪽 표시(예: <FlagBadge kind="virtual" label="설명용 가정" />) */
  meta?: ReactNode;
  /** 순서 번호를 붙인다(기본 true — 배분 순서가 곧 위험 순서) */
  numbered?: boolean;
  className?: string;
}

const eok = (won: number, signed = false) => `${formatEok(won, { signed })}억`;

/** 미회수 손실 빗금(45° · danger 선 + danger-soft 바탕) — 인쇄에도 남게 SVG 무늬로 */
function Hatch() {
  const raw = useId();
  const id = `bx-hatch-${raw.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <svg aria-hidden className="block size-full" preserveAspectRatio="none">
      <defs>
        <pattern
          id={id}
          width="6"
          height="6"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <rect width="6" height="6" className="fill-danger-soft" />
          <line x1="1" y1="0" x2="1" y2="6" strokeWidth="2" className="stroke-danger" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}

/**
 * 회수재원 배분 막대(design.md 7.8). 조각 여섯 + 미회수 손실 빗금 + 사업비 점선, 범례에 순서 · 이름 · 금액.
 * 막대 폭의 기준은 회수재원과 사업비 중 큰 값(그림 비율일 뿐 — 금액은 받은 값 그대로 적는다).
 */
export function WaterfallBar({
  segments,
  revenue,
  cost,
  shortfall,
  extras = [],
  title,
  meta,
  numbered = true,
  className,
}: WaterfallBarProps) {
  const scale = Math.max(revenue, cost, 1);
  const pctOf = (v: number) => `${(Math.max(v, 0) / scale) * 100}%`;
  const costPos = (Math.max(cost, 0) / scale) * 100;
  const hasShortfall = shortfall !== undefined && shortfall > 0;
  return (
    <div className={cx("@container flex flex-col gap-3", className)}>
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
        <div className="min-w-0">
          <p className="m-0 text-sm font-semibold text-fg">
            {title ?? `회수재원 ${eok(revenue)}은 어디로 가는가`}
          </p>
          <p className="m-0 text-xs text-fg-body">
            점선 = 사업비 <span className="font-semibold tabular-nums text-fg">{eok(cost)}</span>
          </p>
        </div>
        {meta && <div className="flex shrink-0 items-center gap-2">{meta}</div>}
      </div>

      <div aria-hidden className="relative pt-6">
        <span
          className={cx(
            "absolute top-0 whitespace-nowrap text-2xs font-bold tabular-nums text-fg",
            costPos > 60 ? "-translate-x-full pr-1.5" : "pl-1.5",
          )}
          style={{ left: `${costPos}%` }}
        >
          사업비 {eok(cost)}
        </span>
        <div className="flex h-4 gap-0.5 overflow-hidden rounded-sm bg-surface-3">
          {segments
            .filter((s) => s.amount > 0)
            .map((s) => (
              <span
                key={s.key}
                className={cx("h-full", seriesBg[waterfallPart[s.key].series])}
                style={{ width: pctOf(s.amount) }}
              />
            ))}
          {hasShortfall && (
            <span className="h-full min-w-1 shrink" style={{ width: pctOf(shortfall) }}>
              <Hatch />
            </span>
          )}
        </div>
        <span
          className="absolute top-5 -bottom-1 w-0 border-l-2 border-dashed border-fg"
          style={{ left: `${costPos}%` }}
        />
      </div>

      <ol className="m-0 grid list-none grid-cols-1 gap-x-6 gap-y-1.5 p-0 @md:grid-cols-2 @3xl:grid-cols-3">
        {segments.map((s, i) => {
          const part = waterfallPart[s.key];
          return (
            <li key={s.key} className="flex items-center gap-2 text-sm text-fg">
              {numbered && (
                <span
                  aria-hidden
                  className="w-3 shrink-0 text-2xs font-bold tabular-nums text-fg-muted"
                >
                  {i + 1}
                </span>
              )}
              <SeriesDot series={part.series} />
              <span className="min-w-0">
                {numbered && <span className="sr-only">{i + 1}순위 </span>}
                {s.label ?? part.label}
              </span>
              <span className="ml-auto font-bold tabular-nums">{eok(s.amount)}</span>
            </li>
          );
        })}
      </ol>

      {(hasShortfall || extras.length > 0) && (
        <ul className="m-0 flex list-none flex-col gap-1.5 border-t border-line p-0 pt-2.5">
          {hasShortfall && (
            <li className="flex items-center gap-2 text-sm font-semibold text-danger">
              <AlertOctagon aria-hidden className="size-4 shrink-0" />
              <span>미회수 손실</span>
              <span className="ml-auto font-bold tabular-nums">−{eok(shortfall)}</span>
            </li>
          )}
          {extras.map((x, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: 정적 목록
            <li key={i} className="flex items-center gap-2 text-sm text-fg-body">
              <span>{x.label}</span>
              <span className="ml-auto font-semibold tabular-nums text-fg">{eok(x.amount)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
