import { cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { User } from "../../api/types";
import {
  investorA,
  json,
  pickDemoAccount,
  renderRoute,
  signOutAll,
  stubApi,
} from "../../test/helpers";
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
    // Google 이 꺼지면 "데모 계정으로 둘러보기"가 주 단추 — 시트를 열어 고른다
    expect(await pickDemoAccount(/데모 투자자 A/)).toBeTruthy();
    expect(screen.getByRole("button", { name: /데모 투자자 X/ })).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/Google/);
    // 비밀번호 칸을 그리지 않는다(공개 데모 값은 화면이 넣어 보낸다)
    expect(document.querySelector('input[type="password"]')).toBeNull();
  });

  it("/public/config 주소가 없으면(404) Google 꺼짐과 같게 그린다", async () => {
    stubApi({ "/auth/demo-accounts": () => json({ demo: true, accounts: investors }) });
    renderRoute("/login", "/login", LoginPage);
    expect(await pickDemoAccount(/데모 투자자 B/)).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/Google/);
  });

  it("첫 화면에 규제 고지 · '실제 금융 계정이 아닙니다'가 늘 있고, 긴 설명은 '자세히' 시트에", async () => {
    stubApi({
      "/public/config": () => json({ demo: true, google: { enabled: false } }),
      "/auth/demo-accounts": () => json({ demo: true, accounts: investors }),
    });
    renderRoute("/login", "/login", LoginPage);
    await screen.findByRole("button", { name: "데모 계정으로 둘러보기" });
    const text = (document.body.textContent ?? "").replaceAll("\u00a0", " ");
    expect(text).toContain("BUSTAR 투자자 로그인");
    expect(text).toContain("데모 서비스 · 실제 금융 계정이 아닙니다");
    expect(text).toContain(
      "가상 데이터 · 모의 연동 · 원금 비보장 · 예시 · 주최 측과 협의된 상품 아님",
    );
    // 데모 계정 줄은 시트를 열기 전에는 그리지 않는다
    expect(screen.queryByRole("button", { name: /데모 투자자 A/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "자세히" }));
    expect(await screen.findByText(/Google 비밀번호는 BUSTAR 에 오지 않습니다/)).toBeTruthy();
  });
});
