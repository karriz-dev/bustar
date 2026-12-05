import {
  AlertOctagon,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  History,
  Loader2,
  type LucideIcon,
  Repeat,
  XCircle,
} from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { cx } from "../../utils/cx";
import { shortenAddress } from "../../utils/format";
import { Badge, type BadgeTone, FlagBadge } from "../Badge/Badge";
import { ChainRejection, type ChainRejectionProps } from "../ChainRejection/ChainRejection";

/* ---------- 복사 단추 ---------- */

export interface CopyButtonProps {
  value: string;
  /** 낭독기 이름(예: "서명 복사") */
  label: string;
  /** sm 32px(기본 — 칸 안 · 백오피스) · md 44px(투자자 앱 지갑 화면처럼 손가락으로 누르는 곳) */
  size?: "sm" | "md";
  className?: string;
}

export function CopyButton({ value, label, size = "sm", className }: CopyButtonProps) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const onCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };
  return (
    <>
      <button
        type="button"
        onClick={onCopy}
        aria-label={label}
        title={label}
        className={cx(
          "inline-flex shrink-0 items-center justify-center rounded-md text-fg-body transition-colors duration-(--bx-dur-fast) hover:bg-surface-3 hover:text-fg",
          size === "md" ? "size-(--bx-touch)" : "size-8",
          className,
        )}
      >
        {copied ? (
          <Check aria-hidden className={cx(size === "md" ? "size-5" : "size-4", "text-success")} />
        ) : (
          <Copy aria-hidden className={size === "md" ? "size-5" : "size-4"} />
        )}
      </button>
      <span aria-live="polite" className="sr-only">
        {copied ? "복사했습니다" : ""}
      </span>
    </>
  );
}

/* ---------- 탐색기 링크 ---------- */

export function ExplorerLink({
  href,
  children = "탐색기",
}: {
  href: string;
  children?: ReactNode;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer noopener"
      className="inline-flex min-h-8 items-center gap-1 rounded-sm text-xs font-semibold text-sol-purple-text underline-offset-2 hover:underline"
    >
      {children}
      <ExternalLink aria-hidden className="size-3.5" />
      <span className="sr-only">(새 창)</span>
    </a>
  );
}

/* ---------- 네트워크 표시 ---------- */

export function NetworkTag({ network = "devnet" }: { network?: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-2xs font-semibold text-fg-body">
      <span aria-hidden className="inline-flex">
        <span className="size-2 rounded-full bg-sol-purple" />
        <span className="-ml-0.5 size-2 rounded-full bg-sol-green" />
      </span>
      Solana {network}
    </span>
  );
}

/* ---------- 주소 ---------- */

export interface ChainAddressProps {
  /** 예: 내 지갑 · 발행인 · 투자자 A */
  label?: ReactNode;
  address: string;
  explorerUrl?: string;
  network?: string;
  /** 복사 단추 크기(기본 sm 32px, 투자자 앱 손가락 터치 자리는 md 44px) */
  copySize?: "sm" | "md";
  className?: string;
}

/** 지갑 · mint · 프로그램 주소. 앞 4 · 뒤 4 글자로 줄이고 전체는 복사로 */
export function ChainAddress({
  label,
  address,
  explorerUrl,
  network,
  copySize = "sm",
  className,
}: ChainAddressProps) {
  return (
    <div className={cx("flex flex-wrap items-center gap-x-3 gap-y-1", className)}>
      {label && <span className="text-xs text-fg-muted">{label}</span>}
      <span className="inline-flex items-center gap-0.5">
        <code title={address} className="font-mono text-sm text-fg">
          <span aria-hidden>{shortenAddress(address)}</span>
          <span className="sr-only">{address}</span>
        </code>
        <CopyButton value={address} label="주소 복사" size={copySize} />
      </span>
      {explorerUrl && <ExplorerLink href={explorerUrl} />}
      {network && <NetworkTag network={network} />}
    </div>
  );
}

/* ---------- 트랜잭션 결과 ---------- */

export type TxStatus = "success" | "failed" | "pending" | "substituted";

export const txStatus: Record<TxStatus, { label: string; tone: BadgeTone; Icon: LucideIcon }> = {
  success: { label: "성공", tone: "success", Icon: CheckCircle2 },
  failed: { label: "실패", tone: "danger", Icon: XCircle },
  pending: { label: "처리 중", tone: "neutral", Icon: Loader2 },
  substituted: { label: "대체 기록", tone: "warning", Icon: History },
};

/** 게이트웨이 source — live: 방금 실행 · replay: 미리 실행해 남긴 기록(사전 실행) */
export type TxSource = "live" | "replay";

/** replay 안내 줄 기본 글(게이트웨이 notice 와 같은 뜻) */
export const REPLAY_NOTICE = "미리 실행해 devnet 에 남긴 기록입니다 — 방금 실행한 결과가 아닙니다.";

