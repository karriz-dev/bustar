import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { formatVkrw } from "../../utils/format";
import { AdReviewItem, toAdClass } from "../AdReview/AdReview";
import { ApprovalItem } from "../Approval/Approval";
import { FlagBadge, ZoneBadge } from "../Badge/Badge";
import { ChecklistItem, ChecklistSummary, toChecklistStatus } from "../Checklist/Checklist";
import { DiffBlock, DiffLine } from "../Diff/Diff";
import { ProgressBar } from "../ProgressBar/ProgressBar";
import { SellThroughChart } from "../SellThroughChart/SellThroughChart";
import { TxSignature } from "../TxSignature/TxSignature";
import { SettlementSummary, VirtualCurrencyNotice } from "./Settlement";

afterEach(cleanup);

const lines = [
  { value: 37.5, label: "원금 손실 시작", tone: "danger" as const, valueLabel: "37.5% 미만" },
  { value: 65.3, label: "손익분기", tone: "warning" as const },
];

describe("formatVkrw", () => {
  it("정수 문자열도 자리를 잃지 않고 쉼표 + vKRW", () => {
    expect(formatVkrw("456000000")).toBe("456,000,000 vKRW");
    expect(formatVkrw(1_140_000)).toBe("1,140,000 vKRW");
    expect(formatVkrw("0")).toBe("0 vKRW");
    expect(formatVkrw("570000", { unit: false })).toBe("570,000");
  });
});

describe("SellThroughChart — S8", () => {
  it("기준선은 이름 + 값 글자, 점은 낭독기 표로", () => {
    render(
      <SellThroughChart
        points={[
          { label: "배치 1", value: 20 },
          { label: "배치 2", value: 81.4 },
        ]}
        markers={lines}
      />,
    );
    expect(screen.getAllByText("손익분기").length).toBeGreaterThan(0);
    expect(screen.getAllByText("65.3%").length).toBeGreaterThan(0);
    expect(screen.getAllByText("37.5% 미만").length).toBeGreaterThan(0);
    const table = screen.getByRole("table");
    expect(table.textContent).toContain("배치 2");
    expect(table.textContent).toContain("81.4%");
  });

  it("승인 전(markersWithheld): 기준선 · 값 없이 한 줄 안내", () => {
    const { container } = render(
      <SellThroughChart
        points={[{ label: "배치 1", value: 40 }]}
        markers={lines}
        markersWithheld
      />,
    );
    expect(container.textContent).toContain("기준선은 증권신고서와 함께 공시합니다");
    expect(container.textContent).not.toContain("65.3");
    expect(container.textContent).not.toContain("37.5");
  });

  it("점이 없으면 빈 상태 글", () => {
    render(<SellThroughChart points={[]} />);
    expect(screen.getByText(/아직 판매 기록이 없습니다/)).toBeTruthy();
  });
});

describe("ProgressBar markersWithheld", () => {
  it("기준선을 그리지 않고 안내 한 줄", () => {
    const { container } = render(
      <ProgressBar label="티켓 판매율" value={81.4} markers={lines} markersWithheld />,
    );
    expect(container.textContent).toContain("증권신고서와 함께 공시");
    expect(container.textContent).not.toContain("65.3");
  });
});

describe("SettlementSummary — S9", () => {
  it("가상 원화 고지는 늘, 보유자별 서명 · 소각 · 공급량 0", () => {
    const { container } = render(
      <SettlementSummary
        ledger={[{ label: "총매출", amount: 890_000_000, kind: "total" }]}
        allocation={[{ label: "투자자 배분 합계", amount: 456_000_000, kind: "total" }]}
        payouts={[
          {
            holder: "투자자 A",
            units: 100,
            amount: "1140000",
            status: "success",
            signature:
              "3jUitA5X61eQtHx2DgFP7PGDn8kbi5JXTR5VhL5qJhuerNHLk96Tt6qTyEKKJCw2SSkzgzCBDZXHZ8L93Db6KtRF",
            explorerUrl: "https://explorer.solana.com/tx/3jUi?cluster=devnet",
          },
        ]}
        payoutTotal="456000000"
        burn={{ status: "success", supplyBefore: "40000", supplyAfter: "0", complete: true }}
      />,
    );
    const text = container.textContent ?? "";
    expect(text).toContain("실제 원화 아님");
    expect(text).toContain("890,000,000원");
    expect(text).toContain("1,140,000");
    expect(text).toContain("456,000,000");
    expect(text).toContain("40,000주");
    expect(text).toContain("0주");
    expect(text).toContain("공급량 0");
    expect(screen.getByRole("link", { name: /탐색기/ }).getAttribute("target")).toBe("_blank");
    // vKRW 금액을 "원"으로 적지 않는다
    expect(text).not.toContain("1,140,000원");
  });

  it("분배 · 소각 전에는 빈 상태 글과 행동", () => {
    render(
      <SettlementSummary
        ledger={[]}
        allocation={[]}
        distributeAction={<button type="button">분배 실행</button>}
      />,
    );
    expect(screen.getByText(/아직 분배 전입니다/)).toBeTruthy();
    expect(screen.getByText(/아직 소각 전입니다/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "분배 실행" })).toBeTruthy();
  });

  it("VirtualCurrencyNotice 는 문장을 바꿔도 배지 · '실제 원화 아님'이 남는다", () => {
    render(<VirtualCurrencyNotice>다른 문장.</VirtualCurrencyNotice>);
    expect(screen.getByText("가상 원화(vKRW)")).toBeTruthy();
    expect(screen.getByText("실제 원화 아님")).toBeTruthy();
  });
});

