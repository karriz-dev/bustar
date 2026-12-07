import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DemoAccountList, GoogleSignInSlot } from "../Auth/Auth";
import { RadioCardGroup } from "../RadioCard/RadioCardGroup";
import { DRAWDOWN_COSIGN_TEXT, type DrawdownStep, DrawdownSteps } from "./DrawdownSteps";
import { FUND_FLOW_STEPS, FundFlow } from "./FundFlow";
import { MakerChecker } from "./MakerChecker";
import { TrustLedger, type TrustLedgerEntry } from "./TrustLedger";

afterEach(cleanup);

describe("FundFlow", () => {
  it("여섯 단계 순서 목록 · 지금 칸 aria-current · 앞은 끝남 · 뒤는 남음", () => {
    render(<FundFlow current="drawdown" />);
    const list = screen.getByRole("list", { name: "자금 흐름" });
    const items = within(list).getAllByRole("listitem");
    expect(items).toHaveLength(FUND_FLOW_STEPS.length);
    expect(items[2]?.getAttribute("aria-current")).toBe("step");
    expect(items[2]?.textContent).toContain("지금");
    expect(items[0]?.textContent).toContain("끝남");
    expect(items[5]?.textContent).toContain("남음");
    expect(items[5]?.textContent).toContain("체인(devnet)");
    expect(items[1]?.textContent).toContain("신탁(모의)");
  });

  it("current 가 없으면 모두 중립 · sm 은 설명 없이", () => {
    render(<FundFlow size="sm" />);
    const items = screen.getAllByRole("listitem");
    expect(items.some((li) => li.getAttribute("aria-current"))).toBe(false);
    expect(screen.queryByText("지금")).toBeNull();
    expect(screen.queryByText("관객 청약금 입금")).toBeNull();
  });
});

const entries: TrustLedgerEntry[] = [
  {
    id: "1",
    at: "2027.06.14",
    kind: "청약금 입금",
    counterparty: "관객 선순위 청약자",
    inflow: 1_600_150_000,
    balance: 1_600_150_000,
    channel: "trust",
  },
  {
    id: "2",
    at: "2027.11.17",
    kind: "관객 분배",
    outflow: 1_895_770_000,
    balance: 5_000,
    channel: "chain",
    signature: "5Kx4abcdefghijklmnopqrstuvwxyz0123456789a9fQ",
    explorerUrl: "https://explorer.solana.com/tx/x?cluster=devnet",
    href: "/operate/settlement",
  },
];

describe("TrustLedger", () => {
  it("요약 · 줄 · 경로 · 모의 표시. 신탁 줄에는 서명 · 탐색기가 없다", () => {
    render(
      <TrustLedger
        entries={entries}
        summary={{ balance: 5_000, totalIn: 1_600_150_000, totalOut: 1_600_145_000 }}
        trustee="신탁사 A (가상)"
      />,
    );
    expect(screen.getByText("신탁 · 모의 연동")).toBeTruthy();
    expect(screen.getByText("지금 잔액")).toBeTruthy();
    const rows = screen.getAllByRole("row");
    // 머리 + 두 줄
    expect(rows).toHaveLength(3);
    expect(rows[1]?.textContent).toContain("1,600,150,000");
    expect(rows[1]?.textContent).toContain("신탁(모의)");
    expect(within(rows[1] as HTMLElement).queryByRole("link")).toBeNull();
    expect(within(rows[1] as HTMLElement).queryByRole("button")).toBeNull();
    expect(rows[2]?.textContent).toContain("체인(devnet)");
    expect(within(rows[2] as HTMLElement).getByRole("button", { name: "서명 복사" })).toBeTruthy();
    expect(within(rows[2] as HTMLElement).getAllByRole("link").length).toBe(2);
    // 빈 금액은 —
    expect(rows[1]?.textContent).toContain("—");
  });

  it("체인 줄이 아니면 서명을 줘도 그리지 않는다 · 빈 상태 · 불러오는 중", () => {
    const { rerender } = render(
      <TrustLedger
        entries={[
          { ...(entries[0] as TrustLedgerEntry), signature: "abc", explorerUrl: "https://x" },
        ]}
      />,
    );
    expect(screen.queryByRole("button", { name: "서명 복사" })).toBeNull();
    rerender(<TrustLedger entries={[]} />);
    expect(screen.getByText("아직 신탁에 들어온 돈이 없습니다")).toBeTruthy();
    rerender(<TrustLedger entries={[]} loading />);
    expect(screen.getByRole("status").textContent).toContain("신탁 원장을 불러오는 중");
  });
});

const base: Omit<DrawdownStep, "key" | "code" | "status"> = {
  title: "헤드라이너 출연 계약 · 공연 취소보험",
  amount: 817_000_000,
  cumulative: 897_000_000,
};

