import { type ReactNode, useId } from "react";
import { cx } from "../../utils/cx";
import { type Marker, MarkerLegend, markerBg, pct } from "../_shared/markers";

export interface SliderProps {
  label: ReactNode;
  value: number;
  onValueChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  /** 기준선(예: 원금 손실 시작 37.5 · 손익분기 65.3). 범례에 이름과 값이 글자로 나온다 */
  markers?: Marker[];
  /** 큰 값 표시(기본: 85%) */
  format?: (value: number) => string;
  /** 낭독기용 값 설명(예: "85%, 이익 구간") — 구간 판단은 쓰는 쪽(백엔드 값)이 준다 */
  getValueText?: (value: number) => string;
  /** 값 아래 상태 줄(예: <Badge>이익 구간</Badge>) */
  status?: ReactNode;
  disabled?: boolean;
  id?: string;
  className?: string;
}

/** 판매율 슬라이더. 브라우저 기본 range 를 그대로 써서 키보드(화살표 · Page · Home · End)가 된다 */
export function Slider({
  label,
  value,
  onValueChange,
  min = 0,
  max = 100,
  step = 1,
  markers = [],
  format = (v) => `${v}%`,
  getValueText,
  status,
  disabled,
  id,
  className,
}: SliderProps) {
  const auto = useId();
  const inputId = id ?? `bx-slider-${auto}`;
  const p = pct(value, min, max);
  return (
    <div className={cx("flex flex-col gap-2", className)}>
      <div className="flex items-end justify-between gap-3">
        <label htmlFor={inputId} className="text-sm font-semibold text-fg">
          {label}
        </label>
        <output htmlFor={inputId} className="text-h2 font-bold tabular-nums text-fg">
          {format(value)}
        </output>
      </div>
      {status && <div className="flex flex-wrap items-center gap-2">{status}</div>}
      <div className="group relative h-(--bx-touch)">
        <input
          id={inputId}
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          disabled={disabled}
          aria-valuetext={getValueText ? getValueText(value) : format(value)}
          onChange={(e) => onValueChange(Number(e.currentTarget.value))}
          className="absolute inset-0 z-10 m-0 h-full w-full cursor-pointer appearance-none bg-transparent opacity-0 disabled:cursor-not-allowed [&::-moz-range-thumb]:size-6 [&::-webkit-slider-thumb]:size-6 [&::-webkit-slider-thumb]:appearance-none"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-3 top-1/2 -translate-y-1/2"
        >
          <div className="relative h-2 rounded-full bg-surface-3">
            <div
              className={cx(
                "absolute inset-y-0 left-0 rounded-full",
                disabled ? "bg-fg-disabled" : "bg-accent",
              )}
              style={{ width: `${p}%` }}
            />
            {markers.map((m) => (
              <span
                key={`${m.label}-${m.value}`}
                className={cx(
                  "absolute top-1/2 h-5 w-0.5 -translate-x-1/2 -translate-y-1/2 rounded-full",
                  markerBg[m.tone ?? "neutral"],
                )}
                style={{ left: `${pct(m.value, min, max)}%` }}
              />
            ))}
          </div>
        </div>
        <div aria-hidden className="pointer-events-none absolute inset-x-3 top-1/2">
          <span
            className={cx(
              "absolute top-0 size-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 bg-fg group-has-[input:focus-visible]:outline-2 group-has-[input:focus-visible]:outline-offset-2 group-has-[input:focus-visible]:outline-focus",
              disabled ? "border-fg-disabled" : "border-accent",
            )}
            style={{ left: `${p}%` }}
          />
        </div>
      </div>
      <div aria-hidden className="flex justify-between px-1 text-2xs tabular-nums text-fg-muted">
        <span>{format(min)}</span>
        <span>{format(max)}</span>
      </div>
      <MarkerLegend markers={markers} />
    </div>
  );
}
