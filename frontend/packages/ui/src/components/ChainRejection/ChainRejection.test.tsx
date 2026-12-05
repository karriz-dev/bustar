import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { TxSignature } from "../TxSignature/TxSignature";
import { ChainRejection, describeChainRejection } from "./ChainRejection";

afterEach(cleanup);

describe("describeChainRejection — design.md 8.5", () => {
  it("token-2022 ACCOUNT_FROZEN = KYC 전 — 계정 잠김, Hook 까지 가지 않음", () => {
    const t = describeChainRejection("token-2022", "ACCOUNT_FROZEN", "recipient");
    expect(t.title).toBe("KYC 전 — 계정 잠김");
    expect(t.detail).toContain("받는 지갑의 토큰 계정이 잠겨 있습니다");
    expect(t.detail).not.toContain("Transfer Hook 이 거부");
    expect(t.checks).toEqual({ token: "reject", hook: "skipped" });
  });

  it("hook RECIPIENT_NOT_WHITELISTED = 허가 목록 거부, Token-2022 는 통과", () => {
    const t = describeChainRejection("hook", "RECIPIENT_NOT_WHITELISTED");
    expect(t.title).toBe("허가 목록 거부");
    expect(t.detail).toContain("허가 목록(KYC 화이트리스트)");
    expect(t.checks).toEqual({ token: "pass", hook: "reject" });
  });

  it("모르는 hook 코드도 Hook 거부로, 체인에 가지 않은 오류는 서명 없음", () => {
    expect(describeChainRejection("hook", "HOOK_ERROR_6099").title).toBe("Transfer Hook 거부");
    const rpc = describeChainRejection("rpc", "RPC_UNAVAILABLE");
    expect(rpc.offChain).toBe(true);
    expect(rpc.checks).toBeNull();
    expect(rpc.detail).toContain("서명은 없습니다");
    expect(describeChainRejection("runtime").title).toBe("체인 실행 실패");
  });
});

describe("ChainRejection", () => {
  it("검사 순서를 순서 목록으로, 칸마다 단계 · 이름 · 결과를 글자로", () => {
    render(<ChainRejection layer="token-2022" code="ACCOUNT_FROZEN" />);
    const list = screen.getByRole("list", { name: "전송 검사 순서" });
    const items = within(list).getAllByRole("listitem");
    expect(items).toHaveLength(2);
    expect(items[0]?.textContent).toContain("1단계");
    expect(items[0]?.textContent).toContain("Token-2022");
    expect(items[0]?.textContent).toContain("거부");
    expect(items[1]?.textContent).toContain("Transfer Hook");
    expect(items[1]?.textContent).toContain("가지 않음");
    expect(screen.getByText("ACCOUNT_FROZEN")).toBeTruthy();
  });
});

describe("TxSignature — rejection · source", () => {
  it("실패 + rejection 이면 두 겹 표시, 서명 · 탐색기는 그대로", () => {
    render(
      <TxSignature
        label="비인가 지갑 전송"
        status="failed"
        signature="3qKFW6BVhX2vCUBFjqsXDtMrzFiNZFiJAwuuhU8321tX59XTEkZS1aqMeHSXDsqiwD2dWj9dVQttURmZB3oW75o7"
        explorerUrl="https://explorer.solana.com/tx/x?cluster=devnet"
        rejection={{ layer: "hook", code: "RECIPIENT_NOT_WHITELISTED" }}
      />,
    );
    expect(screen.getByText("허가 목록 거부")).toBeTruthy();
    expect(screen.getByRole("list", { name: "전송 검사 순서" })).toBeTruthy();
    expect(screen.getByRole("link", { name: /탐색기에서 보기/ }).getAttribute("target")).toBe(
      "_blank",
    );
    expect(screen.queryByText("사전 실행")).toBeNull();
  });

  it("source=replay 면 결과는 그대로 두고 사전 실행 배지 · 안내 줄 · 기록 시각", () => {
    render(
      <TxSignature
        label="비인가 지갑 전송"
        status="failed"
        source="replay"
        signature="3qKFW6BV"
        rejection={{ layer: "hook", code: "RECIPIENT_NOT_WHITELISTED" }}
        time="2026.12.04 08:56"
      />,
    );
    expect(screen.getByText("실패")).toBeTruthy();
    expect(screen.getByText("사전 실행")).toBeTruthy();
    expect(screen.getByText(/방금 실행한 결과가 아닙니다/)).toBeTruthy();
    expect(screen.getByText("기록 2026.12.04 08:56")).toBeTruthy();
  });
});
