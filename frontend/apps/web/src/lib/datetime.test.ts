import { describe, expect, it } from "vitest";
import { kstDayKey, notificationDayLabel, notificationTimeLabel } from "./datetime";

// 한국 시각 2026-12-06(일) 19:40
const now = new Date("2026-12-06T10:40:00Z");

describe("알림 화면 날짜 묶음 · 시각 글(design.md 12.16, KST)", () => {
  it("묶음 머리: 오늘 · 어제 · 12.04(금) · 다른 해는 연도까지", () => {
    expect(notificationDayLabel("2026-12-06T00:10:00Z", now)).toBe("오늘");
    // 한국 시각으로는 12-06 00:30 — 오늘
    expect(notificationDayLabel("2026-12-05T15:30:00Z", now)).toBe("오늘");
    expect(notificationDayLabel("2026-12-05T14:30:00Z", now)).toBe("어제");
    expect(notificationDayLabel("2026-12-04T03:00:00Z", now)).toBe("12.04(금)");
    expect(notificationDayLabel("2025-12-04T03:00:00Z", now)).toBe("2025.12.04(목)");
  });
  it("오늘: 방금 · n분 전 · n시간 전 / 어제 이전: 19:40", () => {
    expect(notificationTimeLabel("2026-12-06T10:39:30Z", now)).toBe("방금");
    expect(notificationTimeLabel("2026-12-06T10:37:00Z", now)).toBe("3분 전");
    expect(notificationTimeLabel("2026-12-06T08:30:00Z", now)).toBe("2시간 전");
    expect(notificationTimeLabel("2026-12-05T10:40:00Z", now)).toBe("19:40");
  });
  it("같은 한국 날짜끼리 같은 열쇠", () => {
    expect(kstDayKey("2026-12-05T15:30:00Z")).toBe("2026-12-06");
    expect(kstDayKey("bad")).toBe("");
  });
});
