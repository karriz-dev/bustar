import {
  AccountSummaryCard,
  AuthDivider,
  Button,
  CustodialWalletNotice,
  DemoAccountList,
  GoogleSignInSlot,
  HoldingRow,
  KycBadge,
  KycStatus,
  PnlValue,
  ShareLinkCard,
  StepList,
  SubscriptionCard,
  SubscriptionForm,
  TransferForm,
  TxSignature,
  VkrwBalance,
  WalletCard,
} from "@bustar/ui";
import { Send } from "lucide-react";
import { useState } from "react";
import { demoInvestors, investor, wave27 } from "../data/wave27";
import { Demo, Label, Row, Section } from "./Demo";

function SubscriptionFormDemo() {
  const [units, setUnits] = useState("52");
  const [ack, setAck] = useState(false);
  return (
    <SubscriptionForm
      eventName={wave27.title}
      eventCode={wave27.code}
      unitPrice={wave27.unitPrice}
      units={units}
      onUnitsChange={setUnits}
      max={wave27.shares}
      limitWon={investor.limitWon}
      acknowledged={ack}
      onAcknowledgedChange={setAck}
      lossStartText="판매율이 37.5% 아래로 떨어지면 발행인 후순위 2억 원이 모두 쓰이고 원금 손실이 시작됩니다."
    />
  );
}

function TransferFormDemo() {
  const [to, setTo] = useState(investor.walletX);
  const [units, setUnits] = useState("10");
  const [asset, setAsset] = useState("WAVE-27");
  return (
    <TransferForm
      assets={[{ value: "WAVE-27", label: "WAVE-27 · 광안리 썸머 웨이브", units: 40 }]}
      asset={asset}
      onAssetChange={setAsset}
      to={to}
      onToChange={setTo}
      units={units}
      onUnitsChange={setUnits}
      fromAddress={investor.wallet}
      suggestions={[
        { label: "데모 투자자 B", address: investor.walletB, note: "허가 목록 등록" },
        { label: "데모 투자자 X", address: investor.walletX, note: "허가 목록 밖" },
      ]}
    />
  );
}

