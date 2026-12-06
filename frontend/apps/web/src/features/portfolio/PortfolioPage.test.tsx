import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { MyWallet, ShareLinkList, SubscriptionList } from "../../api/types";
import { json, renderRoute, signIn, signOutAll, stubApi } from "../../test/helpers";
import {
  portfolioClosed,
  portfolioEmpty,
  portfolioLoss,
  portfolioProfit,
  portfolioSubscribed,
} from "./fixtures";
import { PortfolioPage } from "./PortfolioPage";
import type { Portfolio } from "./types";

const emptySubs: SubscriptionList = { items: [], page: 1, pageSize: 50, total: 0 };
const emptyLinks: ShareLinkList = {
  items: [],
  reward: {
    scope: "ticket_or_visit_only",
    note: "공유 링크는 예매 · 방문에만 쓰이고, 청약을 권유한 대가는 없습니다.",
  },
};

const wallet: MyWallet = {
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
    explorerUrl: null,
    createdAt: null,
    retryPath: null,
  },
  balances: {
    source: "chain",
    asOf: "2026-12-06T01:00:00Z",
    stale: false,
    error: null,
    vkrw: {
      amount: 0,
      source: "chain",
      symbol: "vKRW",
      virtual: true,
      note: "가상 원화(vKRW) — 실제 원화 아님 · devnet",
    },
  },
  holdings: [
    {
      event: {
        id: "e0000000-0000-4000-8000-000000000027",
        code: "WAVE-27",
        name: "광안리 썸머 웨이브 페스티벌 2027",
        status: { code: "operating", label: "운영" },
      },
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

function stub(portfolio: Portfolio | null | (() => Response)) {
  return stubApi({
    ...(portfolio === null
      ? {}
      : {
          "/me/portfolio": typeof portfolio === "function" ? portfolio : () => json(portfolio),
        }),
    "/me/wallet": () => json(wallet),
    "/me/subscriptions": () => json(emptySubs),
    "/me/share-links": () => json(emptyLinks),
  });
}

function open(path = "/portfolio") {
  return renderRoute(path, "/portfolio", PortfolioPage);
}

async function summary() {
  return screen.findByRole("region", { name: "내 계좌" });
}

/** 라벨 바로 뒤 PnlValue(바깥 span) */
function pnlAfter(label: HTMLElement): HTMLElement {
  const el = label.nextElementSibling;
  if (!(el instanceof HTMLElement) || !el.hasAttribute("data-pnl"))
    throw new Error("PnlValue 없음");
  return el;
}

/** PnlValue 의 보이는 글자(낭독기 글자는 따로) */
function shown(el: HTMLElement): string {
  return el.querySelector('[aria-hidden="true"]')?.textContent ?? "";
}

function pnlOf(text: string, within_: HTMLElement): HTMLElement {
  const el = within(within_).getByText(text).closest<HTMLElement>("[data-pnl]");
  if (!el) throw new Error(`${text} 는 PnlValue 가 아님`);
  return el;
}

beforeEach(() => signIn());
afterEach(() => {
  cleanup();
  signOutAll();
  vi.unstubAllGlobals();
});

describe("내 계좌 요약(AccountSummaryCard)", () => {
  it("총 자산 · 총 손익 · 총 수익률, 고지 두 줄, 6칸, 기준 시각 — basisNote 는 카드 밖(보유 목록 아래)", async () => {
    stub(portfolioProfit);
    open();
    const card = await summary();
    const c = within(card);
    expect(c.getByText("913,600원")).toBeTruthy();
    expect(shown(pnlAfter(c.getByText("총 손익")))).toBe("+56,800원");
    expect(shown(pnlAfter(c.getByText("총 수익률")))).toBe("+14.2%");
    // 고지 — 손익 숫자와 같은 카드
    expect(c.getByText("원금 비보장 · 평가는 예상")).toBeTruthy();
    expect(c.getByText("시장 가격 아님 · vKRW 는 실제 원화 아님")).toBeTruthy();
    for (const label of [
      "투자원금",
      "평가금액(예상)",
      "평가손익(예상)",
      "실현손익(분배)",
      "예수금(vKRW)",
      "청약 중(신탁 · 모의)",
    ])
      expect(c.getByText(label)).toBeTruthy();
    expect(c.getByText("456,800 vKRW")).toBeTruthy();
    expect(c.getByText("2026.12.06 15:30 기준")).toBeTruthy();
    // 서버 basisNote 는 카드 밖 — 보유 목록 바로 아래
    expect(c.queryByText(portfolioProfit.summary.basisNote)).toBeNull();
    expect(screen.getByText(portfolioProfit.summary.basisNote)).toBeTruthy();
  });

  it("예수금이 지난 값이면(stale) 표시한다", async () => {
    stub({
      ...portfolioProfit,
      summary: { ...portfolioProfit.summary, cash: { vkrw: 456_800, stale: true } },
    });
    open();
    expect(within(await summary()).getByText("지난 값")).toBeTruthy();
  });

  it("Rate 꼴({ bp, pct })로 와도 읽는다", async () => {
    stub({
      ...portfolioProfit,
      summary: { ...portfolioProfit.summary, totalRate: { bp: 1420, pct: 14.2 } },
    });
    open();
    expect(shown(pnlAfter(within(await summary()).getByText("총 수익률")))).toBe("+14.2%");
  });

  it("서버 오류(503)면 요약 자리에 오류 + 다시 시도, 보유는 지갑 목록으로", async () => {
    stub(() =>
      json(
        {
          error: {
            code: "DB_UNAVAILABLE",
            message: "데이터베이스에 연결하지 못했습니다.",
            requestId: "r",
          },
        },
        503,
      ),
    );
    open();
    expect(await screen.findByText("내 계좌를 불러오지 못했습니다")).toBeTruthy();
    expect(screen.getByRole("button", { name: /다시 시도/ })).toBeTruthy();
    expect(await screen.findByText("40주")).toBeTruthy();
  });
});

describe("손익 색과 부호(D-35 — gain 빨강 이익 · loss 파랑 손실 · 0 기본)", () => {
  it("이익은 + 와 text-gain", async () => {
    stub(portfolioProfit);
    open();
    const rate = pnlAfter(within(await summary()).getByText("총 수익률"));
    expect(rate.dataset.pnl).toBe("gain");
    expect(rate.classList.contains("text-gain")).toBe(true);
    const list = await screen.findByRole("list");
    expect(pnlOf("+14.2%", list).classList.contains("text-gain")).toBe(true);
    expect(pnlOf("+56,800원", list).classList.contains("text-gain")).toBe(true);
  });

  it("손실은 U+2212 − 와 text-loss, 낭독기에는 '손실'", async () => {
    stub(portfolioLoss);
    open();
    const pnl = pnlAfter(within(await summary()).getByText("총 손익"));
    expect(shown(pnl)).toBe("\u221254,000원");
    expect(pnl.dataset.pnl).toBe("loss");
    expect(pnl.classList.contains("text-loss")).toBe(true);
    expect(pnl.textContent).toContain("손실");
    const list = await screen.findByRole("list");
    expect(pnlOf("\u221213.5%", list).classList.contains("text-loss")).toBe(true);
    // 하이픈 마이너스를 쓰지 않는다
    expect(document.body.textContent).not.toMatch(/-54,000|-13\.5%/);
    expect(within(list).getByText("원금 손실 구간")).toBeTruthy();
  });

  it("0 은 부호 없이 기본 글자색", async () => {
    stub(portfolioSubscribed);
    open();
    const rate = pnlAfter(within(await summary()).getByText("총 수익률"));
    expect(shown(rate)).toBe("0%");
    expect(rate.dataset.pnl).toBe("zero");
    expect(rate.classList.contains("text-fg")).toBe(true);
  });
});

describe("보유 종목 목록(HoldingRow valuation)", () => {
  it("이름(종목 페이지 링크) · 수량 · 상태 · 수익률 · 손익 · 평가금액(예상) · 원금 · 손익분기 · 손실 시작 · 기준 줄 · 구간", async () => {
    stub(portfolioProfit);
    open();
    const list = await screen.findByRole("list");
    const link = within(list).getByRole("link", { name: "광안리 썸머 웨이브 페스티벌 2027" });
    expect(link.getAttribute("href")).toBe("/events/WAVE-27");
    const r = within(within(list).getByRole("listitem"));
    expect(r.getByText("40주")).toBeTruthy();
    expect(r.getByText("운영")).toBeTruthy();
    expect(r.getByText("평가금액(예상)").nextElementSibling?.textContent).toContain("456,800원");
    expect(r.getByText("평가금액(예상)").nextElementSibling?.textContent).toContain("1주 11,420원");
    expect(r.getByText("투자원금").nextElementSibling?.textContent).toBe("400,000원");
    expect(r.getByText("손익분기 판매율").nextElementSibling?.textContent).toBe("65.3%");
    expect(r.getByText("원금 손실 시작").nextElementSibling?.textContent).toBe("37.5% 미만");
    expect(r.getByText("지금 판매율 85% 기준 예상 · 시장 가격 아님 · 원금 비보장")).toBeTruthy();
    expect(r.getByText("이익 분배 구간")).toBeTruthy();
    // 운영 중 받은 분배가 0 이면 칸을 그리지 않는다
    expect(r.queryByText("받은 분배")).toBeNull();
  });

  it("발행 전(청약 중)은 평가 = 원금, 손익 0", async () => {
    stub(portfolioSubscribed);
    open();
    const r = within(within(await screen.findByRole("list")).getByRole("listitem"));
    expect(r.getByText("52주")).toBeTruthy();
    expect(r.getByText("청약 중")).toBeTruthy();
    expect(r.getByText("평가금액(원금)").nextElementSibling?.textContent).toBe("520,000원");
    expect(r.getByText("발행 전 — 원금 그대로 평가 · 원금 비보장")).toBeTruthy();
  });

  it("정렬: 평가금액순(기본) · 수익률순 · 이름순 — 받은 값의 순서만 바꾼다", async () => {
    const [base] = portfolioProfit.holdings;
    if (!base) throw new Error("fixture");
    const small = {
      ...base,
      eventId: "x2",
      eventCode: "ALPHA-27",
      eventName: "가나다 공연",
      valuation: { ...base.valuation, amount: 100_000 },
      rate: 30,
    };
    stub({ ...portfolioProfit, holdings: [small, base] });
    open();
    const names = async () =>
      within(await screen.findByRole("list"))
        .getAllByRole("link")
        .map((a) => a.textContent);
    expect(await names()).toEqual(["광안리 썸머 웨이브 페스티벌 2027", "가나다 공연"]);
    const select = screen.getByLabelText("정렬");
    fireEvent.change(select, { target: { value: "rate" } });
    expect(await names()).toEqual(["가나다 공연", "광안리 썸머 웨이브 페스티벌 2027"]);
    fireEvent.change(select, { target: { value: "name" } });
    expect(await names()).toEqual(["가나다 공연", "광안리 썸머 웨이브 페스티벌 2027"]);
    fireEvent.change(select, { target: { value: "evaluation" } });
    expect(await names()).toEqual(["광안리 썸머 웨이브 페스티벌 2027", "가나다 공연"]);
  });

  it("보유가 하나면 정렬을 그리지 않는다", async () => {
    stub(portfolioProfit);
    open();
    await screen.findByRole("list");
    expect(screen.queryByLabelText("정렬")).toBeNull();
  });

  it("정산 끝난 종목은 끝난 종목 묶음 — 분배금(확정) · 받은 분배(vKRW) · 확정 수익률", async () => {
    stub(portfolioClosed);
    open();
    const group = await screen.findByRole("region", { name: /끝난 종목/ });
    const g = within(group);
    expect(g.getByText("분배금(확정)").nextElementSibling?.textContent).toContain("456,800원");
    expect(g.getByText("받은 분배").nextElementSibling?.textContent).toBe("456,800 vKRW");
    expect(pnlOf("+14.2%", group).classList.contains("text-gain")).toBe(true);
    expect(g.getByText("소각 · 종료")).toBeTruthy();
    expect(g.getByText("정산 확정 분배금 기준 · 원금 비보장 상품")).toBeTruthy();
    expect(g.getByText("실제 원화 아님")).toBeTruthy();
    expect(screen.getByText(/지금 보유한 종목이 없습니다/)).toBeTruthy();
  });

  it("아무것도 없으면 빈 상태 + 종목 보러 가기, 요약 카드는 그대로", async () => {
    stub(portfolioEmpty);
    open();
    expect(await screen.findByText("아직 청약한 종목이 없습니다")).toBeTruthy();
    expect(screen.getByRole("link", { name: "종목 보러 가기" }).getAttribute("href")).toBe("/");
    expect(within(await summary()).getByText("총 자산")).toBeTruthy();
  });
});

describe("계좌 주소가 아직 없으면(404) 예전 화면으로", () => {
  it("요약 카드 없이 지갑 보유 목록(HoldingRow, 손익 없음)", async () => {
    stub(null);
    open();
    expect(await screen.findByText("40주")).toBeTruthy();
    expect(screen.queryByRole("region", { name: "내 계좌" })).toBeNull();
    expect(screen.queryByText("내 계좌를 불러오지 못했습니다")).toBeNull();
    expect(screen.queryByText(/서버 준비 중/)).toBeNull();
    expect(document.querySelector("[data-pnl]")).toBeNull();
    // 위험 고지는 그대로
    expect(screen.getByText("원금이 보장되지 않습니다")).toBeTruthy();
  });

  it("청약 · 공유 링크 탭은 그대로", async () => {
    stub(null);
    open("/portfolio?tab=subscriptions");
    expect(await screen.findByText("아직 청약한 종목이 없습니다")).toBeTruthy();
    fireEvent.click(screen.getByRole("tab", { name: "공유 링크" }));
    expect(await screen.findByText("아직 만든 공유 링크가 없습니다")).toBeTruthy();
  });
});

describe("탭", () => {
  it("보유 종목 · 청약 · 공유 링크", async () => {
    stub(portfolioProfit);
    open("/portfolio?tab=share");
    const tabs = await screen.findAllByRole("tab");
    expect(tabs.map((t) => t.textContent)).toEqual(["보유 종목", "청약", "공유 링크"]);
    await waitFor(() =>
      expect(screen.getByRole("tab", { name: "공유 링크" }).getAttribute("aria-selected")).toBe(
        "true",
      ),
    );
  });
});
