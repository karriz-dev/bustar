import { describe, expect, it } from "vitest";
import { loginHref } from "../stores/session";
import { isAppPath, isPublicPath, safeNext } from "./next";

describe("safeNext — 로그인 뒤 돌아갈 곳은 이 앱 안의 경로만", () => {
  it("앱 안 경로는 그대로", () => {
    expect(safeNext("/events/WAVE-27?s=abc")).toBe("/events/WAVE-27?s=abc");
    expect(safeNext("/wallet#kyc")).toBe("/wallet#kyc");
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

describe("loginHref — 로그인 뒤 돌아올 곳", () => {
  it("홈이면 next 를 붙이지 않는다", () => {
    expect(loginHref("/")).toBe("/login");
    expect(loginHref("")).toBe("/login");
  });
  it("그 밖은 인코딩해 붙이고, safeNext 로 되읽으면 같은 주소", () => {
    const href = loginHref("/booking?event=WAVE-27");
    expect(href).toBe("/login?next=%2Fbooking%3Fevent%3DWAVE-27");
    const next = new URL(href, "http://x").searchParams.get("next");
    expect(safeNext(next)).toBe("/booking?event=WAVE-27");
  });
});

describe("isPublicPath — 로그인 없이 여는 공유 유입 주소", () => {
  it("종목 페이지(공유 코드 포함)는 공개", () => {
    expect(isPublicPath("/events/WAVE-27")).toBe(true);
    expect(isPublicPath("/events/WAVE-27", "?s=s_7Hq2KxPa4m")).toBe(true);
  });
  it("종목에서 온 예매(?event=)는 공개, 예매 탭 그 자체는 아님", () => {
    expect(isPublicPath("/booking", "?event=WAVE-27")).toBe(true);
    expect(isPublicPath("/booking", "")).toBe(false);
    expect(isPublicPath("/booking", "?event=")).toBe(false);
  });
  it("홈 · 내 투자 · 내 지갑 · 모르는 주소는 로그인 필요", () => {
    for (const p of ["/", "/portfolio", "/wallet", "/events", "/events/WAVE-27/x", "/nope"]) {
      expect(isPublicPath(p)).toBe(false);
    }
  });
});

describe("isAppPath — 알림 link 를 누를 수 있게 할지(routes.tsx 와 맞춤)", () => {
  it("앱 화면", () => {
    for (const p of [
      "/",
      "/wallet",
      "/wallet#kyc",
      "/portfolio?tab=subscriptions",
      "/booking",
      "/notifications",
      "/events/WAVE-27",
    ]) {
      expect(isAppPath(p), p).toBe(true);
    }
  });
  it("앱에 없는 주소 · 바깥 주소", () => {
    for (const p of [
      "/admin",
      "/events",
      "/events/A/B",
      "https://x.example",
      "//x.example",
      "/\\x",
      "wallet",
    ]) {
      expect(isAppPath(p), p).toBe(false);
    }
  });
});
