import printPng from "../../assets/brand/bustar-logo-light-bg-print.png";
import appleTouch from "../../assets/brand/public/icons/apple-touch-icon.png";
import faviconPng32 from "../../assets/brand/public/icons/favicon-32.png";
import faviconPng48 from "../../assets/brand/public/icons/favicon-48.png";
import icon192 from "../../assets/brand/public/icons/icon-192.png";
import icon512 from "../../assets/brand/public/icons/icon-512.png";
import ogImage from "../../assets/brand/public/og-image.png";

/**
 * 브랜드 파일 주소(번들러가 준 주소) — 신고서 인쇄 표지처럼 <img> 로 직접 쓸 때.
 * printLight: 흰 종이용 가로 로고 원본 크기(1260 × 324 PNG) — design.md 7.5
 */
export const BRAND_FILES = {
  printLight: printPng,
} as const;

/**
 * 앱 public 에 복사해 고정 주소로 쓰는 파일(파비콘 · 홈 화면 아이콘 · 공유 그림)의 미리보기 주소 — 갤러리 · 시험용.
 * 앱 index.html · manifest 는 이 주소가 아니라 public 고정 주소(/favicon.ico · /icons/… · /og-image.png)를 쓴다.
 */
export const BRAND_PUBLIC_FILES = {
  favicon32: faviconPng32,
  favicon48: faviconPng48,
  appleTouchIcon: appleTouch,
  icon192,
  icon512,
  ogImage,
} as const;
