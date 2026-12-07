import {
  AppHeader,
  BaselineUpside,
  Button,
  Card,
  CardHeader,
  DataNotice,
  FlagBadge,
  formatPercent,
  formatSignedPercent,
  IssueGateCard,
  NetworkTag,
  SellThroughRiskBar,
  SensitivityTable,
  Sidebar,
  Slider,
  StatTile,
  TrancheBar,
  TrancheCard,
  WaterfallBar,
  Wordmark,
} from "@bustar/ui";
import { ArrowRight, FileSearch } from "lucide-react";
import { useState } from "react";
import { brf27, sensitivity, tranches, waterfall50, waterfall85 } from "../data/brf27";
import { layers } from "../gallery/ComponentsStructure";

const sidebarGroups = [
  {
    label: "ISSUE",
    items: [
      { id: "register", label: "행사 등록", status: "done" as const },
      { id: "score", label: "STAR Score", step: 1, status: "done" as const },
      { id: "structure", label: "구조 설계", step: 2 },
      { id: "filing", label: "증권신고서", step: 3 },
      { id: "ad", label: "광고 심사", step: 4 },
      { id: "approve", label: "승인 · 제출", step: 5 },
    ],
  },
];

/** 판매율 구간 — 예시 화면용(앱에서는 백엔드 zone) */
function zoneOf(rate: number) {
  if (rate < brf27.lossStart) return "loss" as const;
  if (rate < brf27.breakEven) return "absorbed" as const;
  return "profit" as const;
}

/** 슬라이더 값에 가장 가까운 민감도 줄(예시 — 앱에서는 백엔드가 다시 계산한 값) */
function nearestRow(rate: number) {
  return sensitivity.reduce((a, b) => (Math.abs(b.rate - rate) < Math.abs(a.rate - rate) ? b : a));
}

