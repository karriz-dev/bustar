import {
  BaselineUpside,
  type BaselineUpsideProps,
  Card,
  CardHeader,
  EventCard,
  EventCover,
  FestivalReturnCard,
  FinancialStatement,
  FlagBadge,
  IssueGateCard,
  NetworkTag,
  NextRoundRight,
  RiskSummary,
  SceneBadge,
  SellThroughRiskBar,
  SensitivityTable,
  TrancheBar,
  TrancheCard,
  WaterfallBar,
  ZoneBadge,
} from "@bustar/ui";
import {
  balanceColumns,
  balanceNotes,
  balanceRows,
  biff27,
  brf27,
  brf27Images,
  fundingColumns,
  fundingRows,
  incomeColumns,
  incomeNotes,
  incomeRows,
  issuer,
  sensitivity,
  tranches,
  useColumns,
  useRows,
  waterfall50,
  waterfall85,
} from "../data/brf27";
import { Demo, Label, Row, Section } from "./Demo";

export const layers: Pick<BaselineUpsideProps, "upside" | "baseline"> = {
  upside: {
    what: [
      "글로벌 스테이지(가상) · 헤드라이너 2팀 · 서브 2팀",
      "확장 존(가상) — 로컬 F&B · 한정 MD",
      "해외 마케팅 · 공연 취소보험",
    ],
    summary: "글로벌 스테이지(가상, 토 · 일) · 헤드라이너 2팀 · 확장 존(로컬 F&B · 한정 MD)",
    funding: [
      { label: "관객 선순위 16억 원(1만 원 × 16만 주)", tone: "fan" },
      { label: "금융사 후순위 8.3억 원(금융사 A, 가상)", tone: "fin" },
    ],
  },
  baseline: {
    what: [
      "메인 스테이지 · 기존 무대 · 기본 라인업",
      "무료 프로그램 · 시민 행사",
      "장소 · 안전 · 교통",
    ],
    summary: "메인 스테이지 · 기존 무대 · 무료 프로그램 · 장소 · 안전",
    funding: [
      { label: "시비 · 국비 예산", tone: "city" },
      { label: "협찬 · 기본 입장권 매출", tone: "neutral" },
    ],
  },
};

const brfCard = (
  <EventCard
    scene="festival"
    place="삼락"
    title={brf27.title}
    subtitle={brf27.subtitle}
    initials="BRF"
    code={brf27.code}
    image={brf27Images.card}
    example
    phase="open"
    daysLeft={brf27.daysLeft}
    facts={[
      { label: "모집", value: "16억 원" },
      { label: "1주", value: "1만 원" },
      { label: "청산", value: brf27.liquidation },
    ]}
    progress={{ label: "모집률(가상)", value: brf27.recruitRate }}
  />
);

