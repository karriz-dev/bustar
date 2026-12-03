import { Star } from "lucide-react";
import { cx } from "../../utils/cx";

/** 글자 로고(임시). 정식 로고 SVG 가 생기면 바꾼다 */
export function Wordmark({ size = "md", className }: { size?: "sm" | "md"; className?: string }) {
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1 font-bold italic tracking-tight text-fg",
        size === "md" ? "text-h3" : "text-md",
        className,
      )}
    >
      <Star
        aria-hidden
        className={cx("fill-accent text-accent", size === "md" ? "size-5" : "size-4")}
      />
      BUSTAR
    </span>
  );
}
