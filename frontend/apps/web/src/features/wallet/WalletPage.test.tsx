import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { MyWallet } from "../../api/types";
import { json, renderRoute, signIn, signOutAll, stubApi } from "../../test/helpers";
import { ChainResultCard, toRejection } from "./ChainResultCard";
import { WalletPage } from "./WalletPage";

const NOW = "2026-12-06T01:00:00Z";
const EV = {
  id: "e0000000-0000-4000-8000-000000000027",
  code: "WAVE-27",
  name: "광안리 썸머 웨이브 페스티벌 2027",
  status: { code: "operating" as const, label: "운영" },
};

function wallet(over: Partial<MyWallet["balances"]> = {}): MyWallet {
  return {
    user: {
      id: "a",
      username: "investor-a",
      displayName: "데모 투자자 A",
      email: "",
      authProvider: "password",
      kycStatus: { code: "verified", label: "KYC 완료" },
    },
    kyc: {
      status: { code: "verified", label: "KYC 완료" },
      appliedAt: null,
      decidedAt: null,
      notice: "데모 KYC — 실제 신원 확인이 아닙니다(가상)",
    },
    wallet: {
      status: { code: "ready", label: "사용 가능" },
      custody: "demo",
      custodyNote: "데모 지갑",
      label: "investor-a",
      publicKey: "6oMQ6S35NtNLfeYhTt6hXUY8dhwKGV6yB5wsuU8RsPKN",
      cluster: "devnet",
      explorerUrl:
        "https://explorer.solana.com/address/6oMQ6S35NtNLfeYhTt6hXUY8dhwKGV6yB5wsuU8RsPKN?cluster=devnet",
      createdAt: null,
      retryPath: null,
    },
    balances: {
      source: "chain",
      asOf: NOW,
      stale: false,
      error: null,
      vkrw: {
        amount: 0,
        source: "chain",
        symbol: "vKRW",
        virtual: true,
        note: "가상 원화(vKRW) — 실제 원화 아님 · devnet",
      },
      ...over,
    },
    holdings: [
      {
        event: EV,
        units: 40,
        amount: 400000,
        source: "chain",
        chainUnits: 40,
        ledgerUnits: 40,
        mint: "m",
        mintExplorerUrl: null,
        whitelisted: true,
        frozen: false,
        lastTransfer: null,
      },
    ],
    distributions: [],
    disclosure: {
      virtualData: true,
      mockIntegration: true,
      principalProtected: false,
      referralReward: "ticket_or_visit_only",
      lines: [],
    },
  };
}

beforeEach(() => signIn());
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  signOutAll();
});

describe("내 지갑(design.md 12.10)", () => {
  it("/me/wallet 주소가 없으면(404 NOT_FOUND) 값을 지어내지 않고 서버 준비 중", async () => {
    stubApi({});
    renderRoute("/wallet", "/wallet", WalletPage);
    expect(await screen.findByText(/서버 준비 중/)).toBeTruthy();
    expect(screen.queryByText(/6oMQ/)).toBeNull();
  });

  it("체인 보유 · 잠김 · 허가 목록 · 잠시 전 값 · 가상 원화를 그린다", async () => {
    stubApi({ "/me/wallet": () => json(wallet({ stale: true })) });
    renderRoute("/wallet", "/wallet", WalletPage);
    expect(await screen.findByText("광안리 썸머 웨이브 페스티벌 2027")).toBeTruthy();
    expect(screen.getAllByText(/잠시 전 값/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/실제 원화 아님/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/권리의 정본은/).length).toBeGreaterThan(0);
  });

  it("받은 분배는 그 종목의 이번 분배 금액, 지갑 잔고(지난 회차 포함)는 따로 한 줄", async () => {
    const w = wallet({
      vkrw: { amount: 1346560, source: "chain", symbol: "vKRW", virtual: true, note: "" },
    });
    w.distributions = [
      {
        event: EV,
        units: 28,
        perUnitPayout: 11420,
        amount: 319760,
        signature: "2XJtVvVwrR",
        explorerUrl: null,
        source: "live",
        at: NOW,
        payoutToken: { symbol: "vKRW", virtual: true, note: "" },
      },
    ];
    stubApi({ "/me/wallet": () => json(w) });
    renderRoute("/wallet", "/wallet", WalletPage);
    expect(await screen.findByText("319,760 vKRW")).toBeTruthy();
    expect(screen.getByText("1,346,560 vKRW")).toBeTruthy();
    expect(screen.getByText(/1주당 11,420 vKRW × 28주/)).toBeTruthy();
  });

  it("로그인 전이면 지갑을 부르지 않고 로그인으로 안내한다", async () => {
    signOutAll();
    const fetchMock = stubApi({});
    renderRoute("/wallet", "/wallet", WalletPage);
    expect((await screen.findAllByRole("link", { name: /로그인/ })).length).toBeGreaterThan(0);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("체인 거부 두 겹(error.layer)", () => {
  it("hook(6001) — Token-2022 통과 · Transfer Hook 거부", () => {
    const r = toRejection({
      layer: "hook",
      code: "RECIPIENT_NOT_WHITELISTED",
      message: "m",
      customCode: 6001,
      hookLog: "Program log: BUSTAR_HOOK_REJECT",
    });
    expect(r).toEqual({
      layer: "hook",
      code: "RECIPIENT_NOT_WHITELISTED",
      log: "Program log: BUSTAR_HOOK_REJECT",
      title: "허가 목록 거부 · Transfer Hook 오류 6001",
    });
  });

  it("token-2022 ACCOUNT_FROZEN — 받는 쪽 잠김", () => {
    const r = toRejection({
      layer: "token-2022",
      code: "ACCOUNT_FROZEN",
      message: "m",
      customCode: 17,
      frozen: { sender: false, recipient: true },
    });
    expect(r).toEqual({
      layer: "token-2022",
      code: "ACCOUNT_FROZEN",
      side: "recipient",
      title: "KYC 전 — 계정 잠김 · Token-2022 오류 17",
    });
  });

  it("실패한 전송은 실패로 · 서명과 탐색기 링크는 서버 값 그대로", () => {
    const sig =
      "4UsaqBxc4CyA2B1cG58HbKZdcezJW4nrW7c7PPpD2n8hRVHcJ3GZUuaT7RTX2nBeDw3pmB9J2wuVD8782xq2m4o8";
    render(
      <ChainResultCard
        label="WAVE-27 5주 → investor-x"
        at={NOW}
        result={{
          operation: "transfer",
          ok: false,
          source: "live",
          signature: sig,
          explorerUrl: `https://explorer.solana.com/tx/${sig}?cluster=devnet`,
          commitment: "confirmed",
          slot: 1,
          error: {
            layer: "hook",
            code: "RECIPIENT_NOT_WHITELISTED",
            message: "m",
            customCode: 6001,
          },
          repeated: false,
          requestKey: "k",
        }}
      />,
    );
    expect(screen.getByText("실패")).toBeTruthy();
    const link = screen.getByRole("link", { name: /탐색기/ });
    expect(link.getAttribute("href")).toBe(`https://explorer.solana.com/tx/${sig}?cluster=devnet`);
  });
});
