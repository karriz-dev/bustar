import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  SPLASH_ERROR_TEXT,
  SPLASH_FADE_MS,
  SPLASH_MIN_MS,
  SPLASH_NOTICE_TEXT,
  SplashScreen,
} from "./SplashScreen";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("SplashScreen — design.md 7.5 · 12.15", () => {
  it("loading(기본): role=status 와 이름 'BUSTAR 불러오는 중', 워드마크 · 한 줄 · 기본 고지", () => {
    const { container } = render(<SplashScreen />);
    expect(screen.getByRole("status", { name: "BUSTAR 불러오는 중" })).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
    const text = container.textContent ?? "";
    // 워드마크 = 정식 로고 그림(이름 "BUSTAR")
    expect(container.querySelector('img[alt="BUSTAR"]')).toBeTruthy();
    expect(text).toContain("부산의 무대를 금융으로, 투자자를 관객으로");
    expect(text).toContain(SPLASH_NOTICE_TEXT);
    // 화면 전체 층(fixed · 100dvh · 안전 영역)
    const root = container.firstElementChild as HTMLElement;
    expect(root.className).toContain("fixed");
    expect(root.className).toContain("h-dvh");
    expect(root.className).toContain("pt-safe");
    expect(root.className).toContain("pb-safe");
    expect(root.dataset.state).toBe("loading");
  });

  it("3초가 넘으면 글자 '불러오는 중'을 보인다", () => {
    vi.useFakeTimers();
    render(<SplashScreen />);
    const label = screen.getByText("불러오는 중");
    expect(label.className).toContain("hidden");
    act(() => {
      vi.advanceTimersByTime(2999);
    });
    expect(label.className).toContain("hidden");
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(screen.getByText("불러오는 중").className).not.toContain("hidden");
  });

  it("error: role=alert 에 기본 문장, '다시 시도'가 onRetry 를 부른다", () => {
    const onRetry = vi.fn();
    render(<SplashScreen state="error" onRetry={onRetry} />);
    expect(screen.getByRole("alert").textContent).toContain(SPLASH_ERROR_TEXT);
    expect(screen.queryByRole("status")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "다시 시도" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
    // 오류에서도 고지는 그대로
    expect(screen.getByText(SPLASH_NOTICE_TEXT)).toBeTruthy();
  });

  it("error: message 를 주면 그 문장, onRetry 가 없으면 단추 없음", () => {
    render(<SplashScreen state="error" message="인터넷 연결이 끊겼습니다." />);
    expect(screen.getByRole("alert").textContent).toContain("인터넷 연결이 끊겼습니다.");
    expect(screen.getByRole("alert").textContent).not.toContain(SPLASH_ERROR_TEXT);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("notice: 바꿀 수 있어도 비우면(null · false · '') 기본 문구 — 지울 수 없다", () => {
    const { rerender } = render(<SplashScreen notice="화면 예시 · 가상 데이터 · 원금 비보장" />);
    expect(screen.getByText("화면 예시 · 가상 데이터 · 원금 비보장")).toBeTruthy();
    expect(screen.queryByText(SPLASH_NOTICE_TEXT)).toBeNull();
    for (const empty of [null, false, ""]) {
      rerender(<SplashScreen notice={empty} />);
      expect(screen.getByText(SPLASH_NOTICE_TEXT)).toBeTruthy();
    }
  });

  it("leaving: 페이드 클래스 · 누를 수 없음 · 낭독기에서 빠짐", () => {
    const { container } = render(<SplashScreen leaving />);
    const root = container.firstElementChild as HTMLElement;
    expect(root.className).toContain("opacity-0");
    expect(root.className).toContain("pointer-events-none");
    expect(root.className).toContain("motion-reduce:transition-none");
    expect(root.getAttribute("aria-hidden")).toBe("true");
    expect(root.hasAttribute("inert")).toBe(true);
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("시간 상수는 design.md 값(최소 0.8초 · 페이드 200ms)", () => {
    expect(SPLASH_MIN_MS).toBe(800);
    expect(SPLASH_FADE_MS).toBe(200);
  });
});
