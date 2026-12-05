import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { IndicatorBar } from "../IndicatorBar/IndicatorBar";
import { RiskSummary } from "./RiskSummary";

afterEach(cleanup);

describe("RiskSummary — D-24", () => {
  it("pending: 고지는 그대로, 칸 셋은 숫자 없이 '증권신고서와 함께 공시'", () => {
    const { container } = render(<RiskSummary state="pending" />);
    expect(screen.getByRole("note").textContent).toContain("원금이 보장되지 않습니다");
    expect(screen.getAllByText("증권신고서와 함께 공시")).toHaveLength(3);
    for (const label of ["손익분기 판매율", "원금 손실 시작", "발행인 후순위 자기투자"]) {
      expect(screen.getByText(label)).toBeTruthy();
    }
    // 위험 숫자 · % 가 하나도 없어야 한다
    expect(container.textContent).not.toMatch(/\d+(\.\d+)?\s*%/);
    expect(container.textContent).not.toContain("억");
  });

  it("disclosed: 65.3% · 37.5% 미만 · 2억 원을 고지와 함께", () => {
    const { container } = render(
      <RiskSummary
        state="disclosed"
        breakEven={65.3}
        lossStart={37.5}
        subordinated={200_000_000}
      />,
    );
    const text = container.textContent ?? "";
    expect(text).toContain("65.3%");
    expect(text).toContain("37.5% 미만");
    expect(text).toContain("2억원");
    expect(screen.getByRole("note").textContent).toContain("후순위 2억\u00a0원이 모두 쓰이고");
    expect(screen.queryByText("증권신고서와 함께 공시")).toBeNull();
  });
});

describe("IndicatorBar change", () => {
  it("오름은 +, 내림은 U+2212 와 '내림' — 위쪽 화살표만 나오지 않는다", () => {
    const { container, rerender } = render(
      <IndicatorBar label="신용보강" score={17} max={20} change={2} />,
    );
    expect(container.textContent).toContain("+2");
    expect(container.textContent).toContain("보강 비교로 2점 오름");
    rerender(<IndicatorBar label="신용보강" score={13} max={20} change={-2} />);
    expect(container.textContent).toContain("−2");
    expect(container.textContent).toContain("보강 비교로 2점 내림");
    expect(container.textContent).not.toContain("오름");
  });
});
