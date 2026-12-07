import {
  Alert,
  Badge,
  Button,
  DataNotice,
  DdayBadge,
  FlagBadge,
  ProgressBar,
  RiskSummary,
  SceneBadge,
  SellThroughChart,
  Slider,
  StatTile,
  ZoneBadge,
} from "@bustar/ui";
import { AlertOctagon, AlertTriangle, CheckCircle2, Clock } from "lucide-react";
import { useState } from "react";
import { salesSeries } from "../data/wave27";
import { Demo, Label, Row, Section } from "./Demo";

const markers = [
  { value: 37.5, label: "원금 손실 시작", tone: "danger" as const, valueLabel: "37.5% 미만" },
  { value: 65.3, label: "손익분기", tone: "warning" as const },
];

export function ComponentsDisplay() {
  const [rate, setRate] = useState(85);
  const zone =
    rate < 37.5
      ? { t: "원금 손실 구간", tone: "danger" as const }
      : rate < 65.3
        ? { t: "후순위 흡수 구간 · 이익 없음", tone: "warning" as const }
        : { t: "이익 분배 구간", tone: "neutral" as const };
  return (
    <Section
      id="c-display"
      title="컴포넌트 · 표시 · 규제"
      lead="design.md 7.2 · 9. 상태는 색 + 아이콘 + 글자, 규제 표시는 흐리게 하지 않는다."
    >
      <Demo
        id="c-badge"
        title="Badge · SceneBadge · DdayBadge · FlagBadge"
        code={`<Badge tone="success" icon={<CheckCircle2 />}>승인</Badge>
<SceneBadge scene="festival" place="광안리" />
<DdayBadge phase="open" daysLeft={12} />
<DdayBadge phase={recruitPhaseFromCode(festival.phase.code)} />  // preparing → "준비 중"
<FlagBadge kind="virtual" />  <FlagBadge kind="mock" />  <FlagBadge kind="ai-draft" />
<FlagBadge kind="cached" />   <FlagBadge kind="fallback" />  <FlagBadge kind="pre-executed" />

// STAR Agent agent.source → live: ai-draft · cache: ai-draft + cached · fallback: fallback 하나
<FlagBadge kind="fallback" label="규칙 문장" />`}
      >
        <div className="flex flex-col gap-4">
          <div>
            <Label>상태 — 아이콘 필수</Label>
            <Row>
              <Badge tone="success" icon={<CheckCircle2 />}>
                승인
              </Badge>
              <Badge tone="warning" icon={<Clock />}>
                Checker 대기
              </Badge>
              <Badge tone="danger" icon={<AlertOctagon />}>
                원금 손실
              </Badge>
              <Badge tone="accent">조건부추진</Badge>
              <Badge tone="neutral">1차 발행</Badge>
              <Badge tone="warning" icon={<AlertTriangle />} size="md">
                확인필요
              </Badge>
            </Row>
          </div>
          <div>
            <Label>3 Scenes · 모집 단계</Label>
            <Row>
              <SceneBadge scene="festival" place="광안리" />
              <SceneBadge scene="stage" />
              <SceneBadge scene="popup" place="영도" />
              <DdayBadge phase="open" daysLeft={12} />
              <DdayBadge phase="open" daysLeft={0} />
              <DdayBadge phase="upcoming" />
              <DdayBadge phase="closed" />
              <DdayBadge phase="preparing" />
              <DdayBadge phase="subscription-soon" />
              <DdayBadge phase="operating" />
              <DdayBadge phase="settled" />
              <DdayBadge phase="ended" />
            </Row>
          </div>
          <div>
            <Label>가상 · 대체 경로 표시 — 지우거나 흐리게 하지 않는다</Label>
            <Row>
              <FlagBadge kind="virtual" />
              <FlagBadge kind="mock" />
              <FlagBadge kind="mock" label="DART 제출 · 모의 연동" />
              <FlagBadge kind="ai-draft" />
              <FlagBadge kind="cached" />
              <FlagBadge kind="fallback" />
              <FlagBadge kind="pre-executed" />
            </Row>
            <Label>STAR Agent 출처(agent.source) — live · cache · fallback</Label>
            <Row>
              <span className="inline-flex items-center gap-1.5 text-xs text-fg-muted">
                <FlagBadge kind="ai-draft" /> live
              </span>
              <span className="inline-flex items-center gap-1.5 text-xs text-fg-muted">
                <FlagBadge kind="ai-draft" />
                <FlagBadge kind="cached" /> cache
              </span>
              <span className="inline-flex items-center gap-1.5 text-xs text-fg-muted">
                <FlagBadge kind="fallback" label="대체 응답 · 규칙 문장" /> fallback — 규칙 기반
                대체 응답 — AI 응답 시간 초과
              </span>
            </Row>
          </div>
        </div>
      </Demo>

      <Demo
        id="c-stat"
        title="StatTile"
        note="위험 칸도 같은 크기 — tone='risk' 는 아이콘 + 테두리 + 진한 라벨 · withheld = 공시 전(D-24)"
        code={`<StatTile label="손익분기 판매율" value="65.3" unit="%" sub="이 아래면 이익 분배 없음" />
<StatTile label="원금 손실 시작" value="37.5" unit="% 미만" sub="후순위 2억 원 소진 뒤" tone="risk" />
// 공시 전(승인 전 종목) — 값 자리에 "증권신고서와 함께 공시", risk 모양은 그대로
<StatTile label="원금 손실 시작" withheld sub="후순위 소진 뒤 원금 손실" tone="risk" />`}
      >
        <Label>공시 뒤</Label>
        <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
          <StatTile label="모집 금액" value="4억" unit="원" />
          <StatTile
            label="청약자"
            value="3,420"
            unit="명"
            sub="인당 11.7만 원"
            meta={<FlagBadge kind="virtual" />}
          />
          <StatTile label="손익분기 판매율" value="65.3" unit="%" sub="이 아래면 이익 분배 없음" />
          <StatTile
            label="원금 손실 시작"
            value="37.5"
            unit="% 미만"
            sub="후순위 2억 원 소진 뒤"
            tone="risk"
          />
        </div>
        <div className="mt-4">
          <Label>공시 전 — withheld (빈칸 · "—" 대신 이유를 글자로)</Label>
          <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
            <StatTile label="손익분기 판매율" withheld sub="이 아래면 이익 분배 없음" />
            <StatTile label="원금 손실 시작" withheld sub="후순위 소진 뒤 원금 손실" tone="risk" />
            <StatTile label="발행인 후순위 자기투자" withheld />
            <StatTile label="손익분기 판매율" size="lg" withheld />
          </div>
        </div>
      </Demo>

      <Demo
        id="c-risk"
        title="RiskSummary (위험 먼저 · D-24)"
        note="승인 전 · 뒤 칸 수와 순서가 같다 — 판단은 백엔드, 화면은 state 와 값만"
        code={`// 승인(⑤) 전 — 공개 종목 페이지
<RiskSummary state="pending" />

// 승인 뒤 — 값은 백엔드 keyFigures 그대로(%, 원)
<RiskSummary state="disclosed" breakEven={65.3} lossStart={37.5} subordinated={200_000_000} />`}
        wide
      >
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="max-w-app">
            <Label>state="pending" — 증권신고서 승인 전</Label>
            <RiskSummary state="pending" />
          </div>
          <div className="max-w-app">
            <Label>state="disclosed" — 승인 뒤 (WAVE-27)</Label>
            <RiskSummary
              state="disclosed"
              breakEven={65.3}
              lossStart={37.5}
              subordinated={200_000_000}
            />
          </div>
        </div>
      </Demo>

      <Demo
        id="c-progress"
        title="ProgressBar"
        note="막대는 그림, 값 · 기준선 이름은 글자"
        code={`<ProgressBar label="티켓 판매율" value={81.4} valueLabel="81.4%"
  meta={<FlagBadge kind="mock" label="예매처 · 모의 연동" />}
  markers={[
    { value: 37.5, label: "원금 손실 시작", tone: "danger", valueLabel: "37.5% 미만" },
    { value: 65.3, label: "손익분기", tone: "warning" },
  ]} />
<ProgressBar label="모집률" value={62} size="sm" tone="neutral" />

// 승인 전(D-24) — 기준선 · 범례 대신 한 줄
<ProgressBar label="티켓 판매율" value={81.4} markers={markers} markersWithheld />`}
      >
        <div className="flex max-w-xl flex-col gap-6">
          <ProgressBar
            label="티켓 판매율"
            value={81.4}
            valueLabel="81.4%"
            meta={<FlagBadge kind="mock" label="예매처 · 모의 연동" />}
            markers={markers}
          />
          <ProgressBar label="티켓 판매율" value={31} valueLabel="31%" markers={markers} />
          <ProgressBar label="모집률" value={62} valueLabel="62%" size="sm" tone="neutral" />
          <div>
            <Label>승인 전(D-24) — markersWithheld</Label>
            <ProgressBar
              label="티켓 판매율"
              value={81.4}
              valueLabel="81.4%"
              meta={<FlagBadge kind="mock" label="예매처 · 모의 연동" />}
              markers={markers}
              markersWithheld
            />
          </div>
        </div>
      </Demo>

      <Demo
        id="c-chart"
        title="SellThroughChart (S8 판매율 공시)"
        note="점 = 백엔드 가상 판매 배치 값(api.md §5.6 sales.history — 화면은 점을 만들지 않음) · 기준선은 선 + 이름 · 값 · 선 아래를 칠하지 않는다"
        surface="surface"
        code={`// 백엔드 판매율(Rate.pct)을 그대로 — 화면은 다시 계산 · 보간하지 않는다
<SellThroughChart
  points={sales.history.map((h) => ({ label: h.label, shortLabel: h.label.match(/((.+))$/)?.[1],
                                     value: h.sellThrough.pct }))}
  markers={[
    { value: 37.5, label: "원금 손실 시작", tone: "danger", valueLabel: "37.5% 미만" },
    { value: 65.3, label: "손익분기", tone: "warning" },
  ]}
  meta={<><FlagBadge kind="virtual" label="가상 예매 데이터" />
          <FlagBadge kind="mock" label="예매처 · 모의 연동" /></>}
  status={<ZoneBadge zone={sales.zone} />}   // profit · absorbed · loss → 이름 · 색 · 아이콘
  footnote={\`\${formatCount(sales.ticketsSold, "장")} / \${formatCount(sales.ticketCapacity, "장")} · 배치 \${sales.batchesDone}/\${sales.batchesTotal}\`} />

// 투자자 앱 · 승인 전(D-24) — 선 없이
<SellThroughChart size="sm" points={…} markersWithheld />`}
      >
        <div className="flex flex-col gap-8">
          <SellThroughChart
            points={salesSeries}
            markers={markers}
            meta={
              <>
                <FlagBadge kind="virtual" label="가상 예매 데이터" />
                <FlagBadge kind="mock" label="예매처 · 모의 연동" />
              </>
            }
            status={<ZoneBadge zone="profit" />}
            footnote="13,600장 / 16,000장 · 배치 4/4 — api.md §5.6 WAVE-27 일정"
          />
          <div className="grid gap-6 md:grid-cols-2">
            <div>
              <Label>size="sm" · 승인 전(markersWithheld)</Label>
              <SellThroughChart
                size="sm"
                points={salesSeries}
                markers={markers}
                markersWithheld
                meta={<FlagBadge kind="mock" label="예매처 · 모의 연동" />}
              />
            </div>
            <div>
              <Label>점 없음(가상 판매 배치 전)</Label>
              <SellThroughChart size="sm" points={[]} markers={markers} />
            </div>
          </div>
        </div>
      </Demo>

      <Demo
        id="c-slider"
        title="Slider (판매율)"
        note="브라우저 기본 range — 화살표 0.1 · Page 10 · Home · End"
        code={`<Slider label="티켓 판매율" value={rate} onValueChange={setRate} step={0.1}
  markers={markers}
  getValueText={(v) => \`\${v}%, \${zone(v)}\`}
  status={<Badge tone={tone}>{zone(rate)}</Badge>} />`}
      >
        <div className="max-w-xl">
          <Slider
            label="티켓 판매율"
            value={rate}
            onValueChange={setRate}
            step={0.1}
            format={(v) => `${Number.isInteger(v) ? v : v.toFixed(1)}%`}
            getValueText={(v) => `${v}%, ${zone.t}`}
            markers={markers}
            status={
              <Badge
                tone={zone.tone}
                size="md"
                {...(zone.tone === "danger" ? { icon: <AlertOctagon /> } : {})}
              >
                {zone.t}
              </Badge>
            }
          />
          <p className="m-0 mt-3 text-xs text-fg-muted">
            구간 글자는 예시 — 실제 구간 · 손익은 백엔드가 준다.
          </p>
        </div>
      </Demo>

      <Demo
        id="c-alert"
        title="Alert · DataNotice"
        note="regulatory = 원금 비보장 · 투자 위험. 제목 16px · 본문 14px 진한 글자"
        code={`<Alert variant="regulatory" title="원금이 보장되지 않습니다">
  <p>투자계약증권은 원금 보장 상품이 아닙니다. …</p>
</Alert>
<Alert variant="danger" title="점수를 불러오지 못했습니다" action={<Button size="sm">다시 시도</Button>} />
<DataNotice />`}
      >
        <div className="flex max-w-2xl flex-col gap-3">
          <Alert variant="regulatory" title="원금이 보장되지 않습니다">
            <p>
              투자계약증권은 원금 보장 상품이 아닙니다. 티켓 판매율이 37.5% 아래로 떨어지면 발행인
              후순위 2억 원이 모두 쓰이고 투자자 원금 손실이 시작됩니다.
            </p>
          </Alert>
          <Alert variant="info" title="권리의 정본은 전자등록 계좌부입니다">
            솔라나는 실행 · 투명성 기록입니다.
          </Alert>
          <Alert variant="warning" title="투자위험 항목을 확인해 주세요">
            판매 부진 · 우천 · 출연 취소 문단이 AI 초안입니다.
          </Alert>
          <Alert
            variant="danger"
            title="점수를 불러오지 못했습니다"
            action={
              <Button size="sm" variant="secondary">
                다시 시도
              </Button>
            }
          >
            잠시 뒤 다시 시도해 주세요.
          </Alert>
          <Alert variant="success" title="3자 대사 일치">
            계좌부 · 솔라나 공급량 · 신탁 청약금이 같습니다.
          </Alert>
          <div className="overflow-hidden rounded-md border border-line">
            <DataNotice />
          </div>
        </div>
      </Demo>
    </Section>
  );
}
