import { describe, expect, it } from "vitest";
import type { StatusCode } from "../../api/types";
import { menuItems, menuStatus } from "./menu";

const item = (id: string) => {
  const m = menuItems.find((x) => x.id === id);
  if (!m) throw new Error(id);
  return m;
};
const ev = (code: StatusCode) => ({ status: { code, label: code } });

describe("메뉴 잠김 · 끝남(docs/api.md §1.7 전이 표)", () => {
  it("종목이 없으면 발행 단계는 잠기고, 행사 등록은 열린다", () => {
    expect(menuStatus(item("score"), undefined).status).toBe("locked");
    expect(menuStatus(item("register"), undefined)).toEqual({});
  });

  it("등록: ① 열림 · ② 잠김(① 채점 뒤) · OPERATE 잠김(⑤ 승인 뒤)", () => {
    expect(menuStatus(item("score"), ev("registered"))).toEqual({});
    expect(menuStatus(item("structure"), ev("registered"))).toEqual({
      status: "locked",
      lockedReason: "① 채점 뒤에 열립니다",
    });
    expect(menuStatus(item("subscription"), ev("registered")).lockedReason).toBe(
      "⑤ 승인 뒤에 열립니다",
    );
  });

  it("채점: ① 끝남 · ② 열림 · ③ 잠김", () => {
    expect(menuStatus(item("score"), ev("scored")).status).toBe("done");
    expect(menuStatus(item("structure"), ev("scored"))).toEqual({});
    expect(menuStatus(item("filing"), ev("scored")).status).toBe("locked");
  });

  it("구조 설계: ①② 끝남 · ③ 열림", () => {
    expect(menuStatus(item("structure"), ev("structured")).status).toBe("done");
    expect(menuStatus(item("filing"), ev("structured"))).toEqual({});
  });

  it("승인 뒤: ⑤ 끝남 · STAR Launch · 공시 열림, 매출 연동은 발행 뒤 · 정산은 운영 뒤", () => {
    expect(menuStatus(item("approval"), ev("approved")).status).toBe("done");
    expect(menuStatus(item("launch"), ev("approved"))).toEqual({});
    expect(menuStatus(item("disclosure"), ev("approved"))).toEqual({});
    expect(menuStatus(item("sales"), ev("approved")).status).toBe("locked");
    expect(menuStatus(item("sales"), ev("issued"))).toEqual({});
    expect(menuStatus(item("settlement"), ev("issued")).status).toBe("locked");
    expect(menuStatus(item("settlement"), ev("operating"))).toEqual({});
    expect(menuStatus(item("settlement"), ev("closed")).status).toBe("done");
  });

  it("청약 · 배정(2026-12-06 순서 — 승인 → 청약 · 배정 → 발행): 승인 뒤 열림 · 발행에 닿으면 끝남", () => {
    expect(menuStatus(item("subscription"), ev("approved"))).toEqual({});
    expect(menuStatus(item("subscription"), ev("subscription"))).toEqual({});
    expect(menuStatus(item("subscription"), ev("issued")).status).toBe("done");
    expect(menuStatus(item("launch"), ev("subscription"))).toEqual({});
    expect(menuStatus(item("sales"), ev("subscription")).status).toBe("locked");
    expect(menuStatus(item("kyc"), ev("registered"))).toEqual({});
  });

  it("TRUST · 신탁(D-49): 신탁 계좌는 승인 뒤 · 사업비 인출은 발행 뒤 · 정산 확정은 운영 뒤", () => {
    expect(menuStatus(item("trust-ledger"), ev("ad_review")).status).toBe("locked");
    expect(menuStatus(item("trust-ledger"), ev("approved"))).toEqual({});
    expect(menuStatus(item("trust-drawdown"), ev("subscription")).status).toBe("locked");
    expect(menuStatus(item("trust-drawdown"), ev("issued"))).toEqual({});
    expect(menuStatus(item("trust-settlement"), ev("issued")).status).toBe("locked");
    expect(menuStatus(item("trust-settlement"), ev("operating"))).toEqual({});
    expect(menuStatus(item("trust-settlement"), ev("settled")).status).toBe("done");
  });
});
