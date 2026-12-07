import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { formatEok, formatSignedPercent } from "../../utils/format";
import {
  DdayBadge,
  EXAMPLE_EVENT_TEXT,
  FlagBadge,
  recruitPhaseFromCode,
  ZoneBadge,
} from "../Badge/Badge";
import { EventCover } from "../EventCover/EventCover";
import { FestivalReturnCard } from "../FestivalReturn/FestivalReturn";
import {
  FINANCIAL_VIRTUAL_TEXT,
  FinancialStatement,
} from "../FinancialStatement/FinancialStatement";
import { IssueGateCard } from "../IssueGate/IssueGateCard";
import { SellThroughRiskBar } from "../RiskBar/SellThroughRiskBar";
import { RiskSummary } from "../RiskSummary/RiskSummary";
import { SensitivityTable } from "../Sensitivity/SensitivityTable";
import { BaselineUpside } from "./BaselineUpside";
import { TRANCHE_LOSS_TEXT, TrancheBar, TrancheCard } from "./Tranche";
import { WaterfallBar } from "./Waterfall";

afterEach(cleanup);

describe("formatEok · formatSignedPercent", () => {
  it("억 원 한 자리, 음수는 U+2212, 0 은 부호 없음", () => {
    expect(formatEok(745_650_000)).toBe("7.5");
    expect(formatEok(745_650_000, { signed: true })).toBe("+7.5");
    expect(formatEok(-562_800_000, { signed: true })).toBe("−5.6");
    expect(formatEok(1_700_000, { signed: true })).toBe("0.0");
    expect(formatSignedPercent(18.5)).toBe("+18.5%");
    expect(formatSignedPercent(-67.6)).toBe("−67.6%");
    expect(formatSignedPercent(0)).toBe("0.0%");
  });
});

describe("BaselineUpside", () => {
  it("위 UPSIDE · 아래 BASELINE 순서와 순환 줄", () => {
    const { container } = render(
      <BaselineUpside
        upside={{
          what: ["글로벌 스테이지"],
          funding: [{ label: "관객 선순위 16억 원", tone: "fan" }],
        }}
        baseline={{ what: ["메인 스테이지"], funding: [{ label: "시비 · 국비", tone: "city" }] }}
      />,
    );
    const text = container.textContent ?? "";
    expect(text.indexOf("UPSIDE")).toBeLessThan(text.indexOf("BASELINE"));
    expect(text).toContain("초과이익 50%가 다음 해 뼈대로 내려옵니다");
    expect(text).toContain("예산 · 증권 아님");
  });
});

describe("트랜치 — 보증 아님 문구는 지울 수 없다", () => {
  it("TrancheBar lossNote 를 비워도 기본 문구", () => {
    render(<TrancheBar tranches={[{ key: "fan", amount: 1_600_000_000 }]} lossNote="" />);
    expect(screen.getByText(TRANCHE_LOSS_TEXT)).toBeTruthy();
  });
  it("TrancheCard fin 은 rank 를 비워도 '손실을 먼저 흡수 · 보증 아님'", () => {
    render(<TrancheCard tranche="fin" amount={832_000_000} target={25} rank="" />);
    expect(screen.getByText("손실을 먼저 흡수 · 보증 아님")).toBeTruthy();
    expect(screen.getByText("원금의 25%까지")).toBeTruthy();
  });
});

describe("WaterfallBar", () => {
  it("배분 순서 번호와 미회수 손실 줄", () => {
    const { container } = render(
      <WaterfallBar
        revenue={1_869_200_000}
        cost={2_432_000_000}
        shortfall={562_800_000}
        segments={[
          { key: "fan-principal", amount: 1_600_000_000 },
          { key: "fin-principal", amount: 269_200_000 },
        ]}
      />,
    );
    const text = container.textContent ?? "";
    expect(text).toContain("1순위 관객 원금");
    expect(text).toContain("2순위 금융사 원금");
    expect(text).toContain("미회수 손실");
    expect(text).toContain("−5.6억");
  });
});

