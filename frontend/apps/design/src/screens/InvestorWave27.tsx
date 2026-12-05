import {
  Alert,
  AppHeader,
  Badge,
  BottomSheet,
  Button,
  ButtonLink,
  Card,
  CardHeader,
  ChainAddress,
  Checkbox,
  DataNotice,
  DdayBadge,
  EventCover,
  Field,
  FlagBadge,
  formatPercent,
  formatWon,
  IconButton,
  Input,
  ProgressBar,
  type RiskDisclosureState,
  RiskSummary,
  SceneBadge,
  StatTile,
} from "@bustar/ui";
import { ChevronRight, Gift, Megaphone, Share2, ShieldAlert } from "lucide-react";
import { useState } from "react";
import { demoChain, wave27 } from "../data/wave27";

const lossMarkers = [
  {
    value: wave27.lossStart,
    label: "원금 손실 시작",
    tone: "danger" as const,
    valueLabel: "37.5% 미만",
  },
  { value: wave27.breakEven, label: "손익분기", tone: "warning" as const },
];

/**
 * 투자자 앱 · WAVE-27 종목 페이지 — design.md 12.2 의 예시.
 * riskState="pending" 은 증권신고서 승인 전(D-24): 위험 숫자 대신 "증권신고서와 함께 공시"
 */
