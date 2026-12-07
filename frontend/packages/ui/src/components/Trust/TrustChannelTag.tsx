import { Landmark } from "lucide-react";
import type { ReactNode } from "react";
import { cx } from "../../utils/cx";

/** 돈이 기록되는 길 — 신탁(모의, 체인 밖) · 체인(Solana devnet) */
export type TrustChannel = "trust" | "chain";

export const TRUST_CHANNEL_TEXT: Record<TrustChannel, string> = {
  trust: "신탁(모의)",
  chain: "체인(devnet)",
};

export interface TrustChannelTagProps {
  channel: TrustChannel;
  /** 글자를 바꿀 때만 — "(모의)" · "(devnet)" 은 지우지 않는다 */
  label?: ReactNode;
  className?: string;
}

/**
 * 원장 줄 · 흐름 칸의 경로 표시(design.md 7.10 · 10장). 신탁은 FlagBadge 와 같은 테두리 모양,
 * 체인은 Solana 점 둘 — 솔라나 색은 이 점에만 쓴다.
 */
export function TrustChannelTag({ channel, label, className }: TrustChannelTagProps) {
  return (
    <span
      className={cx(
        "inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-sm border border-line-strong px-1.5 py-0.5 text-2xs font-semibold text-fg-body",
        className,
      )}
    >
      {channel === "trust" ? (
        <Landmark aria-hidden className="size-3" />
      ) : (
        <span aria-hidden className="inline-flex">
          <span className="size-2 rounded-full bg-sol-purple" />
          <span className="-ml-0.5 size-2 rounded-full bg-sol-green" />
        </span>
      )}
      {label ?? TRUST_CHANNEL_TEXT[channel]}
    </span>
  );
}
