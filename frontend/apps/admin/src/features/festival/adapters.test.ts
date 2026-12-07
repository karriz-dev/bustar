import { describe, expect, it } from "vitest";
import type { AnnexTable, SimRow } from "../../api/types";
import { annexStatement, sensitivityRows, waterfallSegments } from "./adapters";

describe("v7 어댑터 — 서버 값을 @bustar/ui props 로 옮기기만", () => {
  it("워터폴 step → 조각: 서버 순서 유지, 목표수익 · 초과 반분은 같은 수익 조각으로 묶는다", () => {
    const segs = waterfallSegments([
      { key: "seniorPrincipal", amount: 1_600_000_000, to: "senior" },
      { key: "juniorPrincipal", amount: 832_000_000, to: "junior" },
      { key: "operatorBonus", amount: 100_000_000, to: "operator" },
      { key: "seniorTarget", amount: 240_000_000, to: "senior" },
      { key: "juniorTarget", amount: 208_000_000, to: "junior" },
      { key: "cityFund", amount: 110_000_000, to: "city" },
      { key: "seniorExcess", amount: 55_000_000, to: "senior" },
      { key: "juniorExcess", amount: 55_000_000, to: "junior" },
    ]);
    expect(segs.map((s) => s.key)).toEqual([
      "fan-principal",
      "fin-principal",
      "ops-fee",
      "fan-return",
      "fin-return",
      "city-fund",
    ]);
    expect(segs.find((s) => s.key === "fan-return")?.amount).toBe(295_000_000);
  });

  it("민감도: 서버 markers → 표 표시, 관객 손실 구간 zone 을 그대로 넘긴다", () => {
    const row = {
      sellThrough: { bp: 4280, pct: 42.8 },
      markers: ["lossStart"],
      zone: "absorbed",
      festival: {
        upgradeSold: 21400,
        grossSales: 1_712_000_000,
        businessProfit: -800_000_000,
        senior: { return: { bp: 0, pct: 0 } },
        junior: { return: { bp: -10000, pct: -100 } },
        city: { total: 51_360_000 },
      },
    } as unknown as SimRow;
    const [r] = sensitivityRows([row]);
    expect(r).toMatchObject({
      rate: 42.8,
      tags: ["loss-start"],
      fan: 0,
      fin: -100,
      zone: "absorbed",
    });
  });

  it("부록 표: 원 단위 won 은 숫자(백만 원으로 줄임), 줄 type(count · rate)은 글자, emphasis 는 합계 줄", () => {
    const t: AnnexTable = {
      key: "incomeProjection",
      no: "부록 4",
      title: "추정 손익계산서",
      kind: "table",
      unit: "원",
      columns: [
        { key: "item", label: "과목", type: "text" },
        { key: "s85", label: "85%(기본)", type: "won" },
      ],
      rows: [
        { key: "upgradeSold", cells: { item: "판매 매수(장)", s85: 42500 }, type: "count" },
        {
          key: "seniorReturn",
          cells: { item: "관객 수익률", s85: { bp: 1850, pct: 18.5 } },
          type: "rate",
        },
        { key: "businessProfit", cells: { item: "사업 손익", s85: 512_000_000 }, emphasis: true },
      ],
      notes: [],
    };
    const s = annexStatement(t);
    if (s.kind !== "table") throw new Error("table 꼴이어야 합니다");
    expect(s.divisor).toBe(1_000_000);
    expect(s.unit).toBe("백만 원");
    expect(s.labelHeader).toBe("과목");
    expect(s.rows.map((r) => r.values?.[0])).toEqual(["42,500", "18.5%", 512_000_000]);
    expect(s.rows[2]?.kind).toBe("total");
  });

  it("부록 keyValue 는 items(항목 · 값) 그대로 — 단위 줄 없음", () => {
    const s = annexStatement({
      key: "issuerOverview",
      no: "부록 1",
      title: "발행인(SPC) 개요",
      kind: "keyValue",
      items: [{ label: "상호", value: "삼락글로벌스테이지 유한회사 (가상)" }],
    });
    expect(s).toEqual({
      kind: "items",
      key: "issuerOverview",
      title: "부록 1 발행인(SPC) 개요",
      items: [{ label: "상호", value: "삼락글로벌스테이지 유한회사 (가상)" }],
      notes: [],
    });
  });

  it("원 단위 칸도 서버 단위도 없는 표는 단위 줄을 숨긴다(unit false)", () => {
    const s = annexStatement({
      key: "fundFlow",
      no: "부록 7",
      title: "자금 흐름(독립 신탁)",
      kind: "table",
      columns: [
        { key: "step", label: "단계", type: "text" },
        { key: "what", label: "흐름", type: "text" },
      ],
      rows: [{ key: "r1", cells: { step: "청약", what: "청약금 → 신탁" } }],
    });
    expect(s.kind === "table" && s.unit).toBe(false);
  });
});