export function InvestorWave27({
  framed = false,
  riskState = "disclosed",
}: {
  framed?: boolean;
  riskState?: RiskDisclosureState;
}) {
  const pending = riskState === "pending";
  const [sheet, setSheet] = useState(false);
  const [qty, setQty] = useState("10");
  const [ack, setAck] = useState(false);
  const n = Number(qty) || 0;
  return (
    <div className="mx-auto min-h-dvh max-w-app bg-bg">
      <AppHeader
        title={wave27.code}
        onBack={() => history.back()}
        actions={<IconButton label="공유" icon={<Share2 />} />}
        sticky={!framed}
      />
      <main className="flex flex-col gap-6 pb-44">
        {/* 2. 히어로 */}
        <section aria-labelledby="hero-title">
          <EventCover
            scene="festival"
            initials="W27"
            size="hero"
            topLeft={<SceneBadge scene="festival" place={wave27.place} />}
            topRight={
              pending ? (
                <DdayBadge phase="upcoming" />
              ) : (
                <DdayBadge phase="open" daysLeft={wave27.daysLeft} />
              )
            }
          />
          <div className="flex flex-col gap-2 px-4 pt-4">
            <h1 id="hero-title" className="m-0 text-h1 font-bold tracking-tight text-fg">
              {wave27.title}
            </h1>
            <div className="flex flex-wrap items-center gap-2 text-sm text-fg-body">
              <span>{wave27.summary}</span>
              <FlagBadge kind="virtual" />
            </div>
          </div>
        </section>

        {/* 3. 위험 먼저 */}
        <section aria-labelledby="risk-title" className="flex flex-col gap-2 px-4">
          <h2 id="risk-title" className="m-0 text-h3 font-bold text-fg">
            판매율에 따라 손익이 달라집니다
          </h2>
          {pending ? (
            <RiskSummary state="pending" />
          ) : (
            <RiskSummary
              state="disclosed"
              breakEven={wave27.breakEven}
              lossStart={wave27.lossStart}
              subordinated={wave27.subordinated}
            />
          )}
        </section>

        {/* 4. 핵심 숫자 */}
        <section aria-label="모집 개요" className="grid grid-cols-2 gap-2 px-4">
          <StatTile label="모집 금액" value={formatWon(wave27.raise, { unit: false })} unit="원" />
          <StatTile label="1주 금액" value="1만" unit="원" />
          <StatTile label="모집 수량" value="4만" unit="주" />
          <StatTile label="청산 예정" value={wave27.settle} />
        </section>

        {/* 5. 판매율 공시 */}
        <section className="px-4">
          <Card>
            <CardHeader
              title="실시간 판매율"
              level={2}
              meta={<FlagBadge kind="mock" label="예매처 · 모의 연동" />}
            />
            <ProgressBar
              label="티켓 판매율"
              value={wave27.ticketRate}
              valueLabel={formatPercent(wave27.ticketRate)}
              {...(pending ? {} : { markers: lossMarkers })}
            />
            {pending && (
              <p className="m-0 mt-2 text-xs text-fg-body">
                손익분기 · 원금 손실 시작 기준선은 증권신고서와 함께 공시합니다.
              </p>
            )}
            <div className="mt-4 flex items-center justify-between border-t border-line pt-3 text-sm">
              <span className="text-fg-body">협찬 확정</span>
              <span className="font-bold tabular-nums text-fg">2.0억 / 2.0억 원</span>
            </div>
          </Card>
        </section>

        {/* 6. 수시공시 */}
        <section className="px-4">
          <Card>
            <CardHeader title="공시" level={2} />
            <ul className="m-0 list-none p-0">
              <li>
                <a
                  href="#disclosure"
                  className="flex min-h-(--bx-touch) items-center gap-3 rounded-md py-2 hover:bg-surface-2"
                >
                  <Badge tone="neutral" icon={<Megaphone />}>
                    수시공시
                  </Badge>
                  <span className="flex-1 text-sm text-fg">{wave27.disclosure.title}</span>
                  <span className="text-xs tabular-nums text-fg-muted">
                    {wave27.disclosure.date}
                  </span>
                  <ChevronRight aria-hidden className="size-4 text-fg-muted" />
                </a>
              </li>
            </ul>
          </Card>
        </section>

        {/* 7. 혜택 */}
        <section className="px-4">
          <Card>
            <CardHeader title="투자자 혜택 (증권과 별도)" level={2} />
            <p className="m-0 flex items-center gap-2 text-md font-bold text-fg">
              <Gift aria-hidden className="size-5 text-fg-muted" />
              {wave27.perks}
            </p>
            <p className="m-0 mt-1 text-sm text-fg-body">
              증권 권리가 아닌 별도 소비자 혜택입니다. 내용과 한도는 신고서에 적습니다.
            </p>
          </Card>
        </section>

        {/* 8. 공연 알리기 */}
        <section className="px-4">
          <Card>
            <CardHeader title="공연 알리기" level={2} />
            <Button variant="secondary" block iconStart={<Share2 />}>
              친구에게 공연 알리기
            </Button>
            <p className="m-0 mt-2 text-xs text-fg-body">
              공유 링크는 예매 · 방문에만 쓰이고, 청약을 권유한 대가는 없습니다.
            </p>
          </Card>
        </section>

        {/* 9. 내 보유 — 발행 뒤에만(승인 전에는 보유가 없다) */}
        {!pending && (
          <section className="px-4">
            <Card>
              <CardHeader title="내 보유" level={2} />
              <p className="m-0 text-h2 font-bold tabular-nums text-fg">
                {wave27.holding.shares}주{" "}
                <span className="text-sm font-semibold text-fg-body">· 40만 원</span>
              </p>
              <ChainAddress
                className="mt-2"
                label="내 지갑"
                address={demoChain.wallet}
                explorerUrl={demoChain.explorer}
                network="devnet"
              />
              <p className="m-0 mt-2 text-xs text-fg-muted">
                권리의 정본은 전자등록 계좌부이고, 솔라나는 실행 · 투명성 기록입니다.
              </p>
            </Card>
          </section>
        )}

        <DataNotice items={["화면 예시", "가상 데이터", "모의 연동", "원금 비보장 상품"]} />
      </main>

      {/* 하단 고정 행동 줄 */}
      <div
        className={
          framed
            ? "sticky bottom-0 border-t border-line bg-bg px-4 pt-3 pb-safe-3"
            : "fixed inset-x-0 bottom-0 z-(--bx-z-nav) mx-auto max-w-app border-t border-line bg-bg px-4 pt-3 pb-safe-3"
        }
      >
        <p className="m-0 mb-2 flex items-center gap-1.5 text-xs font-semibold text-fg">
          <ShieldAlert aria-hidden className="size-4 shrink-0" />
          {pending
            ? "원금 비보장 · 손실 시작 판매율은 증권신고서와 함께 공시"
            : "원금 비보장 · 판매율 37.5% 미만이면 원금 손실"}
        </p>
        <div className="grid grid-cols-2 gap-2">
          <ButtonLink href="#booking" variant="secondary" size="lg">
            예매하기
          </ButtonLink>
          <Button
            size="lg"
            disabled={pending}
            onClick={() => setSheet(true)}
            {...(pending ? { "aria-describedby": "subscribe-why" } : {})}
          >
            청약하기
          </Button>
        </div>
        {pending && (
          <p id="subscribe-why" className="m-0 mt-1.5 text-xs text-fg-muted">
            증권신고서 승인 뒤 청약할 수 있습니다.
          </p>
        )}
      </div>

      <BottomSheet
        open={sheet}
        onClose={() => setSheet(false)}
        title="청약 수량"
        description={`${wave27.code} · 1주 1만 원`}
        footer={
          <Button block size="lg" disabled={!ack || n <= 0}>
            {n > 0 ? `${formatWon(n * wave27.unitPrice, { style: "exact" })} 청약하기` : "청약하기"}
          </Button>
        }
      >
        <div className="flex flex-col gap-4">
          <Field label="청약 수량" hint="1주 단위 · 배정은 모집이 끝난 뒤 정해집니다">
            <Input
              inputMode="numeric"
              value={qty}
              onChange={(e) => setQty(e.currentTarget.value)}
              suffix="주"
            />
          </Field>
          <Alert variant="regulatory" title="원금이 보장되지 않습니다">
            <p>판매율이 37.5% 아래로 떨어지면 원금 손실이 시작됩니다.</p>
          </Alert>
          <Checkbox
            checked={ack}
            onCheckedChange={setAck}
            label="투자 위험과 원금 비보장을 확인했습니다"
            description="확인해야 청약할 수 있습니다"
          />
        </div>
      </BottomSheet>
    </div>
  );
}
