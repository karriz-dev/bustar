import { cleanup, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { User } from "../../api/types";
import { investorA, json, renderRoute, signOutAll, stubApi } from "../../test/helpers";
import { LoginPage } from "./LoginPage";

const investors: User[] = [
  investorA,
  {
    ...investorA,
    id: "b",
    username: "investor-b",
    displayName: "데모 투자자 B",
    walletLabel: "investor-b",
  },
  {
    ...investorA,
    id: "x",
    username: "investor-x",
    displayName: "데모 투자자 X",
    kycStatus: "none",
    walletLabel: "investor-x",
  },
];

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  signOutAll();
});

describe("로그인(design.md 12.7)", () => {
  it("google.enabled false 면 Google 자리를 빼고 데모 투자자만 보인다", async () => {
    stubApi({
      "/public/config": () => json({ demo: true, google: { enabled: false } }),
      "/auth/demo-accounts": () => json({ demo: true, accounts: investors }),
    });
    renderRoute("/login", "/login", LoginPage);
    expect(await screen.findByRole("button", { name: /데모 투자자 A/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /데모 투자자 X/ })).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/Google/);
    // 비밀번호 칸을 그리지 않는다(공개 데모 값은 화면이 넣어 보낸다)
    expect(document.querySelector('input[type="password"]')).toBeNull();
  });

  it("/public/config 주소가 없으면(404) Google 꺼짐과 같게 그린다", async () => {
    stubApi({ "/auth/demo-accounts": () => json({ demo: true, accounts: investors }) });
    renderRoute("/login", "/login", LoginPage);
    expect(await screen.findByRole("button", { name: /데모 투자자 B/ })).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/Google/);
  });
});