describe("DrawdownSteps", () => {
  it("상태 배지 글자 · 첫 미승인 칸 aria-current · 금융사 A 확인(모의) · 근거 낭독", () => {
    render(
      <DrawdownSteps
        total={2_432_000_000}
        drawn={80_000_000}
        steps={[
          {
            ...base,
            key: "m1",
            code: "M1",
            status: "approved",
            amount: 80_000_000,
            cumulative: 80_000_000,
          },
          {
            ...base,
            key: "m2",
            code: "M2",
            status: "requested",
            evidence: [
              { label: "출연 계약서 확인", checked: true },
              { label: "보험 증권 확인", checked: false },
            ],
          },
          {
            ...base,
            key: "m3",
            code: "M3",
            status: "locked",
            actionNote: "M2 승인 뒤에 요청할 수 있습니다.",
          },
        ]}
      />,
    );
    const list = screen.getByRole("list", { name: "사업비 인출 마일스톤" });
    const items = within(list)
      .getAllByRole("listitem")
      .filter((li) => li.parentElement === list);
    expect(items).toHaveLength(3);
    expect(items[0]?.textContent).toContain("승인됨 · 인출");
    expect(items[1]?.getAttribute("aria-current")).toBe("step");
    expect(items[1]?.textContent).toContain("요청됨 · 신탁 승인 대기");
    expect(items[1]?.textContent).toContain("확인함");
    expect(items[1]?.textContent).toContain("확인 전");
    expect(items[2]?.textContent).toContain("잠김");
    expect(items[2]?.textContent).toContain("M2 승인 뒤에 요청할 수 있습니다.");
    expect(screen.getAllByText(DRAWDOWN_COSIGN_TEXT)).toHaveLength(3);
    expect(screen.getByText("24.32억 원")).toBeTruthy();
    // 잠겨도 계획 금액은 보인다
    expect(items[2]?.textContent).toContain("817,000,000원");
  });

  it("cosign null 이면 공동 확인 없음 · title null 이면 머리 없음", () => {
    render(
      <DrawdownSteps
        title={null}
        steps={[{ ...base, key: "m1", code: "M1", status: "open", cosign: null }]}
      />,
    );
    expect(screen.queryByText(DRAWDOWN_COSIGN_TEXT)).toBeNull();
    expect(screen.queryByRole("heading", { level: 2 })).toBeNull();
  });
});

describe("MakerChecker", () => {
  it("요청됨: Maker 시각 · Checker 대기 / 반려: 사유", () => {
    const { rerender } = render(
      <MakerChecker
        status="requested"
        maker={{ who: "발행인(SPC)", at: "2027.08.17 10:02" }}
        checker={{ who: "신탁사 A (가상)" }}
      />,
    );
    expect(screen.getByText("2027.08.17 10:02")).toBeTruthy();
    expect(screen.getByText("대기")).toBeTruthy();
    rerender(
      <MakerChecker
        status="rejected"
        maker={{ who: "발행인(SPC)" }}
        checker={{ who: "신탁사 A (가상)" }}
        reason="보험 증권이 확인되지 않았습니다."
      />,
    );
    expect(screen.getByText("반려")).toBeTruthy();
    expect(screen.getByText("보험 증권이 확인되지 않았습니다.")).toBeTruthy();
  });
});

describe("RadioCardGroup", () => {
  it("fieldset · 네이티브 라디오 · 고르면 onChange", () => {
    const onChange = vi.fn();
    render(
      <RadioCardGroup
        legend="역할(데모 계정)"
        options={[
          { value: "issuer", label: "발행인(SPC)", sub: "issuer" },
          { value: "trustee", label: "신탁사 A (가상)", sub: "trustee" },
        ]}
        value="issuer"
        onChange={onChange}
      />,
    );
    expect(screen.getByRole("group", { name: "역할(데모 계정)" })).toBeTruthy();
    const radios = screen.getAllByRole("radio") as HTMLInputElement[];
    expect(radios[0]?.checked).toBe(true);
    fireEvent.click(screen.getByLabelText(/신탁사 A/));
    expect(onChange).toHaveBeenCalledWith("trustee");
  });
});

describe("D-49 로그인 더함", () => {
  it("DemoAccountList title={null} 이면 제목 없음 · 목록 이름은 label", () => {
    render(
      <DemoAccountList
        title={null}
        note={null}
        accounts={[{ id: "investor-a", name: "데모 투자자 A" }]}
        onSelect={() => {}}
      />,
    );
    expect(screen.queryByRole("heading")).toBeNull();
    expect(screen.getByRole("list", { name: "데모 계정" })).toBeTruthy();
  });

  it("GoogleSignInSlot disabled 면 aria-disabled", () => {
    const { container } = render(<GoogleSignInSlot placeholder disabled />);
    expect(container.firstElementChild?.getAttribute("aria-disabled")).toBe("true");
  });
});
