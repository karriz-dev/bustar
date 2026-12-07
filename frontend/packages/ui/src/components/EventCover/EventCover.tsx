import { Image as ImageIcon } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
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

export interface EventCoverImage {
  /** 이미지 주소(예: /media/events/brf-27/hero.webp) */
  src: string;
  /** 대체 문구 — 무엇이 보이는지 한 문장 + 성격(예: "… (예시 이미지 · AI 생성)") */
  alt: string;
  /** 출처 문구(이미지 바로 아래, 지우지 않는다) — "예시 이미지 · AI 생성" · "사진: … · CC BY-SA 4.0 (잘라 씀)" */
  credit: ReactNode;
  srcSet?: string;
  sizes?: string;
  /** object-position(초점, 예: "50% 40%") */
  position?: string;
  /**
   * WebP 를 못 여는 브라우저용 대체(예: /media/events/brf-27/hero.jpg — api.md media.*Fallback).
   * 주면 <picture>: <source type={sourceType}> 에 src · srcSet, <img> 에 fallbackSrc
   */
  fallbackSrc?: string;
  /** 대체 크기 목록(jpg srcSet) */
  fallbackSrcSet?: string;
  /** <source> 의 type(기본: src 확장자로 — .webp → image/webp, .avif → image/avif) */
  sourceType?: string;
}

function typeOf(src: string): string | undefined {
  const path = src.split(/[?#]/)[0]?.toLowerCase() ?? "";
  if (path.endsWith(".webp")) return "image/webp";
  if (path.endsWith(".avif")) return "image/avif";
  return undefined;
}

export interface EventCoverProps {
  scene: Scene;
  /** 자리 표시 · 그림 왼쪽 아래 배지 글자(예: BRF-27). 실제 행사 사진 · 로고를 쓰지 않는다 */
  initials: string;
  /** 행사 이미지(design.md 7.9). 없거나 못 불러오면 같은 비율의 자리 표시(장면 무늬 + 이니셜) */
  image?: EventCoverImage;
  /** 위 왼쪽 · 오른쪽에 얹을 배지(불투명 바탕 배지만) */
  topLeft?: ReactNode;
  topRight?: ReactNode;
  /** card 4:3 · hero 16:9 */
  size?: "card" | "hero";
  className?: string;
}

/**
 * 행사 이미지(7.9) 또는 자리 표시(장면 무늬 + 이니셜). 비율은 카드 4:3 · 히어로 16:9 — 이미지가 없어도 같은 자리.
 * 그림 위에는 불투명 배지만 얹고, 출처 문구는 이미지 바로 아래 한 줄(지우지 않는다).
 */
export function EventCover({
  scene,
  initials,
  image,
  topLeft,
  topRight,
  size = "card",
  className,
}: EventCoverProps) {
  const [failed, setFailed] = useState(false);
  // 주소가 바뀌면 다시 불러 본다
  const src = image?.src;
  useEffect(() => {
    if (src) setFailed(false);
  }, [src]);
  const showImage = image !== undefined && !failed;
  const h = size === "hero" ? 180 : 240;
  const frame = (
    <div
      className={cx(
        "relative overflow-hidden",
        size === "card" ? "aspect-4/3" : "aspect-video",
        !showImage && className,
      )}
      style={
        showImage
          ? undefined
          : { backgroundColor: `color-mix(in srgb, ${sceneVar[scene]} 16%, var(--bx-surface-2))` }
      }
    >
      {showImage ? (
        image.fallbackSrc ? (
          <picture>
            <source
              srcSet={image.srcSet ?? image.src}
              {...(image.sizes ? { sizes: image.sizes } : {})}
              {...((image.sourceType ?? typeOf(image.src))
                ? { type: image.sourceType ?? typeOf(image.src) }
                : {})}
            />
            <img
              src={image.fallbackSrc}
              alt={image.alt}
              {...(image.fallbackSrcSet ? { srcSet: image.fallbackSrcSet } : {})}
              {...(image.sizes ? { sizes: image.sizes } : {})}
              loading={size === "hero" ? "eager" : "lazy"}
              fetchPriority={size === "hero" ? "high" : "auto"}
              decoding="async"
              onError={() => setFailed(true)}
              className="absolute inset-0 size-full object-cover"
              style={image.position ? { objectPosition: image.position } : undefined}
            />
          </picture>
        ) : (
          <img
            src={image.src}
            alt={image.alt}
            {...(image.srcSet ? { srcSet: image.srcSet } : {})}
            {...(image.sizes ? { sizes: image.sizes } : {})}
            loading={size === "hero" ? "eager" : "lazy"}
            fetchPriority={size === "hero" ? "high" : "auto"}
            decoding="async"
            onError={() => setFailed(true)}
            className="absolute inset-0 size-full object-cover"
            style={image.position ? { objectPosition: image.position } : undefined}
          />
        )
      ) : (
        <svg
          aria-hidden
          viewBox={`0 0 320 ${h}`}
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 size-full"
        >
          <g transform={`translate(0 ${h - 120})`}>
            <Pattern scene={scene} />
          </g>
        </svg>
      )}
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
  if (!showImage) return frame;
  return (
    <figure className={cx("m-0", className)}>
      {frame}
      <figcaption className="flex items-center gap-1.5 px-4 pt-2 text-xs text-fg-muted">
        <ImageIcon aria-hidden className="size-3.5 shrink-0" />
        <span>{image.credit}</span>
      </figcaption>
    </figure>
  );
}
