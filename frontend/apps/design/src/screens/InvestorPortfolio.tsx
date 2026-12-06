import {
  AccountSummaryCard,
  Alert,
  Button,
  Card,
  CardHeader,
  EventCover,
  Field,
  FlagBadge,
  formatCount,
  HoldingRow,
  IconButton,
  Input,
  SceneBadge,
  ShareLinkCard,
  SubscriptionCard,
  TabPanel,
  Tabs,
} from "@bustar/ui";
import { Link2, Minus, Plus } from "lucide-react";
import { useState } from "react";
import { investor, wave27 } from "../data/wave27";
import { TabFrame } from "./InvestorWallet";

/** 내 투자 예시 값(가상) — 85% 는 +14.2%, 30% 는 −13.5%(concept.md 검산 · D-18). 모두 서버 값으로 받는 자리 */
const pfDemo = {
  profit: {
    salesRate: 85,
    zone: "profit",
    perUnit: 11_420,
    amount: 456_800,
    pnl: 56_800,
    rate: 14.2,
  },
  loss: { salesRate: 30, zone: "loss", perUnit: 8_650, amount: 346_000, pnl: -54_000, rate: -13.5 },
} as const;

/**
 * 투자자 앱 · 내 투자 — design.md 12.11(D-35 계좌 요약 · 보유 · 청약). step=applied 는 배정 전(청약 접수),
 * pnl=loss 는 판매율 30%(원금 손실 구간) 예시.
 */
export function InvestorPortfolio({
  tab = "hold",
  step = "allocated",
  pnl = "profit",
}: {
  tab?: "hold" | "subs";
  step?: "applied" | "allocated";
  pnl?: "profit" | "loss";
}) {
  const [value, setValue] = useState<"hold" | "subs">(tab);
  const s = investor.subscription;
  const allocated = step === "allocated";
  const v = pfDemo[pnl];
  const cash = 456_800;
  return (
    <TabFrame title="내 투자" tab="portfolio">
      {allocated ? (
        <AccountSummaryCard
          totalAsset={cash + v.amount}
          totalPnl={v.pnl}
          totalRate={v.rate}
          principal={400_000}
          evaluation={v.amount}
          unrealizedPnl={v.pnl}
          unrealizedRate={v.rate}
          realizedPnl={0}
          cash={cash}
          pendingSubscription={0}
          asOf="2026.12.06 15:30"
        />
      ) : (
        <AccountSummaryCard
          totalAsset={s.amount}
          totalPnl={0}
          totalRate={0}
          principal={0}
          evaluation={0}
          unrealizedPnl={0}
          realizedPnl={0}
          cash={0}
          pendingSubscription={s.amount}
          asOf="2026.12.06 15:30"
        />
      )}
      <Tabs
        id="pf"
        variant="pill"
        label="내 투자 보기"
        items={[
          { value: "hold", label: "보유 종목" },
          { value: "subs", label: "청약" },
        ]}
        value={value}
        onValueChange={setValue}
      />
      <TabPanel tabsId="pf" value="hold" selected={value === "hold"}>
        <Card>
          {allocated ? (
            <HoldingRow
              name={wave27.title}
              code={wave27.code}
              href="?screen=investor"
              units={40}
              amount={400_000}
              valuation={{
                basis: "projected",
                amount: v.amount,
                principal: 400_000,
                pnl: v.pnl,
                rate: v.rate,
                perUnit: v.perUnit,
                salesRate: v.salesRate,
                zone: v.zone,
                breakEven: 65.3,
                lossStart: 37.5,
              }}
            />
          ) : (
            <p className="m-0 text-sm text-fg-body">
              아직 보유한 종목이 없습니다. 청약이 배정되면 여기에 들어옵니다.
            </p>
          )}
        </Card>
      </TabPanel>
      <TabPanel tabsId="pf" value="subs" selected={value === "subs"}>
        <SubscriptionCard
          eventName={wave27.title}
          eventCode={wave27.code}
          href="?screen=investor"
          status={allocated ? "allocated" : "applied"}
          units={s.units}
          amount={s.amount}
          custody={{ label: "데모 신탁(모의 연동)", deposited: s.amount }}
          allocation={allocated ? s.allocation : null}
          token={
            allocated
              ? {
                  signature: investor.sigToken,
                  explorerUrl: investor.explorer,
                  source: "live",
                  time: "07.20 18:02",
                }
              : null
          }
          appliedAt={s.appliedAt}
        />
      </TabPanel>
      <ShareLinkCard url={investor.shareUrl} onShare={() => {}} bookings={3} tickets={5} />
      <Alert variant="regulatory" title="원금이 보장되지 않습니다">
        <p>
          판매율에 따라 손익이 달라집니다. 종목별 손익분기 · 원금 손실 시작 판매율은 종목 페이지에서
          확인해 주세요.
        </p>
      </Alert>
    </TabFrame>
  );
}

