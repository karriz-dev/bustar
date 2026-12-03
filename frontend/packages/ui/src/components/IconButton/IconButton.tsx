import { type ButtonHTMLAttributes, forwardRef, type ReactNode } from "react";
import { cx } from "../../utils/cx";

export interface IconButtonProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "aria-label" | "children"> {
  /** 화면 낭독기가 읽을 이름 — 반드시 적는다(예: "뒤로", "공유", "주소 복사") */
  label: string;
  icon: ReactNode;
  variant?: "ghost" | "secondary";
  /** md 44px(모바일 기본) · sm 32px(백오피스 표 안) */
  size?: "sm" | "md";
}

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { label, icon, variant = "ghost", size = "md", className, type = "button", ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      title={label}
      className={cx(
        "inline-flex shrink-0 items-center justify-center rounded-md text-fg-body transition-colors duration-(--bx-dur-fast) hover:bg-surface-3 hover:text-fg disabled:cursor-not-allowed disabled:text-fg-disabled",
        variant === "secondary" && "border border-line-strong",
        size === "md" ? "size-(--bx-touch) [&>svg]:size-5" : "size-8 [&>svg]:size-4",
        className,
      )}
      {...rest}
    >
      {icon}
    </button>
  );
});
