import { describe, expect, it } from "vitest";
import type { EventAction } from "../api/types";
import { canDo, roleCan } from "./permissions";
import { roleLabelOf } from "./roles";

describe("역할 이름(D-49)", () => {
  it("서버 roleLabel 을 그대로, 없을 때만 정식 이름", () => {
    expect(roleLabelOf("issuer", "발행인(SPC)")).toBe("발행인(SPC)");
    expect(roleLabelOf("trustee", "서버가 준 이름")).toBe("서버가 준 이름");
    expect(roleLabelOf("operator", "")).toBe("플랫폼 운영자(BUSTAR)");
    expect(roleLabelOf("trustee")).toBe("신탁사 A (가상)");
  });
});

describe("신탁 · SPC 실행 자리(api.md §0.15.5)", () => {
  it("인출 · 정산 요청은 발행인(SPC), 승인 · 확정은 신탁", () => {
    expect(roleCan("issuer", "drawdown_request")).toBe(true);
    expect(roleCan("trustee", "drawdown_request")).toBe(false);
    expect(roleCan("trustee", "drawdown_approve")).toBe(true);
    expect(roleCan("issuer", "drawdown_approve")).toBe(false);
    expect(roleCan("issuer", "settlement_request")).toBe(true);
    expect(roleCan("trustee", "settle")).toBe(true);
    // 플랫폼 운영자는 정산 확정 못 함(서버 403) — 그리지 않는다
    expect(roleCan("operator", "settle")).toBe(false);
  });

  it("상태(allowedActions)와 역할을 함께 본다", () => {
    const ev: { allowedActions: EventAction[] } = {
      allowedActions: ["settle", "drawdown_request", "settlement_request"],
    };
    expect(canDo(ev, "issuer", "settlement_request")).toBe(true);
    expect(canDo(ev, "issuer", "drawdown_approve")).toBe(false);
    expect(canDo(ev, "trustee", "settle")).toBe(true);
  });
});
