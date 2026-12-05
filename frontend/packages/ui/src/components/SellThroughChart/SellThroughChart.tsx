import { type ReactNode, useId } from "react";
import { cx } from "../../utils/cx";
import { formatPercent } from "../../utils/format";
import { type Marker, MarkerLegend, markerBg, pct, WithheldMarkersNote } from "../_shared/markers";

export interface SellThroughPoint {
  /** 점 이름(예: 1차 예매(D-45) — api.md §5.6 history[].label). 낭독기 표에 */
  label: string;
  /** x 축에 보일 짧은 글자(예: D-45). 없으면 label */
  shortLabel?: string;
  /** 판매율 %(백엔드 Rate.pct 그대로 — 화면이 다시 계산하지 않는다) */
  value: number;
  /** 값 글자(기본: formatPercent(value) — 81.4%) */
  valueLabel?: string;
}

export interface SellThroughChartProps {
  /** 기본: 티켓 판매율 */
  title?: ReactNode;
  /** 배치마다 백엔드가 준 판매율 점(시간 순). 화면은 점을 만들거나 보간하지 않는다 */
  points: SellThroughPoint[];
  /** 손익분기 · 원금 손실 시작 기준선(ProgressBar 와 같은 꼴). 승인 전 투자자 화면에는 주지 않는다 */
  markers?: Marker[];
  /**
   * 승인 전(D-24): 선 · 범례 없이 한 줄 안내.
   * true 면 "손익분기 · 원금 손실 시작 기준선은 증권신고서와 함께 공시합니다.", 글자를 주면 그 글자
   */
  markersWithheld?: boolean | ReactNode;
  /** 오른쪽 큰 값(기본: 마지막 점의 값 글자) */
  current?: ReactNode;
  /** 지금 값 옆 구간 배지(백엔드 판단 — 예: <Badge>손익분기 넘음</Badge>) */
  status?: ReactNode;
  /** 출처 배지(예: 가상 예매 데이터 · 예매처 모의 연동) */
  meta?: ReactNode;
  /** 그림 아래 각주(예: 마지막 갱신 · 판매 매수) */
  footnote?: ReactNode;
  /** 점이 없을 때 */
  emptyText?: ReactNode;
  /** y 축 끝(기본 100%) */
  max?: number;
  /** md: 콘솔(그림 192px) · sm: 투자자 앱(144px) */
  size?: "sm" | "md";
  className?: string;
}

const GRID = [0, 25, 50, 75, 100];
const AXIS = [100, 50, 0];

/** x 축 글자를 보일 점 — 6개 이하면 모두, 넘으면 처음 · 가운데 · 끝 */
function labelIndexes(n: number): Set<number> {
  if (n <= 6) return new Set(Array.from({ length: n }, (_, i) => i));
  return new Set([0, Math.floor((n - 1) / 2), n - 1]);
}

/**
 * 판매율 시계열(S8 판매율 공시). 선 · 점은 그림(aria-hidden)이고, 같은 값을 낭독기용 표로 준다.
 * 기준선은 선 + 이름 · 값 글자. 선 아래를 칠하지 않는다(design.md 7.2).
 */
