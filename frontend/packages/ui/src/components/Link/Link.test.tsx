import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BottomNav } from "../BottomNav/BottomNav";
import { ButtonLink } from "../Button/Button";
import { Sidebar } from "../Sidebar/Sidebar";
import { AppLink, isPlainHref, type LinkComponentProps, UIProvider } from "./Link";

afterEach(cleanup);

/** 라우터 대신: 누르면 주소만 넘기고 문서 이동을 막는다 */
const go = vi.fn();

function RouterLink({ href, ref, onClick, ...rest }: LinkComponentProps) {
  return (
    <a
      ref={ref}
      href={href}
      data-router="yes"
      {...rest}
      onClick={(e) => {
        onClick?.(e);
        e.preventDefault();
        go(href);
      }}
    />
  );
}

describe("isPlainHref", () => {
  it("바깥 주소 · #앵커 · // 는 라우터에 맡기지 않는다", () => {
    expect(isPlainHref("https://explorer.solana.com/tx/x?cluster=devnet")).toBe(true);
    expect(isPlainHref("mailto:a@b.c")).toBe(true);
    expect(isPlainHref("//cdn.example.com/x")).toBe(true);
    expect(isPlainHref("#booking")).toBe(true);
    expect(isPlainHref("/events/WAVE-27")).toBe(false);
    expect(isPlainHref("?screen=investor")).toBe(false);
  });
});

describe("UIProvider linkComponent", () => {
  it("주입이 없으면 평범한 <a>", () => {
    render(<ButtonLink href="/events/WAVE-27">종목 보기</ButtonLink>);
    const a = screen.getByRole("link", { name: "종목 보기" });
    expect(a.getAttribute("data-router")).toBeNull();
    expect(a.getAttribute("href")).toBe("/events/WAVE-27");
  });

  it("안쪽 링크(ButtonLink · AppLink · BottomNav · Sidebar)는 주입한 컴포넌트로 — SPA 이동", () => {
    go.mockClear();
    const onNavigate = vi.fn();
    render(
      <UIProvider linkComponent={RouterLink}>
        <ButtonLink href="/events/WAVE-27">종목 보기</ButtonLink>
        <AppLink href="/disclosures">공시</AppLink>
        <BottomNav
          position="static"
          value="home"
          onNavigate={onNavigate}
          items={[{ id: "wallet", label: "내 지갑", icon: null, href: "/wallet" }]}
        />
        <Sidebar
          value="score"
          groups={[
            { label: "ISSUE", items: [{ id: "score", label: "STAR Score", href: "/score" }] },
          ]}
        />
      </UIProvider>,
    );
    for (const name of ["종목 보기", "공시", "내 지갑", "STAR Score"]) {
      expect(screen.getByRole("link", { name }).getAttribute("data-router")).toBe("yes");
    }
    fireEvent.click(screen.getByRole("link", { name: "내 지갑" }));
    expect(go).toHaveBeenCalledWith("/wallet");
    expect(onNavigate).toHaveBeenCalledWith("wallet");
  });

  it("external · 바깥 주소 · #앵커는 주입과 무관하게 <a>, external 은 새 창 + (새 창)", () => {
    render(
      <UIProvider linkComponent={RouterLink}>
        <ButtonLink href="https://example.com/booking" external>
          예매처로 가기
        </ButtonLink>
        <AppLink href="https://explorer.solana.com/?cluster=devnet" external>
          탐색기
        </AppLink>
        <AppLink href="#booking">예매 칸으로</AppLink>
      </UIProvider>,
    );
    const ext = screen.getByRole("link", { name: /예매처로 가기/ });
    expect(ext.getAttribute("data-router")).toBeNull();
    expect(ext.getAttribute("target")).toBe("_blank");
    expect(ext.getAttribute("rel")).toBe("noreferrer noopener");
    expect(ext.textContent).toContain("(새 창)");
    const explorer = screen.getByRole("link", { name: /탐색기/ });
    expect(explorer.getAttribute("target")).toBe("_blank");
    expect(explorer.textContent).toContain("(새 창)");
    expect(
      screen.getByRole("link", { name: "예매 칸으로" }).getAttribute("data-router"),
    ).toBeNull();
  });
});
