import {
  AppHeader,
  Badge,
  BaselineUpside,
  Button,
  ButtonLink,
  Card,
  CardHeader,
  ChainAddress,
  DataNotice,
  DdayBadge,
  EventCover,
  FlagBadge,
  HoldingRow,
  IconButton,
  type RiskDisclosureState,
  RiskSummary,
  SceneBadge,
  SellThroughRiskBar,
  ShareLinkCard,
  StatTile,
} from "@bustar/ui";
import { CheckCircle2, Clock, Gift, Share2, ShieldAlert } from "lucide-react";
import { brf27, brf27Disclosures, brf27Images } from "../data/brf27";
import { investor } from "../data/wave27";
import { layers } from "../gallery/ComponentsStructure";

/**
 * 투자자 앱 · BRF-27 종목 페이지 — design.md 12.2 의 예시(덱 v7 10장).
 * riskState="pending" 은 증권신고서 승인 전(D-24). image="off" 는 이미지를 못 불러온 상태.
 */
export function InvestorBrf27({
  framed = false,
  riskState = "disclosed",
  image = "on",
}: {
  framed?: boolean;
  riskState?: RiskDisclosureState;
  image?: "on" | "off";
}) {
  const pending = riskState === "pending";
  const hero =
    image === "on"
      ? brf27Images.hero
      : { ...brf27Images.hero, src: "/media/events/brf-27/없는-파일.webp" };
  return (
    <div className="mx-auto min-h-dvh max-w-app bg-bg">
      <AppHeader
        title={brf27.code}
        onBack={() => history.back()}
        actions={<IconButton label="공유" icon={<Share2 />} />}
        sticky={!framed}
      />
      <main className="flex flex-col gap-6 pb-44">
        {/* 2. 히어로 */}
        <section aria-labelledby="hero-title">
          <EventCover
            scene="festival"
            initials={brf27.code}
            size="hero"
            image={hero}
            topLeft={<SceneBadge scene="festival" place="삼락" />}
            topRight={
              pending ? (
                <DdayBadge phase="upcoming" />
              ) : (
                <DdayBadge phase="open" daysLeft={brf27.daysLeft} />
              )
            }
          />
          <div className="flex flex-col gap-2 px-4 pt-3">
            <h1 id="hero-title" className="m-0 text-h1 font-bold tracking-tight text-fg">
              {brf27.title}
            </h1>
            <p className="m-0 text-md font-semibold text-fg">{brf27.subtitle}</p>
            <p className="m-0 text-sm text-fg-body">
              {brf27.place} · {brf27.dates}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <FlagBadge kind="example" />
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
            <RiskSummary structure="tranche" state="pending" />
          ) : (
            <RiskSummary
              structure="tranche"
              state="disclosed"
              breakEven={brf27.breakEven}
              lossStart={brf27.lossStart}
              subordinated={brf27.junior}
            />
          )}
        </section>

        {/* 4. 핵심 숫자 */}
        <section aria-label="모집 개요" className="grid grid-cols-2 gap-2 px-4">
          <StatTile label="모집 금액" value="16억" unit="원" />
          <StatTile label="1주 금액" value="1만" unit="원" />
          <StatTile label="모집 수량" value="16만" unit="주" />
          <StatTile label="청산 예정" value={brf27.liquidation} />
        </section>

        {/* 5. 이 종목이 사는 층 */}
        <section aria-labelledby="layer-title" className="flex flex-col gap-2 px-4">
          <h2 id="layer-title" className="m-0 text-h3 font-bold text-fg">
            이 종목은 축제의 Upside 층입니다
          </h2>
          <BaselineUpside {...layers} variant="compact" headingLevel={3} />
        </section>

        {/* 6. 판매율 공시 */}
        <section className="px-4">
          <Card>
            <CardHeader title="판매율 공시" level={2} />
            <SellThroughRiskBar
              size="sm"
              current={null}
              {...(pending
                ? { withheld: true }
                : { lossStart: brf27.lossStart, breakEven: brf27.breakEven })}
              meta={<FlagBadge kind="mock" label="예매처 A · 모의 연동" />}
              footnote="판매 시작(D-30 · 09.01) 뒤 하루 한 번 공시합니다."
            />
          </Card>
        </section>

        {/* 7. 수시공시 */}
        <section className="px-4">
          <Card>
            <CardHeader
              title="공시 일정"
              level={2}
              meta={<FlagBadge kind="virtual" label="예시 · 가상" />}
            />
            <ol className="m-0 flex list-none flex-col p-0">
              {brf27Disclosures.map((d) => (
                <li
                  key={d.when}
                  className="flex items-start gap-3 border-b border-line py-2.5 last:border-b-0"
                >
                  <span className="w-12 shrink-0 font-mono text-xs font-bold tabular-nums text-fg">
                    {d.when}
                  </span>
                  <span className="min-w-0 flex-1 text-sm text-fg">{d.title}</span>
                  <span className="flex shrink-0 flex-col items-end gap-1">
                    <span className="text-xs tabular-nums text-fg-body">{d.date}</span>
                    {d.done && !pending ? (
                      <Badge tone="neutral" icon={<CheckCircle2 />}>
                        공시됨
                      </Badge>
                    ) : (
                      <Badge tone="neutral" icon={<Clock />}>
                        예정
                      </Badge>
                    )}
                  </span>
                </li>
              ))}
            </ol>
          </Card>
        </section>

        {/* 7-1. 지난 축제(실제 사진 · 위험 요인 실제 사례) */}
        <section className="px-4">
          <Card>
            <CardHeader title="지난 축제에서 있었던 일" level={2} />
            <EventCover
              scene="festival"
              initials="2016"
              image={brf27Images.past}
              className="-mx-4"
            />
            <p className="m-0 mt-2 text-sm font-semibold text-fg">
              2016 부산국제록페스티벌 · 삼락생태공원
            </p>
            <ul className="m-0 mt-3 flex list-disc flex-col gap-1.5 pl-5 text-sm text-fg-body">
              <li>
                2026년 개막 전날 1일차 해외 헤드라이너가 건강 사유로 불참을 알려, 2일차 헤드라이너가
                이틀 연속 무대에 섰습니다.
              </li>
              <li>2020년에는 감염병(코로나19)으로 축제가 취소됐습니다.</li>
            </ul>
            <p className="m-0 mt-2 text-xs text-fg-body">
              이 종목은 공연 취소보험(섭외비의 3%)과 동급 대체 출연 조항을 두고, 변경은 즉시
              공시합니다.
            </p>
          </Card>
        </section>

        {/* 8. 혜택 */}
        <section className="px-4">
          <Card>
            <CardHeader title="투자자 혜택 (증권과 별도)" level={2} />
            <p className="m-0 flex items-center gap-2 text-md font-bold text-fg">
              <Gift aria-hidden className="size-5 text-fg-muted" />
              업그레이드권 선예매 · 한정 굿즈
            </p>
            <p className="m-0 mt-1 text-sm text-fg-body">
              증권 권리가 아닌 별도 소비자 혜택입니다. 내용과 한도는 신고서에 적습니다.
            </p>
          </Card>
        </section>

        {/* 9. 공연 알리기 */}
        <section className="px-4">
          <ShareLinkCard url={investor.shareUrl} onShare={() => {}} />
        </section>

        {/* 10. 내 보유 */}
        {!pending && (
          <section className="px-4">
            <Card>
              <CardHeader title="내 보유" level={2} className="mb-0" />
              <HoldingRow
                name={brf27.code}
                units={brf27.holding.shares}
                amount={brf27.holding.principal}
                frozen={false}
                whitelisted
                evidence={{
                  signature: investor.sigToken,
                  explorerUrl: investor.explorer,
                  label: "배정분 받은 서명",
                }}
              />
              <ChainAddress
                className="mt-2"
                label="내 지갑"
                address={investor.wallet}
                explorerUrl={investor.explorer}
                network="devnet"
                copySize="md"
              />
              <p className="m-0 mt-2 text-xs text-fg-muted">
                권리의 정본은 전자등록 계좌부이고, 솔라나는 실행 · 투명성 기록입니다.
              </p>
            </Card>
          </section>
        )}

        <DataNotice
          items={[
            "화면 예시",
            "가상 데이터",
            "모의 연동",
            "원금 비보장 상품",
            "행사 이미지는 예시",
          ]}
        />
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
            : "원금 비보장 · 42.8% 미만이면 원금 손실"}
        </p>
        <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-2">
          <ButtonLink href="#booking" variant="secondary" size="lg">
            예매하기
          </ButtonLink>
          <Button
            size="lg"
            disabled={pending}
            {...(pending ? { "aria-describedby": "subscribe-why" } : {})}
          >
            청약하기 · 1만 원부터
          </Button>
        </div>
        {pending && (
          <p id="subscribe-why" className="m-0 mt-1.5 text-xs text-fg-muted">
            증권신고서 승인 뒤 청약할 수 있습니다.
          </p>
        )}
      </div>
    </div>
  );
}
