import { AlertTriangle } from "lucide-react";
import type { ReactNode } from "react";
import { cx } from "../../utils/cx";
import { formatPercent } from "../../utils/format";
import { type Marker, MarkerLegend, pct, WithheldMarkersNote } from "../_shared/markers";
import { type SellThroughZone, ZoneBadge } from "../Badge/Badge";

/** 띠 안 구간 이름(덱 v7 12장) */
export const TRANCHE_ZONE_LABELS: Record<SellThroughZone, string> = {
  loss: "관객 원금 손실",
  absorbed: "금융사 흡수",
  profit: "이익 분배",
};

export interface SellThroughRiskBarProps {
  /** 라벨(기본 "업그레이드권 판매율") */
  label?: ReactNode;
  /** 지금 판매율(%) — 백엔드 값. 없으면 currentLabel(기본 "판매 전") */
  current?: number | null;
  /** 지금 값이 없을 때 글자(기본 "판매 전") */
  currentLabel?: ReactNode;
  /** 관객 원금 손실 시작 판매율(%) — 이 값 "미만"에서 관객 원금 손실 */
  lossStart?: number;
  /** 손익분기 판매율(%) */
  breakEven?: number;
  /** 지금 판매율의 구간(백엔드 zone) — 주면 값 옆에 ZoneBadge(화면이 판단하지 않는다) */
  zone?: SellThroughZone | (string & {});
  /** 띠 안 구간 이름을 바꿀 때 */
  zoneLabels?: Partial<Record<SellThroughZone, string>>;
  /** 값의 출처(예: <FlagBadge kind="mock" label="예매처 · 모의 연동" />) */
  meta?: ReactNode;
  /**
   * 승인 전(D-24): 띠 · 기준선 없이 빈 트랙 + 한 줄.
   * true 면 "손익분기 · 원금 손실 시작 기준선은 증권신고서와 함께 공시합니다.", 글자를 주면 그 글자
   */
  withheld?: boolean | ReactNode;
  /** md: 콘솔 · 신고서(띠 16px · 이름 12px) · sm: 투자자 앱(띠 12px · 이름 11px) */
  size?: "sm" | "md";
  /** 아래 한 줄(예: 일 1회 공시 · 마지막 갱신) */
  footnote?: ReactNode;
  className?: string;
}

/**
 * 판매율 위험 막대(design.md 7.8, 덱 v7 10장 원칙 3 · 12장). 같은 막대 위에
 * 구간 셋(관객 원금 손실 · 금융사 흡수 · 이익 분배) + 기준선 둘(관객 손실 시작 · 손익분기) + 지금 판매율.
 * 기준 · 구간은 모두 받은 값 — 띠는 그림이고 이름 · 값은 글자로 나온다.
 */
export function SellThroughRiskBar({
  label = "업그레이드권 판매율",
  current,
  currentLabel = "판매 전",
  lossStart,
  breakEven,
  zone,
  zoneLabels,
  meta,
  withheld,
  size = "md",
  footnote,
  className,
}: SellThroughRiskBarProps) {
  const held =
    (withheld !== undefined && withheld !== false && withheld !== null) ||
    lossStart === undefined ||
    breakEven === undefined;
  const names = { ...TRANCHE_ZONE_LABELS, ...zoneLabels };
  const hasCurrent = current !== undefined && current !== null && Number.isFinite(current);
  const cur = hasCurrent ? pct(current, 0, 100) : 0;

  const markers: Marker[] = held
    ? []
    : [
        {
          value: lossStart,
          label: "관객 손실 시작",
          tone: "danger",
          valueLabel: `${formatPercent(lossStart)} 미만`,
        },
        { value: breakEven, label: "손익분기", tone: "warning" },
      ];

  const ls = held ? 0 : pct(lossStart, 0, 100);
  const be = held ? 0 : Math.max(pct(breakEven, 0, 100), ls);
  const band = size === "md" ? "h-4" : "h-3";
  const label_ = size === "md" ? "text-xs" : "text-2xs";

  return (
    <div className={cx("flex flex-col gap-2", className)}>
      <div className="flex flex-wrap items-end justify-between gap-x-3 gap-y-1">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className="text-sm font-semibold text-fg-body">{label}</span>
          {meta}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {zone && <ZoneBadge zone={zone} structure="tranche" />}
          {hasCurrent ? (
            <span
              className={cx(
                "font-bold tabular-nums tracking-tight text-fg",
                size === "md" ? "text-h3" : "text-md",
              )}
            >
              {formatPercent(current)}
            </span>
          ) : (
            <span className="text-sm font-semibold text-fg-body">{currentLabel}</span>
          )}
        </div>
      </div>

      {held ? (
        <>
          <div aria-hidden className="relative h-2.5 overflow-hidden rounded-full bg-surface-3">
            {hasCurrent && (
              <div className="h-full rounded-full bg-accent" style={{ width: `${cur}%` }} />
            )}
          </div>
          <WithheldMarkersNote
            {...(withheld !== undefined && withheld !== true && withheld !== false
              ? { text: withheld }
              : {})}
          />
        </>
      ) : (
        <>
          <div aria-hidden className="flex flex-col gap-1.5 pt-1">
            <div className="relative">
              <div className={cx("flex overflow-hidden rounded-sm", band)}>
                <span className="bg-danger-soft" style={{ width: `${ls}%` }} />
                <span
                  className="border-l-2 border-danger bg-warning-soft"
                  style={{ width: `${be - ls}%` }}
                />
                <span className="flex-1 border-l-2 border-warning bg-surface-3" />
              </div>
              {hasCurrent && (
                <span
                  className="absolute -top-1 -bottom-1 w-1 -translate-x-1/2 rounded-full bg-fg ring-2 ring-surface"
                  style={{ left: `${cur}%` }}
                />
              )}
            </div>
            <div className={cx("flex font-bold text-fg", label_)}>
              <span
                className="flex items-start justify-center gap-1 px-0.5 text-center"
                style={{ width: `${ls}%` }}
              >
                {ls > 0 && (
                  <>
                    <AlertTriangle className="mt-px size-3 shrink-0 text-danger" />
                    <span>{names.loss}</span>
                  </>
                )}
              </span>
              <span className="px-0.5 text-center" style={{ width: `${be - ls}%` }}>
                {be - ls > 0 && names.absorbed}
              </span>
              <span className="flex-1 px-0.5 text-center">{be < 100 && names.profit}</span>
            </div>
          </div>
          <MarkerLegend markers={markers} />
          <p className="sr-only">
            구간: {names.loss} 0~{formatPercent(lossStart)} 미만, {names.absorbed}{" "}
            {formatPercent(lossStart)}~{formatPercent(breakEven)}, {names.profit}{" "}
            {formatPercent(breakEven)} 이상.
          </p>
        </>
      )}
      {footnote && <p className="m-0 text-xs text-fg-body">{footnote}</p>}
    </div>
  );
}
