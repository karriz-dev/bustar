import { Logo, type LogoSize } from "./Logo";

const sizes: Record<"sm" | "md" | "lg", LogoSize> = { sm: "sm", md: "md", lg: "xl" };

/**
 * 로고 자리(이름은 예전 그대로) — 이제 정식 로고(Logo full · tone auto)를 그린다.
 * sm 24px: 갤러리 머리 · 콘솔 사이드바 · md 32px: 머리말 · 로그인 머리 · lg 64px: 스플래시(design.md 7.5)
 */
export function Wordmark({
  size = "md",
  className,
}: {
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  return (
    <Logo variant="full" tone="auto" size={sizes[size]} {...(className ? { className } : {})} />
  );
}
