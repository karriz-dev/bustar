import { describe, expect, it } from "vitest";
import { safeNext } from "./next";

describe("safeNext — 로그인 뒤 돌아갈 곳은 이 앱 안의 경로만", () => {
  it("앱 안 경로는 그대로", () => {
    expect(safeNext("/events/WAVE-27?s=abc")).toBe("/events/WAVE-27?s=abc");
  });
  it("바깥 주소 · //host · 역슬래시 · 로그인 자신은 홈으로", () => {
    for (const raw of [
      "https://evil.example",
      "//evil.example",
      "/\\evil",
      "/login?next=/",
      null,
      "",
    ]) {
      expect(safeNext(raw)).toBe("/");
    }
  });
});
