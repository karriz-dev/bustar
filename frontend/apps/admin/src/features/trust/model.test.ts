import { describe, expect, it } from "vitest";
import type { TrustEntry, TrustResponse } from "../../api/types";
import m2Ready from "../../test/fixtures/brf27-trust-m2-ready.json";
import { capexOf, drawdownStepOf, flowCurrent, ledgerEntryOf, milestoneTitle } from "./model";

/* 신탁 응답(시험 스택 실제 응답, §0.15) → @bustar/ui 신탁 컴포넌트 꼴 — 값은 그대로 옮긴다 */
const trust = m2Ready as unknown as TrustResponse;

describe("신탁 모델(D-49)", () => {
  it("자금 흐름 지금 칸 — 서버 신탁 단계를 띠 칸으로", () => {
    expect(flowCurrent("empty", false)).toBeUndefined();
    expect(flowCurrent("subscribing", false)).toBe("subscribe");
    expect(flowCurrent("funded", false)).toBe("drawdown");
    expect(flowCurrent("drawing", false)).toBe("drawdown");
    expect(flowCurrent("collecting", false)).toBe("revenue");
    expect(flowCurrent("collecting", true)).toBe("settle");
    expect(flowCurrent("settled", true)).toBe("settle");
    expect(flowCurrent("closed", true)).toBe("payout");
  });

  it("원장 줄 — 들어옴 · 나감은 방향대로, 잔액은 서버 값, 신탁 줄에는 서명 없음", () => {
    const rows = trust.entries.map(ledgerEntryOf);
    expect(rows.map((r) => r.balance)).toEqual(trust.entries.map((e) => e.balance));
    const junior = rows[trust.entries.findIndex((e) => e.kind.code === "junior_capital")];
    expect(junior?.inflow).toBe(832_000_000);
    expect(junior?.outflow).toBeUndefined();
    expect(rows.every((r) => r.channel === "trust" && r.signature === undefined)).toBe(true);
  });

  it("체인 줄(관객 분배)만 서명 · 탐색기 · 분배 보기", () => {
    const chain: TrustEntry = {
      seq: 99,
      at: "2026-12-07T06:48:00Z",
      kind: { code: "senior_distribution", label: "관객 선순위 분배" },
      direction: "out",
      amount: 1_895_680_000,
      balance: 90_739,
      counterparty: "관객 선순위 보유자",
      memo: "",
      milestone: null,
      link: {
        type: "chain",
        operation: "distribution",
        signature: "SIG",
        explorerUrl: "https://explorer.solana.com/tx/SIG?cluster=devnet",
      },
    };
    const row = ledgerEntryOf(chain);
    expect(row.channel).toBe("chain");
    expect(row.signature).toBe("SIG");
    expect(row.explorerUrl).toContain("cluster=devnet");
    expect(row.outflow).toBe(1_895_680_000);
    expect(row.href).toBe("/operate/settlement");
  });

  it("인출 칸 — 상태 · 근거 체크(요청에 실린 키) · 코드를 뗀 제목 · 누적은 서버 값", () => {
    const [m1, m2] = trust.drawdowns.map(drawdownStepOf);
    expect(m1?.status).toBe("approved");
    expect(m1?.evidence?.every((e) => e.checked)).toBe(true);
    expect(m1?.cosign).toMatchObject({ who: "금융사 A 확인(모의)", done: true });
    expect(m2?.status).toBe("open");
    expect(m2?.code).toBe("M2");
    expect(m2?.title).toBe("헤드라이너 출연 계약 · 공연 취소보험");
    expect(m2?.cumulative).toBe(897_000_000);
    expect(m2?.evidence?.some((e) => e.checked)).toBe(false);
    expect(milestoneTitle({ no: 3, label: "다른 이름" })).toBe("다른 이름");
    expect(capexOf(trust)).toBe(2_432_000_000);
    // 잠긴 까닭은 서버 글(§0.15.3)
    expect(trust.drawdowns[2]?.status.label).toBe("대기(M2 승인 대기)");
  });
});
