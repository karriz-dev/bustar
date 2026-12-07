import darkPng96 from "../../assets/brand/bustar-logo-dark-bg-96.png";
import darkWebp96 from "../../assets/brand/bustar-logo-dark-bg-96.webp";
import darkPng216 from "../../assets/brand/bustar-logo-dark-bg-216.png";
import darkWebp216 from "../../assets/brand/bustar-logo-dark-bg-216.webp";
import lightPng96 from "../../assets/brand/bustar-logo-light-bg-96.png";
import lightWebp96 from "../../assets/brand/bustar-logo-light-bg-96.webp";
import lightPng216 from "../../assets/brand/bustar-logo-light-bg-216.png";
import lightWebp216 from "../../assets/brand/bustar-logo-light-bg-216.webp";
import markPng96 from "../../assets/brand/bustar-mark-96.png";
import markWebp96 from "../../assets/brand/bustar-mark-96.webp";
import markPng192 from "../../assets/brand/bustar-mark-192.png";
import markWebp192 from "../../assets/brand/bustar-mark-192.webp";
import { cx } from "../../utils/cx";

/** full 가로 로고(별 + BUSTAR + 스우시) · mark 별만(정사각) */
export type LogoVariant = "full" | "mark";
/** dark-bg 원본(흰 글자) · light-bg 글자만 잉크색(흰 종이 · 인쇄) · auto data-theme 를 따른다 */
export type LogoTone = "dark-bg" | "light-bg" | "auto";
/** 높이 — xs 20 · sm 24 · md 32 · lg 48 · xl 64 (px) */
export type LogoSize = "xs" | "sm" | "md" | "lg" | "xl";

export const LOGO_HEIGHTS: Record<LogoSize, number> = { xs: 20, sm: 24, md: 32, lg: 48, xl: 64 };
/** 가로 로고의 가로 : 세로(잘라 낸 원본 1260 × 324) */
export const LOGO_ASPECT = 1260 / 324;
/** 최소 높이(px) — full 20 · mark 16 (design.md 7.5) */
export const LOGO_MIN_HEIGHT: Record<LogoVariant, number> = { full: 20, mark: 16 };

interface Source {
  webp: string;
  png: string;
  w: number;
}

const files: Record<"dark-bg" | "light-bg" | "mark", [Source, Source]> = {
  "dark-bg": [
    { webp: darkWebp96, png: darkPng96, w: 373 },
    { webp: darkWebp216, png: darkPng216, w: 840 },
  ],
  "light-bg": [
    { webp: lightWebp96, png: lightPng96, w: 373 },
    { webp: lightWebp216, png: lightPng216, w: 840 },
  ],
  mark: [
    { webp: markWebp96, png: markPng96, w: 96 },
    { webp: markWebp192, png: markPng192, w: 192 },
  ],
};

export interface LogoProps {
  variant?: LogoVariant;
  /** 바탕에 맞춘 판(기본 dark-bg). mark 는 두 바탕에서 같은 그림 */
  tone?: LogoTone;
  /** 높이 단계(기본 md 32px). height 를 주면 그 값 */
  size?: LogoSize;
  /** 높이(px) — 최소 full 20 · mark 16 아래로 내리지 않는다 */
  height?: number;
  /** 이름(기본 "BUSTAR"). 링크 안이면 "BUSTAR 홈" 처럼 */
  label?: string;
  /** 옆에 같은 이름 글자가 있어 장식일 때 — 낭독기에서 뺀다 */
  decorative?: boolean;
  /** 화면 첫 그림(머리말 · 스플래시)이면 eager(기본 eager) */
  loading?: "eager" | "lazy";
  className?: string;
}

function Picture({
  src,
  height,
  width,
  alt,
  loading,
  className,
}: {
  src: [Source, Source];
  height: number;
  width: number;
  alt: string;
  loading: "eager" | "lazy";
  className?: string;
}) {
  const sizes = `${width}px`;
  return (
    <picture className={cx("shrink-0", className)}>
      <source
        type="image/webp"
        srcSet={src.map((s) => `${s.webp} ${s.w}w`).join(", ")}
        sizes={sizes}
      />
      <img
        src={src[0].png}
        srcSet={src.map((s) => `${s.png} ${s.w}w`).join(", ")}
        sizes={sizes}
        alt={alt}
        width={width}
        height={height}
        loading={loading}
        decoding="async"
        draggable={false}
        className="block max-w-none select-none"
        style={{ height, width }}
      />
    </picture>
  );
}

/**
 * 정식 로고(design.md 7.5 Logo — 사용자 제공 원본을 자르고 줄인 파일만 쓴다. 다시 그리지 않는다).
 * 크기는 높이로만 정하고 가로는 비율대로(늘이지 않는다). 이름은 alt "BUSTAR".
 */
export function Logo({
  variant = "full",
  tone = "dark-bg",
  size = "md",
  height,
  label = "BUSTAR",
  decorative = false,
  loading = "eager",
  className,
}: LogoProps) {
  const h = Math.max(height ?? LOGO_HEIGHTS[size], LOGO_MIN_HEIGHT[variant]);
  const w = variant === "mark" ? h : Math.round(h * LOGO_ASPECT);
  const alt = decorative ? "" : label;
  const common = { height: h, width: w, loading };
  if (variant === "mark") {
    return (
      <span className={cx("bx-logo inline-flex", className)} data-variant="mark">
        <Picture src={files.mark} alt={alt} {...common} />
      </span>
    );
  }
  if (tone === "auto") {
    // 두 판을 두고 data-theme 로 하나만 보인다(인쇄 · 라이트 묶음에서 흰 글자가 사라지지 않게)
    return (
      <span className={cx("bx-logo inline-flex", className)} data-variant="full" data-tone="auto">
        <Picture src={files["dark-bg"]} alt={alt} {...common} className="theme-light:hidden" />
        <Picture
          src={files["light-bg"]}
          alt={alt}
          {...common}
          loading="lazy"
          className="hidden theme-light:block"
        />
      </span>
    );
  }
  return (
    <span className={cx("bx-logo inline-flex", className)} data-variant="full" data-tone={tone}>
      <Picture src={files[tone]} alt={alt} {...common} />
    </span>
  );
}