export interface TxSignatureProps {
  /** 무엇을 했는지(예: 인가 지갑 전송, 비인가 지갑 전송, 분배, 소각) */
  label: ReactNode;
  status: TxStatus;
  signature?: string;
  explorerUrl?: string;
  network?: string;
  /** 실패 사유 · 대체 사유. 실패는 꼭 적는다 */
  reason?: ReactNode;
  /** 예: 2026.12.15 14:03 — replay 면 체인에 남은 기록 시각(recordedAt) */
  time?: string;
  /**
   * 체인 거부(게이트웨이 error) — 실패 칸 안에 두 겹 표시(ChainRejection)를 그린다.
   * reason 을 같이 주면 그 글이 설명을 바꾼다
   */
  rejection?: Omit<ChainRejectionProps, "className" | "detail">;
  /** 게이트웨이 source. replay 면 상태는 그대로 두고 "사전 실행" 배지 + 안내 줄 + "기록" 시각 */
  source?: TxSource;
  /** replay 안내 줄을 바꿀 때(기본 REPLAY_NOTICE). 지울 수는 없다 */
  replayNotice?: ReactNode;
  /** 게이트웨이 commitment(예: confirmed · finalized) — 네트워크 줄에 */
  commitment?: string;
  /** 게이트웨이 slot — 네트워크 줄에 "slot 529195984" */
  slot?: number;
  /** 게이트웨이 repeated — 같은 요청이라 체인에 다시 쓰지 않았음(멱등) 안내 줄 */
  repeated?: boolean;
  /** 칸 안 덧붙임(받는 지갑 잔고 전 → 후 · mint 주소 등 증거). 사유 아래 · 네트워크 줄 위 */
  children?: ReactNode;
  className?: string;
}

/** repeated 안내 줄 글 */
export const REPEATED_NOTICE = "같은 요청이라 체인에 다시 쓰지 않았습니다 — 처음 결과입니다.";

/**
 * 체인 서명 칸. 성공 · 실패 · 처리 중 · 대체 기록(사전 실행)을 색 + 아이콘 + 글자로.
 * 실패도 서명과 탐색기 링크를 보인다 — Transfer Hook 거부가 데모의 중심이다.
 * 체인 거부는 rejection 으로 두 겹(Token-2022 · Transfer Hook)을 나눠 보이고,
 * source="replay" 는 결과를 바꾸지 않고 "사전 실행" 배지 · 안내 줄을 더한다(design.md 10).
 */
export function TxSignature({
  label,
  status,
  signature,
  explorerUrl,
  network = "devnet",
  reason,
  time,
  rejection,
  source = "live",
  replayNotice,
  commitment,
  slot,
  repeated = false,
  children,
  className,
}: TxSignatureProps) {
  const s = txStatus[status];
  const replay = source === "replay";
  const preExecuted = replay || status === "substituted";
  const defaultReason =
    status === "substituted" && !replay
      ? "라이브 실행 대신 미리 실행해 둔 트랜잭션을 보여 줍니다."
      : undefined;
  const why = reason ?? defaultReason;
  const showRejection = rejection !== undefined && status === "failed";
  return (
    <div
      className={cx(
        "flex flex-col gap-2 rounded-md border bg-surface-2 p-3.5",
        status === "failed" ? "border-danger" : preExecuted ? "border-warning" : "border-line",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <span className="text-sm font-semibold text-fg">{label}</span>
        <span className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
          {preExecuted && <FlagBadge kind="pre-executed" />}
          <Badge
            tone={s.tone}
            size="md"
            icon={<s.Icon className={status === "pending" ? "animate-spin" : undefined} />}
          >
            {s.label}
          </Badge>
        </span>
      </div>
      {signature ? (
        <div className="flex flex-wrap items-center gap-x-2">
          <span className="text-xs text-fg-muted">서명</span>
          <code title={signature} className="font-mono text-sm text-fg">
            <span aria-hidden>{shortenAddress(signature, 6, 6)}</span>
            <span className="sr-only">{signature}</span>
          </code>
          <CopyButton value={signature} label="서명 복사" />
          {explorerUrl && <ExplorerLink href={explorerUrl}>탐색기에서 보기</ExplorerLink>}
        </div>
      ) : (
        status === "pending" && (
          <p className="m-0 text-xs text-fg-muted">체인 응답을 기다리는 중입니다.</p>
        )
      )}
      {replay && (
        <p className="m-0 flex items-start gap-1.5 text-xs text-warning">
          <History aria-hidden className="mt-0.5 size-3.5 shrink-0" />
          <span>{replayNotice ?? REPLAY_NOTICE}</span>
        </p>
      )}
      {showRejection && rejection && (
        <ChainRejection
          {...rejection}
          {...(reason !== undefined ? { detail: reason } : {})}
          className="border-t border-line pt-2"
        />
      )}
      {why && !showRejection && (
        <p
          className={cx(
            "m-0 flex items-start gap-1.5 text-xs",
            status === "failed"
              ? "font-medium text-danger"
              : status === "substituted"
                ? "text-warning"
                : "text-fg-body",
          )}
        >
          {status === "failed" && <AlertOctagon aria-hidden className="mt-0.5 size-3.5 shrink-0" />}
          <span>{why}</span>
        </p>
      )}
      {repeated && (
        <p className="m-0 flex items-start gap-1.5 text-xs text-fg-body">
          <Repeat aria-hidden className="mt-0.5 size-3.5 shrink-0 text-fg-muted" />
          <span>{REPEATED_NOTICE}</span>
        </p>
      )}
      {children}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <NetworkTag network={network} />
        {(commitment || slot !== undefined) && (
          <span className="text-2xs text-fg-muted">
            {commitment}
            {commitment && slot !== undefined && " · "}
            {slot !== undefined && <span className="tabular-nums">slot {slot}</span>}
          </span>
        )}
        {time && (
          <span className="text-2xs tabular-nums text-fg-muted">
            {replay ? `기록 ${time}` : time}
          </span>
        )}
      </div>
    </div>
  );
}