export function SellThroughChart({
  title = "티켓 판매율",
  points,
  markers = [],
  markersWithheld,
  current,
  status,
  meta,
  footnote,
  emptyText = "아직 판매 기록이 없습니다. 가상 판매 배치를 돌리면 판매율이 쌓입니다.",
  max = 100,
  size = "md",
  className,
}: SellThroughChartProps) {
  const titleId = useId();
  const withheld =
    markersWithheld !== undefined && markersWithheld !== false && markersWithheld !== null;
  const lines = withheld ? [] : markers;
  const n = points.length;
  const last = n > 0 ? points[n - 1] : undefined;
  const textOf = (p: SellThroughPoint) => p.valueLabel ?? formatPercent(p.value);
  const shown = current ?? (last ? textOf(last) : undefined);
  const xOf = (i: number) => (n <= 1 ? 0 : (i / (n - 1)) * 100);
  const yOf = (v: number) => 100 - pct(v, 0, max);
  const polyline = points
    .map((p, i) => `${xOf(i).toFixed(2)},${yOf(p.value).toFixed(2)}`)
    .join(" ");
  const shownLabels = labelIndexes(n);
  const height = size === "md" ? "h-48" : "h-36";

  return (
    <figure aria-labelledby={titleId} className={cx("m-0 flex flex-col gap-3", className)}>
      <div className="flex flex-wrap items-end justify-between gap-x-3 gap-y-1">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span id={titleId} className="text-sm font-semibold text-fg-body">
            {title}
          </span>
          {meta}
        </div>
        {(shown !== undefined || status) && (
          <div className="flex flex-wrap items-center gap-2">
            {status}
            {shown !== undefined && (
              <span className="text-h2 font-bold tabular-nums tracking-tight text-fg">{shown}</span>
            )}
          </div>
        )}
      </div>

      <div className="flex gap-2">
        <div
          aria-hidden
          className={cx("relative w-9 shrink-0 text-2xs tabular-nums text-fg-muted", height)}
        >
          {AXIS.map((v) => (
            <span
              key={v}
              className="absolute right-0 -translate-y-1/2 leading-none"
              style={{ top: `${yOf((v / 100) * max)}%` }}
            >
              {v}%
            </span>
          ))}
        </div>
        <div className="min-w-0 flex-1">
          <div className={cx("relative", height)}>
            <div aria-hidden className="absolute inset-0">
              {GRID.map((v) => (
                <span
                  key={v}
                  className="absolute inset-x-0 h-px bg-line"
                  style={{ top: `${100 - v}%` }}
                />
              ))}
              {n > 0 &&
                lines.map((m) => (
                  <span
                    key={`${m.label}-${m.value}`}
                    className={cx(
                      "absolute inset-x-0 h-0.5 -translate-y-1/2 rounded-full",
                      markerBg[m.tone ?? "neutral"],
                    )}
                    style={{ top: `${yOf(m.value)}%` }}
                  />
                ))}
              {n > 0 &&
                size === "md" &&
                lines.map((m) => (
                  <div
                    key={`${m.label}-${m.value}-label`}
                    className="absolute inset-x-0"
                    style={{ top: `${yOf(m.value)}%` }}
                  >
                    <span className="absolute right-1 bottom-1 rounded-sm bg-surface px-1 text-2xs font-bold whitespace-nowrap text-fg">
                      {m.label}{" "}
                      <span className="tabular-nums">{m.valueLabel ?? `${m.value}%`}</span>
                    </span>
                  </div>
                ))}
              {n > 1 && (
                <svg
                  aria-hidden="true"
                  className="absolute inset-0 size-full overflow-visible text-accent"
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                  focusable="false"
                >
                  <polyline
                    points={polyline}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    vectorEffect="non-scaling-stroke"
                  />
                </svg>
              )}
              {points.map((p, i) => (
                <span
                  // biome-ignore lint/suspicious/noArrayIndexKey: 시간 순 점 — 순서가 곧 정체
                  key={i}
                  className={cx(
                    "absolute -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent ring-2 ring-surface",
                    i === n - 1 ? "size-3" : "size-2",
                  )}
                  style={{ left: `${xOf(i)}%`, top: `${yOf(p.value)}%` }}
                />
              ))}
            </div>
            {n === 0 && (
              <p className="absolute inset-0 m-0 flex items-center justify-center px-4 text-center text-sm text-fg-muted">
                {emptyText}
              </p>
            )}
          </div>
          {n > 0 && (
            <div aria-hidden className="relative mt-1.5 h-4 text-2xs tabular-nums text-fg-muted">
              {points.map((p, i) =>
                shownLabels.has(i) ? (
                  <span
                    // biome-ignore lint/suspicious/noArrayIndexKey: 시간 순 점 — 순서가 곧 정체
                    key={i}
                    className={cx(
                      "absolute top-0 whitespace-nowrap",
                      i === 0 ? "" : i === n - 1 ? "-translate-x-full" : "-translate-x-1/2",
                    )}
                    style={{ left: `${xOf(i)}%` }}
                  >
                    {p.shortLabel ?? p.label}
                  </span>
                ) : null,
              )}
            </div>
          )}
        </div>
      </div>

      {n > 0 && (
        <table className="sr-only">
          <caption>{title} 기록</caption>
          <thead>
            <tr>
              <th scope="col">시점</th>
              <th scope="col">판매율</th>
            </tr>
          </thead>
          <tbody>
            {points.map((p, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: 시간 순 점 — 순서가 곧 정체
              <tr key={i}>
                <td>{p.label}</td>
                <td>{textOf(p)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <MarkerLegend markers={lines} />
      {withheld && (
        <WithheldMarkersNote {...(markersWithheld !== true ? { text: markersWithheld } : {})} />
      )}
      {footnote && <p className="m-0 text-xs text-fg-muted">{footnote}</p>}
    </figure>
  );
}
