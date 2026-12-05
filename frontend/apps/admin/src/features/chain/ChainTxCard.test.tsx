import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import {
  authorizedTransfer,
  frozenRejected,
  hookRejected,
  hookRejectedReplay,
} from "../../test/fixtures/chain";
import { ChainTxCard } from "./ChainTxCard";

function card(title: string) {
  return within(screen.getByRole("article", { name: `${title} 결과` }));
}

describe("체인 결과 칸 — error.layer 두 겹 · source", () => {
  afterEach(cleanup);

  it("성공: 서버가 준 서명 · 탐색기 링크(devnet)", () => {
    render(<ChainTxCard title="인가 지갑 전송" result={authorizedTransfer} />);
    const c = card("인가 지갑 전송");
    expect(c.getByText("성공")).toBeTruthy();
    const link = c.getByRole("link", { name: /탐색기에서 보기/ });
    expect(link.getAttribute("href")).toBe(authorizedTransfer.explorerUrl);
    expect(link.getAttribute("href")).toContain("cluster=devnet");
    expect(c.queryByText("사전 실행")).toBeNull();
  });

  it("hook 거부 = 허가 목록 거부(① 통과 · ② 거부) — 실패로 또렷하게", () => {
    render(<ChainTxCard title="비인가 지갑 전송" result={hookRejected} />);
    const c = card("비인가 지갑 전송");
    expect(c.getByText("실패")).toBeTruthy();
    expect(c.getByText("허가 목록 거부")).toBeTruthy();
    expect(c.getByText("RECIPIENT_NOT_WHITELISTED")).toBeTruthy();
    expect(c.queryByText("KYC 전 — 계정 잠김")).toBeNull();
  });

  it("token-2022 거부 = KYC 전 — 계정 잠김(받는 쪽), Transfer Hook 거부라고 말하지 않는다", () => {
    render(<ChainTxCard title="KYC 전 지갑 전송" result={frozenRejected} />);
    const c = card("KYC 전 지갑 전송");
    expect(c.getByText("실패")).toBeTruthy();
    expect(c.getByText("KYC 전 — 계정 잠김")).toBeTruthy();
    expect(c.getByText(/받는 지갑의 토큰 계정이 잠겨 있습니다/)).toBeTruthy();
    expect(c.queryByText("허가 목록 거부")).toBeNull();
  });

  it("replay: 실패는 실패 그대로 + 사전 실행 배지 · 서버 안내 · 기록 시각", () => {
    render(<ChainTxCard title="비인가 지갑 전송" result={hookRejectedReplay} />);
    const c = card("비인가 지갑 전송");
    expect(c.getByText("실패")).toBeTruthy();
    expect(c.getByText("사전 실행")).toBeTruthy();
    expect(c.getByText(/방금 실행한 결과가 아닙니다/)).toBeTruthy();
    expect(c.getByText(/^기록 2026\.12\.04 08:56$/)).toBeTruthy();
  });
});
