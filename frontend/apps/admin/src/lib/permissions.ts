import type { Event, EventAction, Role, StatusCode } from "../api/types";
import { STATUS_ORDER } from "../api/types";

/*
 * docs/api.md §1.7 행동표의 "역할" 칸을 옮겼다. 실행 자리를 그릴지 정하는 편의일 뿐이고 막는 것은 서버다.
 * 상태로 되는지는 응답의 allowedActions 가 말한다(역할은 따로 거른다 — 그래서 둘을 함께 본다).
 * 계약에 역할이 아직 없는 행동(M3 · M4)은 적지 않는다 → 그리지 않는다.
 */
const actionRoles: Partial<Record<EventAction, readonly Role[]>> = {
  update_input: ["issuer", "operator"],
  score: ["issuer", "operator", "broker"],
  structure: ["issuer", "operator"],
  draft_filing: ["issuer", "operator"],
  submit_ads: ["issuer", "operator"],
  approve: ["broker", "operator"],
  open_subscribe: ["operator", "broker"],
  issue: ["operator"],
  // D-49(api.md §0.15.5) — 정산 확정은 신탁(Checker, 발행인(SPC) 요청 뒤). 플랫폼 운영자는 403
  settle: ["trustee"],
  allocation_request: ["broker", "operator"],
  allocation_approve: ["trustee", "operator"],
  drawdown_request: ["issuer"],
  drawdown_approve: ["trustee"],
  settlement_request: ["issuer"],
};

export function roleCan(role: Role | undefined, action: EventAction): boolean {
  if (!role) return false;
  return actionRoles[action]?.includes(role) ?? false;
}

/** 이 종목에서 지금 이 역할이 이 행동을 할 수 있는가(상태 + 역할) */
export function canDo(
  event: Pick<Event, "allowedActions"> | undefined,
  role: Role | undefined,
  action: EventAction,
): boolean {
  return Boolean(event?.allowedActions.includes(action)) && roleCan(role, action);
}

/** §1.7 상태 순서(1부터). 모르는 상태는 0 */
export function statusRank(code: StatusCode | string | undefined): number {
  return STATUS_ORDER.indexOf(code as StatusCode) + 1;
}

/** 이 역할이 데모 리셋을 할 수 있는가(§7: 플랫폼 운영자만) */
export function canResetDemo(role: Role | undefined): boolean {
  return role === "operator";
}

/** STAR Agent 를 부를 수 있는 쓰기(근거 문장 만들기 · 신고서 초안) — docs/api.md §6.1: 발행인(SPC) · 플랫폼 운영자만 */
export function canCallAgent(role: Role | undefined): boolean {
  return role === "issuer" || role === "operator";
}
