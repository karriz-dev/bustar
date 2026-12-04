import { describe, expect, it } from "vitest";
import type { Event } from "../../api/types";
import wave27 from "../../test/fixtures/wave27-event.json";
import { changedCount, fieldKeyOf, fromDraft, toDraft } from "./fields";

const input = (wave27 as unknown as Event).input;

describe("채점 입력 폼 값", () => {
  it("계약 값 → 폼 → 계약 값이 그대로 돌아온다(bp 는 % 로 적는다)", () => {
    if (!input) throw new Error("fixture");
    const draft = toDraft(input);
    expect(draft.baseSellThroughBp).toBe("85");
    expect(draft.projectCost).toBe("750000000");
    const back = fromDraft(draft);
    expect(back.errors).toEqual({});
    expect(back.input).toEqual(input);
  });

  it("숫자가 아니면 그 칸에 오류(범위 검사는 서버가 한다)", () => {
    if (!input) throw new Error("fixture");
    const draft = { ...toDraft(input), projectCost: "칠억", units: "4.5" };
    const res = fromDraft(draft);
    expect(res.input).toBeNull();
    expect(res.errors.projectCost).toContain("숫자로");
    expect(res.errors.units).toContain("정수로");
  });

  it("쉼표를 빼고 읽는다 · 65.28% → 6528bp", () => {
    if (!input) throw new Error("fixture");
    const draft = { ...toDraft(input), projectCost: "750,000,000", baseSellThroughBp: "65.28" };
    const res = fromDraft(draft);
    expect(res.input?.projectCost).toBe(750_000_000);
    expect(res.input?.baseSellThroughBp).toBe(6528);
    expect(changedCount(draft, toDraft(input))).toBe(2);
  });

  it("422 의 field 이름을 폼 칸으로: input.projectCost → projectCost", () => {
    expect(fieldKeyOf("input.projectCost")).toBe("projectCost");
    expect(fieldKeyOf("code")).toBe("code");
  });
});
