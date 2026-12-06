import { Star } from "lucide-react";
import { cx } from "../../utils/cx";

const sizes = {
  sm: { text: "gap-1 text-md", star: "size-4" },
  md: { text: "gap-1 text-h3", star: "size-5" },
  lg: { text: "gap-2 text-display", star: "size-10" },
} as const;

/**
 * 글자 로고(임시). 정식 로고 SVG 가 생기면 바꾼다.
 * sm: 갤러리 머리 · md: 머리말 · 로그인 머리 · lg(40px): 스플래시만(design.md 7.5)
 */
export function Wordmark({
  size = "md",
  className,
}: {
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const s = sizes[size];
  return (
    <span
      className={cx(
        "inline-flex items-center font-bold italic tracking-tight text-fg",
        s.text,
        className,
      )}
    >
      <Star aria-hidden className={cx("shrink-0 fill-accent text-accent", s.star)} />
      BUSTAR
    </span>
  );
}