describe("M2 · M3 더한 속성", () => {
  it("FlagBadge fallback = 대체 응답", () => {
    render(<FlagBadge kind="fallback" />);
    expect(screen.getByText("대체 응답")).toBeTruthy();
  });

  it("toChecklistStatus: 서버 check → review, 모르는 값 → review", () => {
    expect(toChecklistStatus("check")).toBe("review");
    expect(toChecklistStatus("missing")).toBe("missing");
    expect(toChecklistStatus("???")).toBe("review");
  });

  it("ChecklistItem no · meta, ChecklistSummary total · failed", () => {
    const { container } = render(
      <>
        <ChecklistItem no={7} label="이해상충" status="missing" meta={<span>META</span>} />
        <ChecklistSummary counts={{ done: 5, missing: 1 }} total={8} failed={1} />
      </>,
    );
    const text = container.textContent ?? "";
    expect(text).toContain("7");
    expect(text).toContain("META");
    expect(text).toContain("목차 8개");
    expect(text).toContain("필수 점검 미통과 1");
  });

  it("DiffBlock from · to · counts, 줄이 없으면 빈 글", () => {
    const { container, rerender } = render(
      <DiffBlock from={2} to={3} counts={{ add: 2, remove: 1 }}>
        <DiffLine kind="add">기본 판매율 가정 85%</DiffLine>
      </DiffBlock>,
    );
    expect(container.textContent).toContain("정정 diff v2 → v3");
    expect(container.textContent).toContain("추가 2 · 삭제 1");
    rerender(<DiffBlock from={2} to={3} />);
    expect(container.textContent).toContain("바뀐 줄이 없습니다.");
  });

  it("AdReviewItem: 위험 고지는 투자 광고에만, 반려 문구는 인용", () => {
    const { rerender } = render(
      <AdReviewItem
        code="PRM-033"
        text="청약 안내"
        kind="investment-ad"
        riskNotice="원금 비보장"
      />,
    );
    expect(screen.getByText("투자 위험 고지")).toBeTruthy();
    rerender(
      <AdReviewItem code="PRM-031" text="숏폼" kind="event-promo" riskNotice="원금 비보장" />,
    );
    expect(screen.queryByText("투자 위험 고지")).toBeNull();
    rerender(<AdReviewItem code="PRM-032" text="연 20% 수익 기대" kind="rejected" quote />);
    expect(screen.getByText("“연 20% 수익 기대”")).toBeTruthy();
    rerender(<AdReviewItem code="NEW-1" text="새 문구" kind="pending" />);
    expect(screen.getByRole("status").textContent).toContain("분류하는 중");
  });

  it("ApprovalItem: 단추가 없으면 actionNote, code 없이도", () => {
    const { container } = render(
      <ApprovalItem
        title="증권신고서 v3 승인"
        maker="발행사"
        checker="증권사"
        status="waiting"
        actionNote="요청한 사람(Maker)은 승인할 수 없습니다."
      />,
    );
    expect(container.textContent).toContain("요청한 사람(Maker)은 승인할 수 없습니다.");
    expect(container.querySelector("code")).toBeNull();
  });

  it("TxSignature commitment · slot · repeated · children", () => {
    const { container } = render(
      <TxSignature label="발행" status="success" commitment="confirmed" slot={529195984} repeated>
        <p>잔고 39,900 → 39,900</p>
      </TxSignature>,
    );
    const text = container.textContent ?? "";
    expect(text).toContain("confirmed · slot 529195984");
    expect(text).toContain("체인에 다시 쓰지 않았습니다");
    expect(text).toContain("잔고 39,900 → 39,900");
  });
});

