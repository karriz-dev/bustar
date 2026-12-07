import { Clock, type LucideIcon, ShieldCheck, ShieldOff, UserRound, XCircle } from "lucide-react";
import type { ReactNode } from "react";
import { cx } from "../../utils/cx";
import { formatWon } from "../../utils/format";
import { Badge, type BadgeTone, FlagBadge } from "../Badge/Badge";
import { type StepItem, StepList } from "../StepList/StepList";

/** KYC 상태(데모 KYC — 실제 신원 확인이 아니다) */
export type KycState = "none" | "pending" | "verified" | "rejected" | "revoked";

export const kycStatus: Record<KycState, { label: string; tone: BadgeTone; Icon: LucideIcon }> = {
  none: { label: "KYC 전", tone: "neutral", Icon: UserRound },
  pending: { label: "확인 대기", tone: "warning", Icon: Clock },
  verified: { label: "KYC 완료", tone: "success", Icon: ShieldCheck },
  rejected: { label: "반려", tone: "danger", Icon: XCircle },
  revoked: { label: "철회", tone: "danger", Icon: ShieldOff },
};

/**
 * 백엔드 kycStatus 코드 → 화면 상태. api.md §1.4 · §5.3(`verified` · `pending` · `revoked` · `none` · `n/a`)에 더해
 * `requested` · `applied`(→ pending) · `rejected` 를 받는다. 모르는 값은 none.
 * 백엔드는 신청 반려도 `revoked` 로 준다 — 반려인지 알면 `previous: "pending"`(승인 전에 막힘)을 넘겨 rejected 로 읽는다.
 */
export function toKycStatus(
  code?: string | null,
  opts: { previous?: string | null | undefined } = {},
): KycState {
  if (code === "revoked" && (opts.previous === "pending" || opts.previous === "none"))
    return "rejected";
  switch (code) {
    case "verified":
    case "approved":
      return "verified";
    case "pending":
    case "requested":
    case "applied":
      return "pending";
    case "rejected":
      return "rejected";
    case "revoked":
      return "revoked";
    default:
      return "none";
  }
}

export interface KycBadgeProps {
  status: KycState;
  /** 백엔드 label 을 그대로 쓸 때 */
  label?: string | undefined;
  size?: "sm" | "md";
  className?: string;
}

/** KYC 상태 배지 — 색 + 아이콘 + 글자 */
export function KycBadge({ status, label, size = "sm", className }: KycBadgeProps) {
  const s = kycStatus[status];
  return (
    <Badge tone={s.tone} size={size} icon={<s.Icon />} className={className}>
      {label ?? s.label}
    </Badge>
  );
}

const kycText: Record<KycState, string> = {
  none: "청약하려면 투자자 확인(KYC)을 신청해 주세요. 데모 KYC 라 실제 신원을 확인하지 않고, 플랫폼 운영자(BUSTAR)가 승인하면 끝납니다.",
  pending:
    "플랫폼 운영자(BUSTAR)가 확인하고 있습니다. 승인되면 내 지갑이 종목의 허가 목록(KYC 화이트리스트)에 오르고 토큰 계정 잠김이 풀립니다.",
  verified: "청약할 수 있습니다. 내 지갑이 허가 목록에 올라 배정된 종목 토큰을 받을 수 있습니다.",
  rejected:
    "KYC 신청이 반려되었습니다. 다시 신청할 수 있습니다. 승인된 적이 없어 지갑 · 보유에는 바뀐 것이 없습니다.",
  revoked:
    "승인되었던 KYC 가 철회되어 내 지갑이 허가 목록에서 빠졌습니다. 다시 승인될 때까지 종목 토큰을 보내거나 받을 수 없습니다. 다시 신청할 수 있습니다.",
};

function kycSteps(
  status: KycState,
  requestedAt?: string,
  decidedAt?: string,
  reason?: ReactNode,
): StepItem[] {
  const applied = status !== "none";
  const decided = status === "verified" || status === "rejected" || status === "revoked";
  return [
    {
      id: "apply",
      label: "KYC 신청",
      state: applied ? "done" : "current",
      ...(applied && requestedAt ? { meta: requestedAt } : {}),
    },
    {
      id: "review",
      label: "플랫폼 운영자 확인",
      description:
        status === "rejected"
          ? (reason ?? "반려되었습니다 — 다시 신청할 수 있습니다.")
          : "데모 KYC — 실제 신원 확인 아님",
      state:
        status === "pending"
          ? "current"
          : status === "rejected"
            ? "failed"
            : decided
              ? "done"
              : "todo",
      ...(decided && decidedAt ? { meta: decidedAt } : {}),
    },
    {
      id: "chain",
      label: "허가 목록 등록 · 계정 잠김 풀림",
      description:
        status === "revoked"
          ? "허가 목록에서 빠지고 계정이 다시 잠겼습니다."
          : status === "rejected"
            ? "승인되면 종목마다 Solana devnet 에 기록됩니다."
            : "종목마다 Solana devnet 에 기록됩니다.",
      state: status === "verified" ? "done" : status === "revoked" ? "failed" : "todo",
    },
  ];
}

export interface KycStatusProps {
  status: KycState;
  /** 투자한도(원, 데모 값) — verified 일 때 */
  limitWon?: number | null | undefined;
  /** 신청 · 결정 시각(예: 2026.12.06 01:20) */
  requestedAt?: string | undefined;
  decidedAt?: string | undefined;
  /** 반려 · 철회 사유(백엔드 글 그대로) */
  reason?: ReactNode;
  /** 행동(KYC 신청하기 · 다시 신청하기) — 쓰는 쪽이 준다 */
  action?: ReactNode;
  /** 덧붙임(허가 목록 등록 TxSignature 등 체인 증거) */
  children?: ReactNode;
  /** 제목 요소 수준 */
  level?: 2 | 3;
  className?: string;
}

/**
 * 투자자 확인(KYC) 칸 — 상태 배지 · 설명 · 단계(신청 → 플랫폼 운영자 확인 → 허가 목록 등록) · 행동.
 * "데모 KYC · 실제 신원 확인 아님"을 늘 보인다(design.md 9).
 */
export function KycStatus({
  status,
  limitWon,
  requestedAt,
  decidedAt,
  reason,
  action,
  children,
  level = 2,
  className,
}: KycStatusProps) {
  const Heading = `h${level}` as "h2" | "h3";
  return (
    <section className={cx("flex flex-col gap-4 rounded-lg bg-surface p-4", className)}>
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
        <div className="flex min-w-0 flex-col gap-1">
          <Heading className="m-0 text-h3 font-bold text-fg">투자자 확인(KYC)</Heading>
          <FlagBadge kind="mock" label="데모 KYC · 실제 신원 확인 아님" className="self-start" />
        </div>
        <KycBadge status={status} size="md" />
      </div>
      <p className="m-0 text-sm text-fg-body">{kycText[status]}</p>
      {status === "verified" && limitWon !== undefined && limitWon !== null && limitWon > 0 && (
        <p className="m-0 flex items-baseline justify-between gap-3 rounded-md bg-surface-2 px-3.5 py-2.5 text-sm">
          <span className="text-fg-muted">투자한도(데모)</span>
          <span className="font-bold tabular-nums text-fg">{formatWon(limitWon)}</span>
        </p>
      )}
      <StepList label="KYC 진행 단계" steps={kycSteps(status, requestedAt, decidedAt, reason)} />
      {status === "revoked" && reason && <p className="m-0 text-sm text-fg-body">{reason}</p>}
      {children}
      {action && <div className="flex flex-col gap-2">{action}</div>}
    </section>
  );
}