/** design.md 7.6 — 투자자 계정 · 지갑 · 청약(M4, D-30 · D-31) */
export function ComponentsInvestor() {
  return (
    <Section
      id="c-investor"
      title="투자자 계정 · 지갑 · 청약"
      lead="design.md 7.6 · 12.8~12.14. Google 로그인 · 수탁형 지갑 · 데모 KYC · 청약 → 배정 · 보내기 · 공유 링크. 값은 모두 백엔드 것(청약금 입력 미리보기만 예외). 투자자 앱이라 STAR Score 가 없다(D-25). 주소 · 서명은 모양만 맞춘 가짜."
    >
      <Demo
        id="c-auth"
        title="로그인 — GoogleSignInSlot · AuthDivider · DemoAccountList"
        note="Google 단추는 Google Identity Services 가 그린다(갤러리는 placeholder 자리만). google.enabled:false 면 Google 자리를 통째로 뺀다"
        code={`const ref = useRef<HTMLDivElement>(null);
useEffect(() => {
  if (!google.enabled || !ref.current) return;
  window.google.accounts.id.initialize({ client_id, callback });
  window.google.accounts.id.renderButton(ref.current, {
    ...GOOGLE_BUTTON_OPTIONS, width: ref.current.clientWidth, // 최대 400
  });
}, []);

{google.enabled && (<>
  <GoogleSignInSlot slotRef={ref} state={gisState} />
  <AuthDivider />
</>)}
<DemoAccountList accounts={demo} onSelect={loginDemo} pendingId={pending} />`}
      >
        <div className="mx-auto flex max-w-app flex-col gap-5">
          <GoogleSignInSlot placeholder />
          <AuthDivider />
          <DemoAccountList accounts={demoInvestors} onSelect={() => {}} pendingId={null} />
          <Label>Google 불러오는 중 · 실패</Label>
          <GoogleSignInSlot state="loading" placeholder note={null} />
          <GoogleSignInSlot state="error" />
        </div>
      </Demo>

      <Demo
        id="c-wallet"
        title="WalletCard · CustodialWalletNotice"
        note="공개키 줄임 + 복사 44px + 탐색기 · Solana devnet · 수탁형 고지 · 읽은 시각. state: creating · failed · limited"
        code={`<WalletCard
  publicKey={wallet.publicKey}
  explorerUrl={wallet.explorerUrl}
  owner={user.email}
  basis="chain" readAt="2026.12.06 01:20" slot={529812044}
  actions={<Button variant="secondary" iconStart={<Send />}>보내기</Button>}
/>
// api §5.3.2: status ready · pending + 오류 코드 → 화면 상태, custody custodial · demo
<WalletCard state={toWalletState(w.status.code, { busy: create.isPending, errorCode: create.error?.code })}
  custody={w.custody} publicKey={w.publicKey ?? undefined} onRetry={() => create.mutate()} />
<WalletCard state="creating" />
<WalletCard state="failed" error={err.message} onRetry={retry} />
<CustodialWalletNotice variant="box" />`}
      >
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <WalletCard
            publicKey={investor.wallet}
            explorerUrl={investor.explorer}
            owner={investor.email}
            basis="chain"
            readAt={investor.readAt}
            slot={investor.slot}
            actions={
              <Button variant="secondary" iconStart={<Send />}>
                보내기
              </Button>
            }
          />
          <div className="flex flex-col gap-4">
            <WalletCard state="creating" owner={investor.email} />
            <WalletCard state="failed" onRetry={() => {}} />
          </div>
          <WalletCard state="limited" onRetry={() => {}} />
          <CustodialWalletNotice variant="box" />
        </div>
      </Demo>

      <Demo
        id="c-pnl"
        title="PnlValue · AccountSummaryCard · HoldingRow valuation — 내 투자(D-35)"
        note="손익색은 내 투자에만: 빨강 gain = 이익 · 파랑 loss = 손실 · 0 은 fg, 부호 늘 같이, 낭독기 '이익 · 손실'. 고지는 손익과 같은 카드 · 같은 굵기"
        surface="surface"
        code={`import { AccountSummaryCard, HoldingRow, PnlValue } from "@bustar/ui";

<PnlValue value={56800} label="평가손익" />                 // +56,800원 (gain)
<PnlValue value={-13.5} kind="percent" size="lg" />         // −13.5% (loss, U+2212)
<PnlValue value={0} />                                       // 0원 (fg, 부호 없음)
<PnlValue value={14} kind="percent" tone="plain" />          // 내 투자 밖 — 색 없이

<AccountSummaryCard
  totalAsset={s.totalAsset} totalPnl={s.totalPnl} totalRate={pct(s.totalRate)}
  principal={s.principal} evaluation={s.evaluation}
  unrealizedPnl={s.unrealizedPnl} unrealizedRate={pct(s.unrealizedRate)}
  realizedPnl={s.realizedPnl} cash={s.cash.vkrw} cashStale={s.cash.stale}
  pendingSubscription={s.pendingSubscription} asOf={asOf} />

<HoldingRow name={h.eventName} code={h.eventCode} href={\`/events/\${h.eventCode}\`}
  units={h.units} amount={h.principal}
  valuation={{ basis: h.valuation.basis, amount: h.valuation.amount, principal: h.principal,
    pnl: h.pnl, rate: pct(h.rate), perUnit: h.valuation.perUnit,
    salesRate: pct(h.valuation.salesRate), zone: h.valuation.zone,
    breakEven: pct(h.risk?.breakEven), lossStart: pct(h.risk?.lossStart) }} />`}
      >
        <div className="flex flex-col gap-4">
          <Label>PnlValue — 이익 · 손실 · 0 · plain</Label>
          <Row>
            <PnlValue value={56_800} size="lg" label="평가손익" />
            <PnlValue value={14.2} kind="percent" size="lg" parens />
            <PnlValue value={-54_000} size="lg" />
            <PnlValue value={-13.5} kind="percent" size="lg" parens />
            <PnlValue value={0} size="lg" />
            <PnlValue value={14} kind="percent" size="lg" tone="plain" />
          </Row>
          <div className="grid max-w-4xl grid-cols-1 gap-4 md:grid-cols-2">
            <div className="flex flex-col gap-2">
              <Label>AccountSummaryCard — 이익(판매율 85%)</Label>
              <AccountSummaryCard
                totalAsset={913_600}
                totalPnl={56_800}
                totalRate={14.2}
                principal={400_000}
                evaluation={456_800}
                unrealizedPnl={56_800}
                unrealizedRate={14.2}
                realizedPnl={0}
                cash={456_800}
                pendingSubscription={0}
                asOf="2026.12.06 15:30"
                className="border border-line"
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label>HoldingRow valuation — 손실(판매율 30%, 원금 손실 구간)</Label>
              <div className="rounded-lg border border-line bg-surface px-4">
                <HoldingRow
                  name={wave27.title}
                  code={wave27.code}
                  href="?screen=investor"
                  units={40}
                  amount={400_000}
                  valuation={{
                    basis: "projected",
                    amount: 346_000,
                    principal: 400_000,
                    pnl: -54_000,
                    rate: -13.5,
                    perUnit: 8_650,
                    salesRate: 30,
                    zone: "loss",
                    breakEven: 65.3,
                    lossStart: 37.5,
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      </Demo>

      <Demo
        id="c-holding"
        title="HoldingRow · VkrwBalance · SignatureLine"
        note="체인 계정 상태는 ① 토큰 계정 잠김 → ② 허가 목록 순서(ChainRejection 과 같은 말). vKRW 는 고지가 늘 같이"
        surface="surface"
        code={`<HoldingRow name={h.event.name} code={h.event.code} href={\`/events/\${h.event.code}\`}
  units={h.units} amount={h.amount}
  frozen={h.accountState === "frozen"} whitelisted={h.whitelisted}
  evidence={h.lastTransfer && { signature: h.lastTransfer.signature,
    explorerUrl: h.lastTransfer.explorerUrl, source: h.lastTransfer.source }}
  basis="chain" readAt={readAt} />
// 큰 숫자 = 이 종목의 이번 분배(1주당 × 주수와 맞는 값). 지갑 잔고는 vKRW 가 소각되지 않아
// 지난 시연 회차 몫이 쌓이므로 walletBalance 로 따로(같으면 줄을 그리지 않는다)
<VkrwBalance amount={d.amount} source={\`\${d.event.code} 정산 분배 · 1주당 \${…} vKRW × \${d.units}주\`}
  evidence={{ signature: d.signature, explorerUrl: d.explorerUrl, source: d.source }}
  walletBalance={balances.vkrw.amount} basis={balances.source} />`}
      >
        <div className="flex flex-col gap-2">
          <HoldingRow
            name={wave27.title}
            code={wave27.code}
            href="?screen=investor"
            units={40}
            amount={400_000}
            frozen={false}
            whitelisted
            evidence={{
              signature: investor.sigToken,
              explorerUrl: investor.explorer,
              label: "배정분 받은 서명",
            }}
            basis="chain"
            readAt={investor.readAt}
          />
          <HoldingRow
            name="KYC 철회 뒤(예시)"
            code={wave27.code}
            units={40}
            amount={400_000}
            frozen
            whitelisted={false}
            evidence={{ signature: investor.sigToken, source: "replay" }}
            basis="ledger"
          />
          <div className="mt-2 border-t border-line pt-4">
            <VkrwBalance
              amount={investor.payout}
              source="WAVE-27 정산 분배 · 1주당 11,420 vKRW × 40주"
              evidence={{ signature: investor.sigDist, explorerUrl: investor.explorer }}
              walletBalance={investor.walletVkrw}
              basis="chain"
              readAt={investor.readAt}
            />
          </div>
        </div>
      </Demo>

      <Demo
        id="c-kyc"
        title="KycBadge · KycStatus · StepList"
        note="데모 KYC — 실제 신원 확인 아님(늘). 신청 → 운영자 확인 → 허가 목록 등록"
        code={`<KycStatus status={toKycStatus(me.user.kycStatus.code)} limitWon={5_000_000}
  requestedAt="12.06 01:02" action={<Button block>KYC 신청하기</Button>} />
<StepList label="지갑 만들기 단계" steps={[
  { id: "google", label: "Google 계정 확인", state: "done" },
  { id: "key", label: "지갑 키 만들기 · 암호화 보관", state: "current", busy: true },
  { id: "address", label: "지갑 주소 받기", state: "todo" },
]} />`}
      >
        <div className="flex flex-col gap-4">
          <Row>
            <KycBadge status="none" />
            <KycBadge status="pending" />
            <KycBadge status="verified" />
            <KycBadge status="rejected" />
            <KycBadge status="revoked" />
          </Row>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <KycStatus status="none" action={<Button block>KYC 신청하기</Button>} />
            <KycStatus status="pending" requestedAt={investor.kycRequestedAt} />
            <KycStatus
              status="rejected"
              requestedAt={investor.kycRequestedAt}
              decidedAt={investor.kycDecidedAt}
              action={
                <Button block variant="secondary">
                  다시 신청하기
                </Button>
              }
            />
            <KycStatus
              status="revoked"
              requestedAt={investor.kycRequestedAt}
              decidedAt={investor.kycDecidedAt}
            />
            <KycStatus
              status="verified"
              limitWon={investor.limitWon}
              requestedAt={investor.kycRequestedAt}
              decidedAt={investor.kycDecidedAt}
            />
            <div className="rounded-lg bg-surface p-4">
              <StepList
                label="지갑 만들기 단계"
                steps={[
                  {
                    id: "google",
                    label: "Google 계정 확인",
                    description: investor.email,
                    state: "done",
                  },
                  {
                    id: "key",
                    label: "지갑 키 만들기 · 암호화 보관",
                    state: "current",
                    busy: true,
                  },
                  { id: "address", label: "지갑 주소 받기", state: "todo" },
                  {
                    id: "fail",
                    label: "(예) 실패한 단계",
                    description: "체인 게이트웨이가 응답하지 않았습니다.",
                    state: "failed",
                  },
                ]}
              />
            </div>
          </div>
        </div>
      </Demo>

      <Demo
        id="c-subscription"
        title="SubscriptionForm · SubscriptionCard"
        note="청약 시트 몸통(원금 비보장 확인은 미리 체크하지 않는다) · 청약 접수 → 배정 완료(안분 · 환급 · 토큰 받기)"
        code={`<SubscriptionSheet open={open} onClose={close}
  eventName={ev.name} eventCode={ev.code} unitPrice={ev.offering.unitPrice}
  units={units} onUnitsChange={setUnits} max={ev.offering.units} limitWon={limit}
  acknowledged={ack} onAcknowledgedChange={setAck}
  lossStartText="판매율이 37.5% 아래로 떨어지면 … 원금 손실이 시작됩니다."
  onSubmit={(n) => subscribe.mutate({ eventCode: ev.code, units: n })}
  submitting={subscribe.isPending} error={subscribe.error?.message}
  result={done && <SubscriptionCard status="applied" … />} />

<SubscriptionCard eventName={s.event.name} eventCode={s.event.code}
  status={toSubscriptionStatus(s.status.code)} units={s.units} amount={s.amount}
  custody={s.custody} appliedAt={…}
  allocation={s.allocation && { ...s.allocation, ratioPct: s.allocation.ratio.pct }}
  token={s.token} />`}
      >
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-lg bg-surface p-4">
            <SubscriptionFormDemo />
          </div>
          <div className="flex flex-col gap-4">
            <SubscriptionCard
              eventName={wave27.title}
              eventCode={wave27.code}
              status="applied"
              units={investor.subscription.units}
              amount={investor.subscription.amount}
              custody={{ label: "데모 신탁(모의 연동)", deposited: investor.subscription.amount }}
              appliedAt={investor.subscription.appliedAt}
            />
            <SubscriptionCard
              eventName={wave27.title}
              eventCode={wave27.code}
              status="allocated"
              units={investor.subscription.units}
              amount={investor.subscription.amount}
              custody={{ label: "데모 신탁(모의 연동)", deposited: investor.subscription.amount }}
              allocation={investor.subscription.allocation}
              token={{
                signature: investor.sigToken,
                explorerUrl: investor.explorer,
                time: "07.20 18:02",
              }}
              appliedAt={investor.subscription.appliedAt}
            />
          </div>
        </div>
      </Demo>

      <Demo
        id="c-transfer"
        title="TransferForm · TransferSheet (보내기)"
        note="허가 목록 밖 주소를 화면이 막지 않는다 — 체인(Transfer Hook)이 거부한 결과를 두 겹으로 보인다"
        code={`<TransferSheet open={open} onClose={close}
  assets={holdings.map((h) => ({ value: h.event.code, label: h.event.code, units: h.units }))}
  asset={asset} onAssetChange={setAsset} to={to} onToChange={setTo}
  units={units} onUnitsChange={setUnits} fromAddress={wallet.publicKey}
  suggestions={demoWallets}
  onSubmit={({ asset, to, units }) => send.mutate({ eventCode: asset, to, units })}
  submitting={send.isPending}
  result={chain && <TxSignature label="보내기" status={chain.ok ? "success" : "failed"}
    signature={chain.signature} explorerUrl={chain.explorerUrl} source={chain.source}
    rejection={chain.error && { layer: chain.error.layer, code: chain.error.code, log: chain.error.hookLog }} />} />`}
      >
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-lg bg-surface p-4">
            <TransferFormDemo />
          </div>
          <TxSignature
            label="데모 투자자 X 에게 10주 보내기"
            status="failed"
            signature={investor.sigReject}
            explorerUrl={investor.explorer}
            time="01:24"
            rejection={{
              layer: "hook",
              code: "RECIPIENT_NOT_WHITELISTED",
              log: "BUSTAR_HOOK_REJECT code=RECIPIENT_NOT_WHITELISTED amount=10",
            }}
          />
        </div>
      </Demo>

      <Demo
        id="c-share"
        title="ShareLinkCard"
        note="공유 보상은 예매 · 방문에만 — 청약 권유 대가 없음(늘 보인다)"
        code={`<ShareLinkCard url={link?.url} onCreate={create} creating={isPending}
  onShare={() => shareLink({ title: ev.name, url: link.url })}
  bookings={stats.bookings} tickets={stats.tickets} rewardNote={link?.reward.note} />`}
      >
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <ShareLinkCard url={investor.shareUrl} onShare={() => {}} bookings={3} tickets={5} />
          <ShareLinkCard onCreate={() => {}} />
        </div>
      </Demo>
    </Section>
  );
}