export function ComponentsStructure() {
  return (
    <Section
      id="c-structure"
      title="상품 구조 (덱 v7)"
      lead="Baseline · Upside 두 층, 관객 선순위 · 금융사 후순위, 워터폴, 판매율 위험 막대, 발행 게이트, 민감도, 내년 축제 환원, 행사 이미지, 신고서 재무 표 — design.md 1.1 · 3.8 · 7.8 · 7.9 · 12.17 · 12.18. 숫자는 BRF-27 덱 v7 기본 시나리오(판매율 85%)의 가상 값, 일정 · 이름은 docs/research/brf/demo-data.md. 컴포넌트는 계산하지 않는다 — 백엔드가 준 값을 그린다."
    >
      <Demo
        id="c-baseline-upside"
        title="BaselineUpside — 두 층 그림"
        note="위 UPSIDE(투자 · 스케일 = 수익화) · 가운데 순환 · 아래 BASELINE(예산 · 뼈대 = 하방 방어). full = 콘솔 · 신고서, compact = 종목 페이지"
        wide
        code={`<BaselineUpside
  upside={{ what: ["글로벌 스테이지(가상) · 헤드라이너 2팀 · 서브 2팀", …],
            funding: [{ label: "관객 선순위 16억 원", tone: "fan" },
                      { label: "금융사 후순위 8.3억 원", tone: "fin" }] }}
  baseline={{ what: ["메인 스테이지 · 기존 무대 · 기본 라인업", …],
              funding: [{ label: "시비 · 국비 예산", tone: "city" },
                        { label: "협찬 · 기본 입장권 매출" }] }}
/>
<BaselineUpside variant="compact" upside={…} baseline={…} />`}
      >
        <div className="flex flex-col gap-6">
          <BaselineUpside {...layers} />
          <div className="max-w-app">
            <Label>compact · 종목 페이지(390 폭)</Label>
            <BaselineUpside {...layers} variant="compact" />
          </div>
        </div>
      </Demo>

      <Demo
        id="c-tranche"
        title="TrancheBar · TrancheCard — 관객 선순위 · 금융사 후순위"
        note="막대 조각 = 금액 비율(그림), 이름 · 금액 · 목표는 글자. 보증 아님 문구는 지울 수 없다"
        code={`<TrancheBar total={2_432_000_000} meta={<FlagBadge kind="virtual" />}
  tranches={[{ key: "fan", amount: 1_600_000_000, note: "1만 원 × 16만 주 · 목표 15%" },
             { key: "fin", amount: 832_000_000, note: "금융사 A(가상) · 목표 25%" }]} />
<TrancheCard tranche="fan" amount={1_600_000_000} target={15}
  detail="1만 원 × 16만 주" record={<NetworkTag />} />
<TrancheCard tranche="fin" amount={832_000_000} target={25}
  record={<FlagBadge kind="mock" label="계좌부 · 신탁 모의 연동" />} />`}
      >
        <div className="flex flex-col gap-5">
          <TrancheBar tranches={tranches} total={brf27.cost} meta={<FlagBadge kind="virtual" />} />
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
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
        </div>
      </Demo>

      <Demo
        id="c-waterfall"
        title="WaterfallBar — 회수재원 배분"
        note="조각 여섯(배분 순서) + 미회수 손실 빗금 + 사업비 점선. 금액은 fg 글자, 색 = 누구 몫"
        wide
        code={`<WaterfallBar revenue={3_177_650_000} cost={2_432_000_000}
  segments={[{ key: "fan-principal", amount: 1_600_000_000 }, …,
             { key: "city-fund", amount: 111_540_000 }]}
  extras={[{ label: "부산시 로열티(총판매의 3%, 별도)", amount: 102_000_000 }]}
  meta={<FlagBadge kind="virtual" label="설명용 가정" />} />
<WaterfallBar revenue={1_869_200_000} cost={2_432_000_000}
  segments={…} shortfall={562_800_000} />`}
      >
        <div className="grid grid-cols-1 gap-8 xl:grid-cols-2">
          <div>
            <Label>판매율 85% · 기본 시나리오</Label>
            <WaterfallBar
              revenue={brf27.base.revenue}
              cost={brf27.cost}
              segments={waterfall85}
              extras={[{ label: "부산시 로열티(총판매의 3%, 별도)", amount: brf27.base.royalty }]}
              meta={<FlagBadge kind="virtual" label="설명용 가정" />}
            />
          </div>
          <div>
            <Label>판매율 50% · 금융사 흡수 구간</Label>
            <WaterfallBar
              revenue={1_869_200_000}
              cost={brf27.cost}
              segments={waterfall50}
              shortfall={562_800_000}
              extras={[{ label: "부산시 로열티(총판매의 3%, 별도)", amount: 60_000_000 }]}
              meta={<FlagBadge kind="virtual" label="설명용 가정" />}
            />
          </div>
        </div>
      </Demo>

      <Demo
        id="c-riskbar"
        title="SellThroughRiskBar — 판매율 위험 막대"
        note="구간 셋(관객 원금 손실 · 금융사 흡수 · 이익 분배) + 기준선 둘 + 지금 판매율. zone 은 백엔드 값"
        code={`<SellThroughRiskBar lossStart={42.8} breakEven={65.1}
  current={null} meta={<FlagBadge kind="mock" label="예매처 A · 모의 연동" />}
  footnote="판매 시작(D-30 · 09.01) 뒤 일 1회 공시" />
<SellThroughRiskBar lossStart={42.8} breakEven={65.1}
  current={85} zone="profit" />
<SellThroughRiskBar withheld size="sm" />   // 승인 전(D-24)`}
      >
        <div className="flex flex-col gap-6">
          <SellThroughRiskBar
            lossStart={brf27.lossStart}
            breakEven={brf27.breakEven}
            current={null}
            meta={<FlagBadge kind="mock" label="예매처 A · 모의 연동" />}
            footnote="판매 시작(D-30 · 09.01) 뒤 일 1회 공시"
          />
          <SellThroughRiskBar
            lossStart={brf27.lossStart}
            breakEven={brf27.breakEven}
            current={85}
            zone="profit"
          />
          <SellThroughRiskBar
            lossStart={brf27.lossStart}
            breakEven={brf27.breakEven}
            current={50}
            zone="absorbed"
          />
          <SellThroughRiskBar
            lossStart={brf27.lossStart}
            breakEven={brf27.breakEven}
            current={38}
            zone="loss"
            size="sm"
          />
          <div className="max-w-app">
            <Label>승인 전 — withheld(D-24)</Label>
            <SellThroughRiskBar withheld size="sm" />
          </div>
        </div>
      </Demo>

      <Demo
        id="c-gate"
        title="IssueGateCard — 발행 게이트(콘솔 전용, D-25)"
        note="이 라인업이면 증권이 되는가. 발행하지 않음도 같은 크기로"
        code={`<IssueGateCard verdict="pass" breakEven={65.1} scenario="기본"
  lossStart={42.8} assumptions="개런티 5억 / 2억 · 가격 8만 원 · 관객 16억" />
<IssueGateCard verdict="fail" breakEven={91.1} scenario="보수"
  assumptions="개런티 7억 / 2.5억 · 가격 7만 원 · 관객 20억" />`}
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <IssueGateCard
            verdict="pass"
            breakEven={brf27.breakEven}
            scenario="기본"
            lossStart={brf27.lossStart}
            assumptions={brf27.baseAssumptions}
          />
          <IssueGateCard
            verdict="fail"
            breakEven={brf27.conservative.breakEven}
            scenario="보수"
            assumptions={brf27.conservative.assumptions}
          />
        </div>
      </Demo>

      <Demo
        id="c-sensitivity"
        title="SensitivityTable — 판매율 민감도"
        note="손익은 부호로. 관객 원금 손실 줄만 위험 배지 — 금융사 −100% 는 숫자 그대로. 현재 · 기본 줄 강조"
        wide
        code={`<SensitivityTable rows={[
  { rate: 85, tags: ["current", "base"], tickets: 42_500, gross: 3_400_000_000,
    profit: 745_650_000, fan: 18.5, fin: 31.7, city: 213_540_000, zone: "profit" },
  { rate: 30, tickets: 15_000, …, fan: -29.9, fin: -100, zone: "loss" }, …]} />`}
      >
        <SensitivityTable rows={sensitivity} />
      </Demo>

      <Demo
        id="c-return"
        title="FestivalReturnCard · NextRoundRight — 정산이 내년 축제로"
        note="환원액 = 로열티 + 초과이익 기금 → 다음 해 Baseline. 금액은 fg, 초록은 기금 점에만. 우선 청약권은 수익 · 혜택이 아님"
        code={`<FestivalReturnCard amount={213_540_000}
  parts={[{ label: "로열티", amount: 102_000_000 },
          { label: "초과이익 기금", amount: 111_540_000 }]}
  target="2028 Baseline 재원"
  basis="판매율 85% 가정 · 2027.11.17 정산 기준"
  meta={<FlagBadge kind="virtual" />}
  nextRound={{ code: "BRF-28", status: "holder" }} />`}
      >
        <div className="flex max-w-app flex-col gap-4">
          <FestivalReturnCard
            amount={brf27.base.city}
            parts={[
              { label: "로열티", amount: brf27.base.royalty },
              { label: "초과이익 기금", amount: brf27.base.fund },
            ]}
            target="2028 Baseline 재원"
            basis="판매율 85% 가정 · 2027.11.17 정산 기준"
            meta={<FlagBadge kind="virtual" />}
            nextRound={{ code: "BRF-28", status: "holder" }}
          />
          <Card>
            <NextRoundRight code="BRF-28" status="none" />
          </Card>
        </div>
      </Demo>

      <Demo
        id="c-event-image"
        title="EventCover image · EventCard — 행사 이미지(7.9)"
        note="카드 4:3 · 히어로 16:9, 출처 문구는 이미지 바로 아래. 못 불러오면 같은 비율 자리 표시(출처 없음)"
        wide
        code={`<EventCover size="hero" scene="festival" initials="BRF-27"
  image={{ src: "/media/events/brf-27/hero.webp",
           alt: "해 질 녘 강변 야외 무대의 분홍 조명과 … (예시 이미지 · AI 생성)",
           credit: "예시 이미지 · AI 생성" }}
  topLeft={<SceneBadge scene="festival" place="삼락" />} />
<EventCard scene="festival" title="부산국제록페스티벌 2027"
  subtitle="글로벌 스테이지 · 관객 선순위" code="BRF-27" initials="BRF"
  image={{ src: "/media/events/brf-27/card.webp", alt: "…", credit: "예시 이미지 · AI 생성" }}
  example phase="open" daysLeft={12}
  facts={[{ label: "모집", value: "16억 원" }, { label: "1주", value: "1만 원" },
          { label: "청산", value: "2027.12" }]} />`}
      >
        <div className="flex flex-col gap-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div>
              <Label>hero 16:9 · 이미지</Label>
              <EventCover
                size="hero"
                scene="festival"
                initials={brf27.code}
                image={brf27Images.hero}
                topLeft={<SceneBadge scene="festival" place="삼락" />}
              />
            </div>
            <div>
              <Label>hero 16:9 · 못 불러옴 → 자리 표시</Label>
              <EventCover
                size="hero"
                scene="festival"
                initials={brf27.code}
                image={{ ...brf27Images.hero, src: "/media/events/brf-27/없는-파일.webp" }}
                topLeft={<SceneBadge scene="festival" place="삼락" />}
              />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <div>
              <Label>홈 카드 · BRF-27(예시 · 이미지)</Label>
              {brfCard}
            </div>
            <div>
              <Label>홈 카드 · BRF-27 준비 중(D-41 — 리셋 기본값, 승인 전)</Label>
              <EventCard
                scene="festival"
                place="삼락"
                title={brf27.title}
                subtitle={brf27.subtitle}
                initials="BRF"
                code={brf27.code}
                image={brf27Images.card}
                example
                phase="preparing"
                facts={[
                  { label: "축제", value: "2027.10.01~03" },
                  { label: "장소", value: brf27.place },
                  { label: "상태", value: "신고서 준비 중" },
                ]}
              />
              <p className="m-0 mt-2 text-xs text-fg-body">
                모집 금액 · 위험 숫자는 증권신고서와 함께 공시합니다.
              </p>
            </div>
            <div>
              <Label>홈 카드 · BIFF-27(오픈 예정)</Label>
              <EventCard
                scene="stage"
                place="해운대"
                title={biff27.title}
                subtitle={biff27.subtitle}
                initials="BIFF"
                code={biff27.code}
                image={biff27.image}
                example
                phase="upcoming"
                facts={[
                  { label: "모집(예시)", value: "6억 원" },
                  { label: "1주", value: "1만 원" },
                  { label: "청산", value: biff27.liquidation },
                ]}
              />
            </div>
            <div>
              <Label>보조 자리 · 실제 사진(지난 축제)</Label>
              <Card>
                <CardHeader title="지난 축제" />
                <EventCover
                  scene="festival"
                  initials="2016"
                  image={brf27Images.past}
                  className="-mx-4"
                />
                <p className="m-0 mt-2 text-sm text-fg">2016 부산국제록페스티벌 · 삼락생태공원</p>
              </Card>
            </div>
          </div>
        </div>
      </Demo>

      <Demo
        id="c-risk-tranche"
        title="RiskSummary structure=&quot;tranche&quot; · ZoneBadge · FlagBadge example"
        note="v7 낱말 — 업그레이드권 판매율 · 금융사 후순위 출자 · 관객 원금"
        code={`<RiskSummary structure="tranche" state="disclosed"
  breakEven={65.1} lossStart={42.8} subordinated={832_000_000} />
<ZoneBadge structure="tranche" zone="absorbed" />
<FlagBadge kind="example" />   // "예시 · 주최 측과 협의된 상품 아님"`}
      >
        <div className="flex flex-col gap-5">
          <div className="max-w-app">
            <RiskSummary
              structure="tranche"
              state="disclosed"
              breakEven={brf27.breakEven}
              lossStart={brf27.lossStart}
              subordinated={brf27.junior}
            />
          </div>
          <Row>
            <ZoneBadge structure="tranche" zone="profit" />
            <ZoneBadge structure="tranche" zone="absorbed" />
            <ZoneBadge structure="tranche" zone="loss" />
          </Row>
          <Row>
            <FlagBadge kind="example" />
            <FlagBadge kind="virtual" />
          </Row>
        </div>
      </Demo>

      <Demo
        id="c-financial"
        title="FinancialStatement — 신고서 재무 표(D-38)"
        note="(단위: 백만 원) · 괄호 음수 · 소계 · 합계 · 두 줄 밑선 · 가상 표시(지울 수 없음). 아래는 인쇄와 같은 라이트 토큰"
        wide
        code={`<FinancialStatement title="재무상태표"
  subtitle="제1기 2027.06.30 현재 · 삼락글로벌스테이지 유한회사(가상)"
  columns={[{ key: "p1", label: "제1기", sub: "2027.06.30 현재" }]}
  rows={[{ label: "자산", kind: "section" },
         { label: "신탁예치금", indent: 2, note: "주1", values: [2_272] }, …,
         { label: "결손금", indent: 1, values: [-40] },
         { label: "부채와 자본 총계", kind: "grand-total", values: [2_432] }]}
  notes={["주1) 청약금 · 출자금은 독립 신탁(신탁사 A, 가상)에 …"]} />`}
      >
        <div data-theme="light" className="rounded-md bg-bg p-6 text-fg">
          <div className="mx-auto flex max-w-3xl flex-col gap-10">
            <FinancialStatement
              title="발행인 개요"
              subtitle="2027.06.30 현재"
              items={issuer.map(([label, value]) => ({ label, value }))}
            />
            <FinancialStatement
              title="재무상태표"
              subtitle="제1기 2027.06.30 현재 · 삼락글로벌스테이지 유한회사(가상)"
              columns={balanceColumns}
              rows={balanceRows}
              notes={balanceNotes}
            />
            <FinancialStatement
              title="추정 손익"
              subtitle="2027 회차(축제 2027.10.01~10.03 · 정산 2027.11.17) · 시나리오별"
              columns={incomeColumns}
              rows={incomeRows}
              notes={incomeNotes}
            />
            <FinancialStatement
              title="사업비 집행 계획"
              subtitle="청약금 · 출자금의 쓰임"
              columns={useColumns}
              rows={useRows}
            />
            <div className="flex flex-col gap-4">
              <TrancheBar tranches={tranches} total={brf27.cost} title="자금 조달 구조" />
              <FinancialStatement title="자금 조달" columns={fundingColumns} rows={fundingRows} />
            </div>
          </div>
        </div>
      </Demo>
    </Section>
  );
}

export { brfCard };