/** 발행 콘솔 · ② 구조 설계 — design.md 12.17 의 예시(덱 v7 07~12장) */
export function ConsoleStructure() {
  const [rate, setRate] = useState(85);
  const row = nearestRow(rate);
  const zone = zoneOf(rate);
  return (
    <div className="flex h-dvh bg-bg">
      <Sidebar
        groups={sidebarGroups}
        value="structure"
        label="발행 콘솔 메뉴"
        header={
          <div className="flex flex-col">
            <Wordmark size="sm" />
            <span className="text-2xs text-fg-muted">Issuer Console</span>
          </div>
        }
        footer={
          <div className="flex flex-col gap-1 text-xs">
            <span className="font-semibold text-fg">기획사 A (가상) · Maker</span>
            <span className="text-fg-muted">데모 계정</span>
          </div>
        }
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <AppHeader
          variant="console"
          title="② 구조 설계"
          subtitle={`${brf27.code} · ${brf27.title} · 글로벌 스테이지`}
          actions={
            <>
              <FlagBadge kind="example" />
              <FlagBadge kind="virtual" />
              <Button variant="ghost" size="sm" iconStart={<FileSearch />}>
                가정 보기
              </Button>
              <Button size="sm" iconEnd={<ArrowRight />}>
                증권신고서로
              </Button>
            </>
          }
        />
        <main className="flex-1 overflow-y-auto">
          <div className="mx-auto grid max-w-content grid-cols-12 gap-5 p-6">
            <Card className="col-span-12" padding="lg">
              <CardHeader
                eyebrow="BASELINE · UPSIDE"
                title="두 층 — 이 증권은 Upside 층만 삽니다"
                level={2}
              />
              <BaselineUpside {...layers} />
            </Card>

            <div className="col-span-12 flex flex-col gap-5 xl:col-span-7">
              <Card padding="lg">
                <CardHeader eyebrow="TRANCHE" title="조달 · 트랜치" level={2} />
                <TrancheBar tranches={tranches} total={brf27.cost} />
                <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
                  <TrancheCard
                    tranche="fan"
                    amount={1_600_000_000}
                    target={15}
                    detail="1만 원 × 16만 주 · 체인 위 토큰"
                    record={<NetworkTag />}
                  />
                  <TrancheCard
                    tranche="fin"
                    amount={832_000_000}
                    target={25}
                    detail="금융사 A(가상) · 체인 밖"
                    record={<FlagBadge kind="mock" label="계좌부 · 신탁 모의 연동" />}
                  />
                </div>
              </Card>
              <Card padding="lg">
                <CardHeader eyebrow="WATERFALL" title="회수재원 배분" level={2} />
                <div className="flex flex-col gap-8">
                  <WaterfallBar
                    title="판매율 85% · 회수재원 31.8억은 어디로 가는가"
                    revenue={brf27.base.revenue}
                    cost={brf27.cost}
                    segments={waterfall85}
                    extras={[
                      { label: "부산시 로열티(총판매의 3%, 별도)", amount: brf27.base.royalty },
                    ]}
                    meta={<FlagBadge kind="virtual" label="설명용 가정" />}
                  />
                  <WaterfallBar
                    title="판매율 50% · 회수재원 18.7억 — 금융사가 손실 흡수"
                    revenue={1_869_200_000}
                    cost={brf27.cost}
                    segments={waterfall50}
                    shortfall={562_800_000}
                    extras={[{ label: "부산시 로열티(총판매의 3%, 별도)", amount: 60_000_000 }]}
                  />
                </div>
              </Card>
            </div>

            <div className="col-span-12 flex flex-col gap-5 xl:col-span-5">
              <Card padding="lg">
                <CardHeader eyebrow="RISK" title="판매율 · 위험 구간" level={2} />
                <Slider
                  label="업그레이드권 판매율"
                  value={rate}
                  onValueChange={setRate}
                  min={30}
                  max={100}
                  getValueText={(v) => `${v}%`}
                />
                <SellThroughRiskBar
                  className="mt-4"
                  current={rate}
                  zone={zone}
                  lossStart={brf27.lossStart}
                  breakEven={brf27.breakEven}
                />
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <StatTile
                    label="손익분기"
                    value={formatPercent(brf27.breakEven).slice(0, -1)}
                    unit="%"
                    tone="risk"
                  />
                  <StatTile
                    label="관객 손실 시작"
                    value={formatPercent(brf27.lossStart).slice(0, -1)}
                    unit="% 미만"
                    tone="risk"
                    sub="금융사 후순위 8.3억 원 소진 뒤"
                  />
                  <StatTile
                    label="관객 수익률"
                    value={formatSignedPercent(row.fan).slice(0, -1)}
                    unit="%"
                    sub={`판매율 ${row.rate}% · 1회차 정산 기준`}
                  />
                  <StatTile
                    label="금융사 수익률"
                    value={formatSignedPercent(row.fin).slice(0, -1)}
                    unit="%"
                    sub={`판매율 ${row.rate}% · 1회차 정산 기준`}
                  />
                </div>
              </Card>
              <Card padding="lg">
                <CardHeader
                  eyebrow="STAR SCORE"
                  title="발행 게이트 — 이 라인업이면 증권이 되는가"
                  level={2}
                />
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <IssueGateCard
                    verdict="pass"
                    breakEven={brf27.breakEven}
                    scenario="기본"
                    assumptions={brf27.baseAssumptions}
                  />
                  <IssueGateCard
                    verdict="fail"
                    breakEven={brf27.conservative.breakEven}
                    scenario="보수"
                    assumptions={brf27.conservative.assumptions}
                  />
                </div>
                <p className="m-0 mt-3 text-xs text-fg-body">
                  숫자가 안 맞으면 발행하지 않습니다 — 보수 시나리오는 구조 보완 항목을 먼저 봅니다.
                </p>
              </Card>
            </div>

            <Card className="col-span-12" padding="lg">
              <CardHeader eyebrow="SENSITIVITY" title="판매율 민감도" level={2} />
              <SensitivityTable rows={sensitivity} captionHidden />
            </Card>

            <div className="col-span-12">
              <DataNotice
                variant="inline"
                items={["화면 예시", "가상 데이터", "설명용 가정", "개런티는 비공개 추정치"]}
              />
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
