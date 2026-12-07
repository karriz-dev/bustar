import { type SubscriptionCardProps, toSubscriptionStatus } from "@bustar/ui";
import type { Subscription } from "../../api/types";
import { formatDateTime } from "../../lib/datetime";

/**
 * 청약금 보관처(D-49 — 신탁사 A (가상), 모의). 서버 custody.label 을 그대로 쓴다(api.md §0.15.1 — 새 이름만 준다).
 * "모의"는 이름에 붙이지 않는다 — 화면이 모의 연동 배지를 함께 단다.
 */
export const TRUSTEE_NAME = "신탁사 A (가상)";
/** 청약 시트 · 내 청약의 한 줄 */
export const CUSTODY_LINE = `청약금은 ${TRUSTEE_NAME}에 보관됩니다 · 모의 연동(실제 돈이 오가지 않습니다)`;

/** 정본 한 줄(design.md 12.10 · 12.2) */
export const RIGHTS_LINE = "권리의 정본은 전자등록 계좌부이고, 솔라나는 실행 · 투명성 기록입니다.";

/** 청약(§5.3.4) → SubscriptionCard 값. 옮겨 담기만 한다(배정 · 환급 · 비율은 서버 값) */
export function toSubscriptionCardProps(s: Subscription): SubscriptionCardProps {
  return {
    eventName: s.event.name,
    eventCode: s.event.code,
    href: `/events/${s.event.code}`,
    status: toSubscriptionStatus(s.status.code),
    units: s.units,
    amount: s.amount,
    custody: { label: s.custody.label || TRUSTEE_NAME, deposited: s.custody.deposited },
    allocation: s.allocation
      ? {
          units: s.allocation.units,
          amount: s.allocation.amount,
          refund: s.allocation.refund,
          ratioPct: s.allocation.ratio.pct,
          method: s.allocation.method,
          confirmedAt: formatDateTime(s.allocation.confirmedAt),
        }
      : null,
    token: s.token
      ? {
          ...(s.token.signature ? { signature: s.token.signature } : {}),
          ...(s.token.explorerUrl ? { explorerUrl: s.token.explorerUrl } : {}),
          source: s.token.source,
          time: formatDateTime(s.token.at),
        }
      : null,
    appliedAt: formatDateTime(s.createdAt),
    // 환급 시각은 계약에 없다 — 서버 상태 글(예: "환급 완료(모의)")을 그 자리에 둔다
    ...(s.custody.refundStatus.code === "refunded" && s.custody.refundStatus.label
      ? { refundedAt: s.custody.refundStatus.label }
      : {}),
  };
}
