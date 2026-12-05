import { describe, expect, it } from "vitest";
import type { ChainOp } from "../../api/types";
import { hideAfterSuccess, latestOp, launchSteps } from "./steps";

function op(p: Partial<ChainOp> & Pick<ChainOp, "operation" | "wallet" | "createdAt">): ChainOp {
  return {
    id: `${p.operation}-${p.wallet}-${p.createdAt}`,
    ok: true,
    source: "live",
    httpStatus: 200,
    mint: "M",
    signature: "S",
    explorerUrl: null,
    commitment: "confirmed",
    error: null,
    repeated: false,
    requestKey: "k",
    attempts: 1,
    ...p,
  };
}

const step = (id: string) => {
  const s = launchSteps.find((x) => x.id === id);
  if (!s) throw new Error(id);
  return s;
};

describe("latestOp", () => {
  // 목록은 최근 것부터(GET /chain)
  const items = [
    op({ operation: "transfer", wallet: "investor-b", createdAt: "2026-12-05T14:59:15Z" }),
    op({ operation: "kyc.approve", wallet: "investor-b", createdAt: "2026-12-05T14:59:13Z" }),
    op({
      operation: "transfer",
      wallet: "investor-b",
      createdAt: "2026-12-05T14:59:05Z",
      ok: false,
      error: { layer: "token-2022", code: "ACCOUNT_FROZEN", message: "" },
    }),
    op({ operation: "transfer", wallet: "investor-a", createdAt: "2026-12-05T14:59:00Z" }),
  ];

  it("KYC 전 단계는 그 지갑의 KYC 승인 전 기록만 본다(시각으로만 가른다)", () => {
    expect(latestOp(items, step("transfer-b"))?.createdAt).toBe("2026-12-05T14:59:05Z");
  });

  it("KYC 기록이 없으면 가장 최근 기록", () => {
    const noKyc = items.filter((o) => o.operation !== "kyc.approve");
    expect(latestOp(noKyc, step("transfer-b"))?.createdAt).toBe("2026-12-05T14:59:15Z");
  });

  it("다른 단계는 가장 최근 기록", () => {
    expect(latestOp(items, step("transfer-a"))?.wallet).toBe("investor-a");
  });
});

describe("hideAfterSuccess — 성공한 쓰기는 다시 단추를 숨기고, 거부 시연 단계는 남긴다", () => {
  it("발행 · KYC · 인가 전송 · 계정 열기는 성공 뒤 숨김", () => {
    for (const id of ["kyc-a", "transfer-a", "prep-x"]) {
      expect(hideAfterSuccess(step(id), true)).toBe(true);
      expect(hideAfterSuccess(step(id), false)).toBe(false);
      expect(hideAfterSuccess(step(id), undefined)).toBe(false);
    }
  });
  it("Hook 거부 · 동결 거부는 결과와 무관하게 다시 단추를 남긴다", () => {
    for (const id of ["transfer-x", "transfer-b"]) {
      expect(hideAfterSuccess(step(id), false)).toBe(false);
      expect(hideAfterSuccess(step(id), true)).toBe(false);
    }
  });
});
