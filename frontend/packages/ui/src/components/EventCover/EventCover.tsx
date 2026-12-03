import type { ReactNode } from "react";
import { cx } from "../../utils/cx";
import type { Scene } from "../Badge/Badge";

const sceneVar: Record<Scene, string> = {
  festival: "var(--bx-scene-festival)",
  stage: "var(--bx-scene-stage)",
  popup: "var(--bx-scene-popup)",
};
const sceneStroke: Record<Scene, string> = {
  festival: "stroke-scene-festival",
  stage: "stroke-scene-stage",
  popup: "stroke-scene-popup",
};
const sceneFill: Record<Scene, string> = {
  festival: "fill-scene-festival",
  stage: "fill-scene-stage",
  popup: "fill-scene-popup",
};

function Pattern({ scene }: { scene: Scene }) {
  if (scene === "festival") {
    // 파도 줄 + 달
    return (
      <>
        <circle cx="262" cy="34" r="22" className={sceneFill[scene]} opacity="0.55" />
        {[48, 64, 80, 96, 112].map((y, i) => (
          <path
            key={y}
            d={`M-20 ${y} q 20 -10 40 0 t 40 0 t 40 0 t 40 0 t 40 0 t 40 0 t 40 0 t 40 0 t 40 0`}
            fill="none"
            strokeWidth="2.5"
            className={sceneStroke[scene]}
            opacity={0.25 + i * 0.12}
          />
        ))}
      </>
    );
  }
  if (scene === "stage") {
    // 조명 줄기 + 무대 바닥
    return (
      <>
        {[70, 160, 250].map((x, i) => (
          <polygon
            key={x}
            points={`${x - 6},0 ${x + 6},0 ${x + 46 - i * 10},104 ${x - 46 + i * 10},104`}
            className={sceneFill[scene]}
            opacity={0.22 + i * 0.08}
          />
        ))}
        <rect x="0" y="104" width="320" height="16" className={sceneFill[scene]} opacity="0.6" />
      </>
    );
  }
  // 팝업: 블록 격자
  const cells: ReactNode[] = [];
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 14; c++) {
      const on = (r * 7 + c * 3) % 5;
      cells.push(
        <rect
          key={`${r}-${c}`}
          x={6 + c * 23}
          y={6 + r * 23}
          width="17"
          height="17"
          rx="3"
          className={sceneFill[scene]}
          opacity={on === 0 ? 0.7 : on === 1 ? 0.35 : 0.12}
        />,
      );
    }
  }
  return <>{cells}</>;
}

export interface EventCoverProps {
  scene: Scene;
  /** 가운데 아래 이니셜(예: W27). 실제 행사 사진 · 로고를 쓰지 않는다 */
  initials: string;
  /** 위 왼쪽 · 오른쪽에 얹을 배지(불투명 바탕 배지만) */
  topLeft?: ReactNode;
  topRight?: ReactNode;
  size?: "card" | "hero";
  className?: string;
}

/** 행사 이미지 자리 표시 — 장면별 무늬 + 이니셜. 분명히 가짜로 보이게, 글자는 그림 위에 올리지 않는다(배지 제외) */
export function EventCover({
  scene,
  initials,
  topLeft,
  topRight,
  size = "card",
  className,
}: EventCoverProps) {
  return (
    <div
      className={cx("relative overflow-hidden", size === "card" ? "h-28" : "h-44", className)}
      style={{ backgroundColor: `color-mix(in srgb, ${sceneVar[scene]} 16%, var(--bx-surface-2))` }}
    >
      <svg
        aria-hidden
        viewBox="0 0 320 120"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 size-full"
      >
        <Pattern scene={scene} />
      </svg>
      <span
        aria-hidden
        className="absolute bottom-3 left-3 rounded-sm bg-bg px-2 py-0.5 font-mono text-xs font-bold tracking-eyebrow text-fg"
      >
        {initials}
      </span>
      {(topLeft || topRight) && (
        <div className="absolute inset-x-3 top-3 flex items-start justify-between gap-2">
          <div>{topLeft}</div>
          <div>{topRight}</div>
        </div>
      )}
    </div>
  );
}