describe("SellThroughRiskBar", () => {
  it("구간 이름 셋 · 기준선 둘을 글자로", () => {
    const { container } = render(
      <SellThroughRiskBar lossStart={42.8} breakEven={65.1} current={50} zone="absorbed" />,
    );
    const text = container.textContent ?? "";
    expect(text).toContain("관객 손실 시작");
    expect(text).toContain("42.8% 미만");
    expect(text).toContain("손익분기");
    expect(text).toContain("금융사 흡수 구간 · 이익 없음");
    expect(text).toMatch(/관객 원금 손실 0~42\.8% 미만/);
  });
  it("withheld: 기준 숫자 없이", () => {
    const { container } = render(<SellThroughRiskBar withheld lossStart={42.8} breakEven={65.1} />);
    expect(container.textContent).not.toContain("42.8");
    expect(container.textContent).toContain("증권신고서와 함께 공시");
  });
});

describe("IssueGateCard", () => {
  it("fail 은 '발행하지 않음' + 기준 초과 글자", () => {
    const { container } = render(<IssueGateCard verdict="fail" breakEven={91.1} scenario="보수" />);
    expect(container.textContent).toContain("발행하지 않음");
    expect(container.textContent).toContain("손익분기 91.1% (기준 80% 초과)");
  });
});

describe("SensitivityTable", () => {
  it("관객 원금 손실 줄에만 '원금 손실' — 금융사 −100% 줄에는 없다", () => {
    render(
      <SensitivityTable
        rows={[
          {
            rate: 42.8,
            tickets: 21_400,
            gross: 1,
            profit: -1,
            fan: 0,
            fin: -100,
            city: 1,
            zone: "absorbed",
          },
          {
            rate: 30,
            tickets: 15_000,
            gross: 1,
            profit: -1,
            fan: -29.9,
            fin: -100,
            city: 1,
            zone: "loss",
          },
        ]}
      />,
    );
    expect(screen.getAllByText("원금 손실")).toHaveLength(1);
    expect(screen.getByText("−29.9%")).toBeTruthy();
  });
});

describe("FestivalReturnCard", () => {
  it("환원액 · 식 · 다음 회차 우선 청약권(수익 아님)", () => {
    const { container } = render(
      <FestivalReturnCard
        amount={213_540_000}
        parts={[
          { label: "로열티", amount: 102_000_000 },
          { label: "초과이익 기금", amount: 111_540_000 },
        ]}
        target="2028 Baseline 재원"
        nextRound={{ code: "BRF-28" }}
      />,
    );
    const text = container.textContent ?? "";
    expect(text).toContain("내가 키운 내년 축제");
    expect(text).toContain("부산 축제기금 환원");
    expect(text).toContain("2028 Baseline 재원");
    expect(text).toContain("BRF-28");
    expect(text).toContain("수익 · 혜택이 아닙니다");
  });
});

describe("FinancialStatement", () => {
  it("괄호 음수 · 낭독기 마이너스 · 값 없음 — · 가상 고지는 지울 수 없다", () => {
    const { container } = render(
      <FinancialStatement
        title="추정 손익"
        columns={[{ key: "a", label: "85%" }]}
        rows={[
          { label: "사업비", values: [-2_432] },
          { label: "성과보수", values: [null] },
          { label: "합계", kind: "grand-total", values: [745] },
        ]}
        virtualNotice=""
      />,
    );
    const text = container.textContent ?? "";
    expect(text).toContain("(2,432)");
    expect(text).toContain("마이너스 2,432");
    expect(text).toContain("—");
    expect(text).toContain("(단위: 백만 원)");
    expect(screen.getByText(FINANCIAL_VIRTUAL_TEXT)).toBeTruthy();
    expect(screen.getAllByRole("rowheader")).toHaveLength(3);
  });
  it("divisor — 원 단위를 백만 원으로 표시만 나눈다", () => {
    const { container } = render(
      <FinancialStatement
        title="조달"
        columns={[{ key: "a", label: "금액" }]}
        rows={[{ label: "관객", values: [1_600_000_000] }]}
        divisor={1_000_000}
      />,
    );
    expect(container.textContent).toContain("1,600");
  });
});