describe("api.md 응답 꼴 맞춤(§5.5 · §5.6 · §5.7 · §6.6)", () => {
  it("DiffBlock fromLabel · toLabel · counts.changed, DiffLine 은 op 이름 그대로", () => {
    const { container } = render(
      <DiffBlock
        from={2}
        to={3}
        fromLabel="발행사 원안"
        toLabel="STAR Agent 초안"
        counts={{ changed: 1, added: 1, removed: 0 }}
      >
        <DiffLine kind="removed">95%</DiffLine>
        <DiffLine kind="added">85%</DiffLine>
        <DiffLine kind="same">그대로</DiffLine>
      </DiffBlock>,
    );
    const text = container.textContent ?? "";
    expect(text).toContain("발행사 원안");
    expect(text).toContain("STAR Agent 초안");
    expect(text).toContain("바뀜 1 · 추가 1 · 삭제 0");
    expect(container.querySelector("del")?.textContent).toBe("95%");
    expect(container.querySelector("ins")?.textContent).toBe("85%");
    expect(text).toContain("삭제: ");
    expect(text).toContain("추가: ");
  });

  it("toAdClass: 서버 코드 → 화면 분류, 심사 전은 unreviewed", () => {
    expect(toAdClass("event_promo")).toBe("event-promo");
    expect(toAdClass("investment_ad")).toBe("investment-ad");
    expect(toAdClass("rejected")).toBe("rejected");
    expect(toAdClass(null)).toBe("unreviewed");
    expect(toAdClass("???")).toBe("unreviewed");
  });

  it("AdReviewItem unreviewed · matched 강조 · suggestion", () => {
    const { container, rerender } = render(
      <AdReviewItem code="PRM-040" text="새 문구" kind="unreviewed" />,
    );
    expect(screen.getByText("미심사")).toBeTruthy();
    rerender(
      <AdReviewItem
        code="PRM-032"
        text="연 20% 수익 기대"
        kind="rejected"
        matched={["수익 기대"]}
        suggestion="관객이 주주가 되는 페스티벌"
      />,
    );
    expect(container.querySelector("mark")?.textContent).toBe("수익 기대");
    expect(container.textContent).toContain("고쳐 쓴 예");
    expect(container.textContent).toContain("관객이 주주가 되는 페스티벌");
  });

  it("ZoneBadge: 백엔드 구간 이름, 모르는 값은 그리지 않는다", () => {
    const { container, rerender } = render(<ZoneBadge zone="profit" />);
    expect(container.textContent).toBe("이익 분배 구간");
    rerender(<ZoneBadge zone="loss" />);
    expect(container.textContent).toBe("원금 손실 구간");
    rerender(<ZoneBadge zone={"???" as "loss"} />);
    expect(container.textContent).toBe("");
  });

  it("SellThroughChart shortLabel 은 x 축, label 은 낭독기 표", () => {
    const { container } = render(
      <SellThroughChart
        points={[
          { label: "1차 예매(D-45)", shortLabel: "D-45", value: 29.8 },
          { label: "4차 현장 판매(D-DAY)", shortLabel: "D-DAY", value: 85 },
        ]}
      />,
    );
    const table = screen.getByRole("table");
    expect(table.textContent).toContain("1차 예매(D-45)");
    const axis = (container.textContent ?? "").replace(table.textContent ?? "", "");
    expect(axis).toContain("D-DAY");
  });

  it("SettlementSummary deduct · perUnit · preBurn · offChain(원, vKRW 표 밖)", () => {
    const { container } = render(
      <SettlementSummary
        ledger={[
          { label: "총매출", amount: 892_000_000, kind: "subtotal" },
          { label: "사업비", amount: 750_000_000, deduct: true },
          { label: "영업이익", amount: 142_000_000, kind: "total", signed: true },
        ]}
        allocation={[]}
        perUnit={11420}
        preBurn={{ status: "success", source: "replay" }}
        offChain={{ units: 39960, amount: 456_343_200 }}
        payouts={[{ holder: "투자자 A", units: 40, amount: 456800, status: "success" }]}
        payoutTotal={456800}
        dust={0}
      />,
    );
    const text = container.textContent ?? "";
    expect(text).toContain("\u2212750,000,000원");
    expect(text).toContain("+142,000,000원");
    expect(text).toContain("1주당");
    expect(text).toContain("11,420 vKRW");
    expect(text).toContain("분배 전 발행인 잔량 소각");
    expect(text).toContain("사전 실행");
    expect(text).toContain("39,960주");
    expect(text).toContain("456,343,200원");
    expect(text).toContain("계좌부 · 신탁 모의 연동");
    // 체인 밖 배정분(원)은 vKRW 표 안에 없다
    const table = container.querySelector("table:last-of-type");
    expect(screen.getAllByRole("table").some((t) => t.textContent?.includes("456,343,200"))).toBe(
      false,
    );
    expect(table).toBeTruthy();
  });
});