/** 투자자 앱 · 예매(가상 예매처 · 모의 연동) — design.md 12.12. done 은 예매를 마친 뒤 */
export function InvestorBooking({
  done = false,
  viaShare = true,
}: {
  done?: boolean;
  viaShare?: boolean;
}) {
  const [qty, setQty] = useState("2");
  const n = Number(qty) || 0;
  return (
    <TabFrame
      title="예매"
      tab="booking"
      actions={<FlagBadge kind="mock" label="가상 예매처 · 모의 연동" />}
    >
      <Alert variant="info" title="가상 예매처입니다">
        <p>실제 표가 발권되지 않고 결제도 없습니다. 예매 수는 판매율 공시 데모에 쓰입니다.</p>
      </Alert>
      <Card padding="none" className="overflow-hidden">
        <EventCover
          scene="festival"
          initials="W27"
          topLeft={<SceneBadge scene="festival" place={wave27.place} />}
        />
        <div className="flex flex-col gap-1 p-4">
          <h2 className="m-0 text-h3 font-bold text-fg">{wave27.title}</h2>
          <p className="m-0 text-sm tabular-nums text-fg-body">
            2027.08.07 – 08.08 · 광안리 해변 특설무대
          </p>
        </div>
      </Card>
      {done ? (
        <Alert variant="success" title="가상 예매를 마쳤습니다">
          <p className="flex flex-wrap items-center gap-2">
            예매 번호 <code className="font-mono text-fg">BK-DEMo-0207</code> · 2장
            <FlagBadge kind="virtual" label="가상 예매 데이터" />
          </p>
        </Alert>
      ) : (
        <Card className="flex flex-col gap-4">
          <CardHeader title="매수" level={2} className="mb-0" />
          <Field label="예매 매수" hint="1~4장 · 가상 예매">
            <div className="flex items-center gap-2">
              <IconButton
                variant="secondary"
                label="1장 줄이기"
                icon={<Minus />}
                onClick={() => setQty(String(Math.max(1, n - 1)))}
              />
              <Input
                inputMode="numeric"
                value={qty}
                onChange={(e) => setQty(e.currentTarget.value)}
                suffix="장"
                className="flex-1"
              />
              <IconButton
                variant="secondary"
                label="1장 늘리기"
                icon={<Plus />}
                onClick={() => setQty(String(Math.min(4, n + 1)))}
              />
            </div>
          </Field>
          {viaShare && (
            <p className="m-0 flex items-start gap-2 text-sm text-fg">
              <Link2 aria-hidden className="mt-0.5 size-4 shrink-0 text-fg-body" />
              공유 링크로 들어왔습니다 — 이 예매는 공유한 분의 예매 · 방문 집계에만 쓰이고, 청약
              보상은 없습니다.
            </p>
          )}
          <Button block size="lg">
            {n > 0 ? `${formatCount(n, "장")} 예매하기` : "예매하기"}
          </Button>
        </Card>
      )}
    </TabFrame>
  );
}
