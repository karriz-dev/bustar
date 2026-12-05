import { Loader2 } from "lucide-react";
import {
  type AnchorHTMLAttributes,
  type ButtonHTMLAttributes,
  forwardRef,
  type ReactNode,
} from "react";
import { cx } from "../../utils/cx";
import { LinkBase } from "../Link/Link";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** primary: 화면당 하나의 주 행동 · secondary: 나란한 보조 행동 · ghost: 표 안 · 머리말 · danger: 되돌리기 어려운 행동 */
  variant?: ButtonVariant;
  /** sm(36px)은 백오피스 표 안에서만. 모바일은 md(44px) 이상 */
  size?: ButtonSize;
  loading?: boolean;
  iconStart?: ReactNode;
  iconEnd?: ReactNode;
  /** 폭을 부모에 맞춘다(하단 고정 행동 버튼) */
  block?: boolean;
}

const variants: Record<ButtonVariant, string> = {
  primary:
    "bg-accent-fill text-on-accent hover:bg-accent-fill-hover active:bg-accent-fill-hover disabled:bg-surface-3 disabled:text-fg-disabled",
  secondary:
    "border border-line-strong bg-transparent text-fg hover:bg-surface-3 active:bg-surface-3 disabled:border-line disabled:text-fg-disabled",
  ghost:
    "bg-transparent text-fg-body hover:bg-surface-3 hover:text-fg active:bg-surface-3 disabled:text-fg-disabled",
  danger:
    "border border-danger bg-danger-soft text-danger hover:bg-surface-3 active:bg-surface-3 disabled:border-line disabled:bg-transparent disabled:text-fg-disabled",
};

const sizes: Record<ButtonSize, string> = {
  sm: "min-h-9 gap-1.5 rounded-md px-3 text-sm",
  md: "min-h-(--bx-touch) gap-2 rounded-md px-4 text-md",
  lg: "min-h-13 gap-2 rounded-lg px-5 text-md",
};

/** 단추 모양 클래스 — 링크를 단추처럼 보일 때(ButtonLink) */
export function buttonClass({
  variant = "primary",
  size = "md",
  block = false,
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  block?: boolean;
} = {}): string {
  return cx(
    "inline-flex select-none items-center justify-center font-bold transition-colors duration-(--bx-dur-fast) disabled:cursor-not-allowed",
    variants[variant],
    sizes[size],
    block && "w-full",
  );
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = "primary",
    size = "md",
    loading = false,
    iconStart,
    iconEnd,
    block = false,
    disabled,
    className,
    children,
    type = "button",
    ...rest
  },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cx(buttonClass({ variant, size, block }), className)}
      {...rest}
    >
      {loading ? (
        <Loader2 aria-hidden className="size-4 shrink-0 animate-spin" />
      ) : (
        iconStart && (
          <span aria-hidden className="inline-flex shrink-0 [&>svg]:size-4">
            {iconStart}
          </span>
        )
      )}
      <span>{children}</span>
      {iconEnd && !loading && (
        <span aria-hidden className="inline-flex shrink-0 [&>svg]:size-4">
          {iconEnd}
        </span>
      )}
    </button>
  );
});

export interface ButtonLinkProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  block?: boolean;
  iconStart?: ReactNode;
  iconEnd?: ReactNode;
  /** 새 창(예매처 · 탐색기). 낭독기에 "(새 창)"을 붙인다 */
  external?: boolean;
}

/** 이동은 링크로 — 단추 모양의 <a>(예매처로 가기 · 다른 화면으로). 안쪽 이동은 주입된 라우터 링크 */
export const ButtonLink = forwardRef<HTMLAnchorElement, ButtonLinkProps>(function ButtonLink(
  {
    variant = "secondary",
    size = "md",
    block = false,
    iconStart,
    iconEnd,
    external = false,
    className,
    children,
    ...rest
  },
  ref,
) {
  return (
    <LinkBase
      ref={ref}
      external={external}
      className={cx(buttonClass({ variant, size, block }), className)}
      {...rest}
    >
      {iconStart && (
        <span aria-hidden className="inline-flex shrink-0 [&>svg]:size-4">
          {iconStart}
        </span>
      )}
      <span>{children}</span>
      {external && <span className="sr-only">(새 창)</span>}
      {iconEnd && (
        <span aria-hidden className="inline-flex shrink-0 [&>svg]:size-4">
          {iconEnd}
        </span>
      )}
    </LinkBase>
  );
});
