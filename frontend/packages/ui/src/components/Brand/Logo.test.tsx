import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Logo } from "./Logo";
import { Wordmark } from "./Wordmark";

afterEach(cleanup);

describe("Logo — design.md 7.5", () => {
  it("이름 'BUSTAR', 높이로만 크기(가로는 비율), webp + png", () => {
    const { container } = render(<Logo size="md" />);
    const img = screen.getByRole("img", { name: "BUSTAR" });
    expect(img.getAttribute("height")).toBe("32");
    expect(img.getAttribute("width")).toBe(String(Math.round((32 * 1260) / 324)));
    expect(container.querySelector('source[type="image/webp"]')).toBeTruthy();
  });
  it("mark 는 정사각, 최소 높이 아래로 내리지 않는다", () => {
    render(<Logo variant="mark" height={8} />);
    const img = screen.getByRole("img", { name: "BUSTAR" });
    expect(img.getAttribute("height")).toBe("16");
    expect(img.getAttribute("width")).toBe("16");
  });
  it("decorative 면 낭독기에서 빠진다 · label 로 이름을 바꾼다", () => {
    const { container } = render(
      <>
        <Logo decorative />
        <Logo label="BUSTAR 홈" />
      </>,
    );
    expect(container.querySelector('img[alt=""]')).toBeTruthy();
    expect(screen.getByRole("img", { name: "BUSTAR 홈" })).toBeTruthy();
  });
  it("tone auto 는 두 판을 두고 data-theme 로 하나만 — Wordmark 가 이것을 쓴다", () => {
    const { container } = render(<Wordmark size="lg" />);
    expect(container.querySelector('[data-tone="auto"]')).toBeTruthy();
    expect(container.querySelectorAll("picture")).toHaveLength(2);
    expect(container.querySelector("img")?.getAttribute("height")).toBe("64");
  });
});
