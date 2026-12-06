import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { HoldingRow } from "../Wallet/Wallet";
import {
  AccountSummaryCard,
  PORTFOLIO_DETAIL_TEXT,
  PORTFOLIO_NOTICE_TEXT,
  PORTFOLIO_VKRW_TEXT,
} from "./AccountSummaryCard";
import { formatPnl, PnlValue, pnlDirection } from "./Pnl";

afterEach(cleanup);

describe("PnlValue — D-35 손익색 · 부호 · 낭독기", () => {
  it("이익: + 부호 · gain 색 · 낭독기 '이익'", () => {
    const { container } = render(<PnlValue value={56800} label="평가손익" />);
    const el = container.firstElementChild as HTMLElement;
    expect(el.dataset.pnl).toBe("gain");
    expect(el.className).toContain("text-gain");
    expect(el.className).toContain("tabular-nums");
    expect(el.textContent).toContain("+56,800원");
    expect(screen.getByText("평가손익 이익 56,800원")).toBeTruthy();
  });

  it("손실: U+2212 부호 · loss 색 · 낭독기 '손실'(− 를 읽히지 않는다)", () => {
    const { container } = render(<PnlValue value={-12.5} kind="percent" />);
    const el = container.firstElementChild as HTMLElement;
    expect(el.dataset.pnl).toBe("loss");
    expect(el.className).toContain("text-loss");
    expect(el.querySelector("[aria-hidden]")?.textContent).toBe("−12.5%");
    expect(screen.getByText("손실 12.5%")).toBeTruthy();
  });

  it("0 · 반올림해 0: 부호 없이 fg — '−0%' 를 만들지 않는다", () => {
    expect(formatPnl(-0.04, { kind: "percent" })).toBe("0%");
    expect(pnlDirection(-0.04, { kind: "percent" })).toBe("zero");
    expect(formatPnl(0)).toBe("0원");
    const { container } = render(<PnlValue value={-0.3} />);
    const el = container.firstElementChild as HTMLElement;
    expect(el.className).toContain("text-fg");
    expect(el.textContent).toContain("손익 없음 0원");
  });

  it("tone=plain: 내 투자 밖 — 색 없이 부호만", () => {
    const { container } = render(<PnlValue value={14} kind="percent" tone="plain" parens />);
    const el = container.firstElementChild as HTMLElement;
    expect(el.className).not.toContain("text-gain");
    expect(el.querySelector("[aria-hidden]")?.textContent).toBe("(+14%)");
  });

  it("vKRW · 짧은 원", () => {
    expect(formatPnl(11420, { kind: "vkrw" })).toBe("+11,420 vKRW");
    expect(formatPnl(-57000, { style: "short" })).toBe("−5.7만 원");
  });
});

describe("AccountSummaryCard — 첫 화면 요약", () => {
  it("총 자산 · 총 손익 · 총 수익률과 같은 카드 안에 고지(지울 수 없음)", () => {
    const { container, rerender } = render(
      <AccountSummaryCard
        totalAsset={913600}
        totalPnl={56800}
        totalRate={14.2}
        principal={400000}
        evaluation={456800}
        unrealizedPnl={56800}
        unrealizedRate={14.2}
        realizedPnl={0}
        cash={456800}
        pendingSubscription={0}
        asOf="2026.12.06 15:30"
      />,
    );
    const text = container.textContent ?? "";
    expect(text).toContain("913,600원");
    expect(screen.getByText("총 손익 이익 56,800원")).toBeTruthy();
    expect(screen.getByText("총 수익률 이익 14.2%")).toBeTruthy();
    expect(screen.getByText(PORTFOLIO_NOTICE_TEXT)).toBeTruthy();
    expect(screen.getByText(PORTFOLIO_VKRW_TEXT)).toBeTruthy();
    expect(text).toContain("456,800 vKRW");
    expect(text).toContain("가상 데이터");
    expect(screen.getByRole("region", { name: "내 계좌" })).toBeTruthy();
    rerender(<AccountSummaryCard totalAsset={0} totalPnl={0} totalRate={0} notice="" />);
    expect(screen.getByText(PORTFOLIO_NOTICE_TEXT)).toBeTruthy();
    // 예수금이 없으면 둘째 줄은 vKRW 대신 "시장 가격 아님" 줄
    expect(screen.queryByText(PORTFOLIO_VKRW_TEXT)).toBeNull();
    expect(screen.getByText(PORTFOLIO_DETAIL_TEXT)).toBeTruthy();
  });
});

describe("HoldingRow valuation — 하위 호환", () => {
  it("valuation 이 없으면 손익 · 평가 칸이 없다(내 지갑 그대로)", () => {
    const { container } = render(<HoldingRow name="WAVE-27" units={40} amount={400000} />);
    expect(container.querySelector("[data-pnl]")).toBeNull();
    expect(container.textContent).not.toContain("평가");
  });

  it("valuation: 수익률 · 손익 + 평가 · 원금 · 손익분기 · 손실 시작을 같은 칸에, 기준 줄", () => {
    const { container } = render(
      <HoldingRow
        name="광안리 썸머 웨이브 페스티벌 2027"
        code="WAVE-27"
        units={40}
        amount={400000}
        valuation={{
          basis: "projected",
          amount: 352000,
          principal: 400000,
          pnl: -48000,
          rate: -12,
          perUnit: 8800,
          salesRate: 30,
          zone: "loss",
          breakEven: 65.3,
          lossStart: 37.5,
        }}
      />,
    );
    const text = container.textContent ?? "";
    expect(text).toContain("−12%");
    expect(screen.getByText("예상 수익률 손실 12%")).toBeTruthy();
    expect(text).toContain("평가금액(예상)");
    expect(text).toContain("65.3%");
    expect(text).toContain("37.5% 미만");
    expect(text).toContain("지금 판매율 30% 기준 예상 · 시장 가격 아님 · 원금 비보장");
    expect(text).toContain("원금 손실 구간");
  });
});