describe("행사 이미지 · 예시 표시", () => {
  it("이미지 아래 출처 문구, 못 불러오면 같은 자리 표시(출처 없음)", () => {
    const { container } = render(
      <EventCover
        scene="festival"
        initials="BRF-27"
        size="hero"
        image={{
          src: "/x.webp",
          alt: "강변 무대(예시 이미지 · AI 생성)",
          credit: "예시 이미지 · AI 생성",
        }}
      />,
    );
    const img = screen.getByRole("img", { name: "강변 무대(예시 이미지 · AI 생성)" });
    expect(screen.getByText("예시 이미지 · AI 생성")).toBeTruthy();
    fireEvent.error(img);
    expect(screen.queryByText("예시 이미지 · AI 생성")).toBeNull();
    expect(container.querySelector(".aspect-video")).toBeTruthy();
  });
  it("FlagBadge example · ZoneBadge tranche · RiskSummary tranche 낱말", () => {
    const { container } = render(
      <>
        <FlagBadge kind="example" />
        <ZoneBadge structure="tranche" zone="loss" />
        <RiskSummary
          structure="tranche"
          state="disclosed"
          breakEven={65.1}
          lossStart={42.8}
          subordinated={832_000_000}
        />
      </>,
    );
    const text = container.textContent ?? "";
    expect(text).toContain(EXAMPLE_EVENT_TEXT);
    expect(text).toContain("관객 원금 손실 구간");
    expect(text).toContain("업그레이드권 판매율이 42.8%");
    expect(text).toContain("관객 원금");
    expect(text).toContain("금융사 후순위 출자");
  });
});

describe("프런트 연결 뒤 더한 것", () => {
  it("DdayBadge preparing '준비 중' · 서버 phase.code 바꾸기 · open 만 채움", () => {
    const { container } = render(
      <>
        <DdayBadge phase={recruitPhaseFromCode("preparing")} />
        <DdayBadge phase={recruitPhaseFromCode("recruiting")} daysLeft={12} />
        <DdayBadge phase={recruitPhaseFromCode("closed")} daysLeft={3} />
        <DdayBadge phase="upcoming" label="오픈 예정(가상)" />
      </>,
    );
    const text = container.textContent ?? "";
    expect(text).toContain("준비 중");
    expect(text).toContain("모집중 D-12");
    expect(text).toContain("종료");
    expect(text).not.toContain("종료 D-3");
    expect(text).toContain("오픈 예정(가상)");
    expect(recruitPhaseFromCode("opening_soon")).toBe("upcoming");
    expect(recruitPhaseFromCode("모르는 값")).toBe("upcoming");
    expect(container.querySelectorAll(".bg-accent-fill")).toHaveLength(1);
  });

  it("EventCover fallbackSrc → <picture> webp source + jpg img", () => {
    const { container } = render(
      <EventCover
        scene="festival"
        initials="BRF-27"
        image={{
          src: "/media/events/brf-27/card.webp",
          fallbackSrc: "/media/events/brf-27/card.jpg",
          alt: "강변 무대(예시 이미지 · AI 생성)",
          credit: "예시 이미지 · AI 생성",
        }}
      />,
    );
    const source = container.querySelector("picture source");
    expect(source?.getAttribute("type")).toBe("image/webp");
    expect(source?.getAttribute("srcset")).toBe("/media/events/brf-27/card.webp");
    expect(container.querySelector("picture img")?.getAttribute("src")).toBe(
      "/media/events/brf-27/card.jpg",
    );
  });

  it("FinancialStatement items — 항목 · 값 표, 단위는 기본 숨김 · 가상 고지는 남음", () => {
    const { container } = render(
      <FinancialStatement
        title="발행인 개요"
        items={[
          { label: "회사명", value: "삼락글로벌스테이지 유한회사(가상)" },
          { label: "형태", value: "유한회사 · SPC" },
        ]}
      />,
    );
    const text = container.textContent ?? "";
    expect(text).not.toContain("(단위:");
    expect(screen.getAllByRole("rowheader")).toHaveLength(2);
    expect(text).toContain(FINANCIAL_VIRTUAL_TEXT);
  });

  it("FinancialStatement unit={false} 는 숫자 표에서도 단위를 숨긴다", () => {
    const { container } = render(
      <FinancialStatement
        title="조달"
        unit={false}
        columns={[{ key: "a", label: "금액" }]}
        rows={[{ label: "관객", values: [1_600] }]}
      />,
    );
    expect(container.textContent).not.toContain("(단위:");
  });
});
