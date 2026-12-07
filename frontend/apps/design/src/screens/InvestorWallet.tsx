import {
  AppHeader,
  BottomNav,
  Button,
  Card,
  CardHeader,
  Checkbox,
  DataNotice,
  EmptyState,
  HoldingRow,
  IconButton,
  KycBadge,
  type KycState,
  KycStatus,
  TransferSheet,
  TxSignature,
  VkrwBalance,
  WalletCard,
} from "@bustar/ui";
import { Home, PieChart, RefreshCw, Send, Ticket, Wallet } from "lucide-react";
import { type ReactNode, useState } from "react";
import { investor, wave27 } from "../data/wave27";

export const investorTabs = [
  { id: "home", label: "홈", icon: <Home /> },
  { id: "portfolio", label: "내 투자", icon: <PieChart /> },
  { id: "booking", label: "예매", icon: <Ticket /> },
  { id: "wallet", label: "내 지갑", icon: <Wallet /> },
];

/** 하단 탭이 있는 투자자 앱 화면의 틀(갤러리 예시) */
export function TabFrame({
  title,
  tab,
  actions,
  children,
}: {
  title: ReactNode;
  tab: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto flex min-h-dvh max-w-app flex-col bg-bg">
      <AppHeader title={title} actions={actions} />
      <main className="flex flex-1 flex-col gap-4 px-4 pt-4 pb-6">{children}</main>
      <DataNotice items={["화면 예시", "가상 데이터", "모의 연동", "Solana devnet"]} />
      <div aria-hidden className="box-content h-(--bx-bottomnav-h) pb-safe" />
      <BottomNav items={investorTabs} value={tab} />
    </div>
  );
}

export type TransferDemo = "none" | "form" | "rejected" | "frozen" | "success";

function TransferResult({ kind }: { kind: TransferDemo }) {
  if (kind === "success")
    return (
      <TxSignature
        label="데모 투자자 B 에게 10주 보내기"
        status="success"
        signature={investor.sigToken}
        explorerUrl={investor.explorer}
        commitment="confirmed"
        slot={529_812_310}
        time="01:24"
      >
        <p className="m-0 text-xs text-fg-body">
          받는 지갑 보유 <span className="tabular-nums">0주 → 10주</span> · 내 보유{" "}
          <span className="tabular-nums">40주 → 30주</span>
        </p>
      </TxSignature>
    );
  if (kind === "frozen")
    return (
      <TxSignature
        label="데모 투자자 X 에게 10주 보내기"
        status="failed"
        signature={investor.sigReject}
        explorerUrl={investor.explorer}
        time="01:24"
        rejection={{
          layer: "token-2022",
          code: "ACCOUNT_FROZEN",
          side: "recipient",
          log: "Program log: Error: Account is frozen",
        }}
      />
    );
  return (
    <TxSignature
      label="데모 투자자 X 에게 10주 보내기"
      status="failed"
      signature={investor.sigReject}
      explorerUrl={investor.explorer}
      commitment="confirmed"
      slot={529_812_377}
      time="01:24"
      rejection={{
        layer: "hook",
        code: "RECIPIENT_NOT_WHITELISTED",
        log: "BUSTAR_HOOK_REJECT code=RECIPIENT_NOT_WHITELISTED wallet=DEMo…xX3 amount=10",
      }}
    >
      <p className="m-0 text-xs text-fg-body">
        잔고 변화 없음 · 내 보유 <span className="tabular-nums">40주</span> 그대로
      </p>
    </TxSignature>
  );
}

/**
 * 투자자 앱 · 내 지갑 — design.md 12.10(지갑 · KYC · 보유 · 받은 분배 · 보내기).
 * kyc 로 KYC 상태(12.9), sheet 로 보내기 시트(form · rejected(Hook) · frozen(동결) · success)를 연다.
 */
export function InvestorWallet({
  kyc = "verified",
  sheet = "none",
}: {
  kyc?: KycState;
  sheet?: TransferDemo;
}) {
  const verified = kyc === "verified";
  // 보유는 KYC 완료 · 철회(잠김) 때. 보내기는 KYC 완료 + 보유가 있을 때만(api.md §5.3.6 — 아니면 403 KYC_REQUIRED).
  // 받는 쪽이 허가 목록 밖인 것은 화면이 막지 않는다 — 체인이 거부(12.10)
  const hasHoldings = verified || kyc === "revoked";
  const canSend = verified && hasHoldings;
  const sendWhy = !verified
    ? "KYC 가 승인되면 보낼 수 있습니다."
    : hasHoldings
      ? null
      : "보낼 종목 토큰이 없습니다.";
  const [open, setOpen] = useState(sheet !== "none");
  const [to, setTo] = useState(sheet === "form" ? "" : investor.walletX);
  const [units, setUnits] = useState(sheet === "form" ? "" : "10");
  const [asset, setAsset] = useState("WAVE-27");
  const [ack, setAck] = useState(false);
  const result = sheet === "none" || sheet === "form" ? undefined : sheet;
  return (
    <TabFrame
      title="내 지갑"
      tab="wallet"
      actions={<IconButton label="새로 읽기" icon={<RefreshCw />} />}
    >
      <WalletCard
        publicKey={investor.wallet}
        explorerUrl={investor.explorer}
        owner={investor.email}
        basis="chain"
        readAt={investor.readAt}
        slot={investor.slot}
        actions={
          <div className="flex flex-col items-start gap-1.5">
            <Button
              variant="secondary"
              iconStart={<Send />}
              disabled={!canSend}
              aria-describedby={sendWhy ? "send-why" : undefined}
              onClick={() => setOpen(true)}
            >
              보내기
            </Button>
            {sendWhy && (
              <p id="send-why" className="m-0 text-xs text-fg-muted">
                {sendWhy}
              </p>
            )}
          </div>
        }
      />

      {verified ? (
        <Card padding="sm" className="flex flex-wrap items-center justify-between gap-2 px-4">
          <span className="flex items-center gap-2 text-sm font-semibold text-fg">
            투자자 확인(KYC)
            <KycBadge status="verified" />
          </span>
          <span className="text-xs text-fg-body">
            투자한도 500만 원 · 데모 KYC — 실제 신원 확인 아님
          </span>
        </Card>
      ) : (
        <KycStatus
          status={kyc}
          requestedAt={investor.kycRequestedAt}
          decidedAt={investor.kycDecidedAt}
          {...(kyc === "rejected"
            ? { reason: "데모 반려 예시 — 같은 지갑으로 신청이 두 번 들어왔습니다." }
            : {})}
          {...(kyc === "revoked"
            ? { reason: "플랫폼 운영자(BUSTAR)가 데모 시연을 위해 KYC 를 철회했습니다." }
            : {})}
          action={
            kyc === "none" || kyc === "rejected" ? (
              <>
                <Checkbox
                  checked={ack}
                  onCheckedChange={setAck}
                  label="데모 KYC 임을 확인했습니다"
                  description="실제 신원 정보를 넣지 않습니다."
                />
                <Button block disabled={!ack}>
                  {kyc === "rejected" ? "다시 신청하기" : "KYC 신청하기"}
                </Button>
              </>
            ) : undefined
          }
        />
      )}

      <Card>
        <CardHeader title="보유 종목" level={2} className="mb-0" />
        {hasHoldings ? (
          <HoldingRow
            name={wave27.title}
            code={wave27.code}
            href="?screen=investor"
            units={40}
            amount={400_000}
            frozen={kyc === "revoked"}
            whitelisted={kyc !== "revoked"}
            evidence={{
              signature: investor.sigToken,
              explorerUrl: investor.explorer,
              source: "live",
              label: "배정분 받은 서명",
            }}
            basis="chain"
            readAt={investor.readAt}
          />
        ) : (
          <EmptyState
            className="py-6"
            title="아직 보유한 종목 토큰이 없습니다"
            description="청약이 배정되면 여기에 들어옵니다."
          />
        )}
      </Card>

      <Card>
        <VkrwBalance
          amount={verified ? investor.payout : 0}
          source={verified ? "WAVE-27 정산 분배 · 1주당 11,420 vKRW × 40주" : undefined}
          evidence={
            verified ? { signature: investor.sigDist, explorerUrl: investor.explorer } : null
          }
          walletBalance={verified ? investor.walletVkrw : undefined}
          basis="chain"
          readAt={investor.readAt}
        />
      </Card>

      <p className="m-0 text-xs text-fg-body">
        권리의 정본은 전자등록 계좌부이고, 솔라나는 실행 · 투명성 기록입니다.
      </p>

      <TransferSheet
        open={open}
        onClose={() => setOpen(false)}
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
        onSubmit={() => {}}
        result={result ? <TransferResult kind={result} /> : undefined}
        resultActions={
          result ? (
            <div className="grid grid-cols-2 gap-2">
              <Button variant="secondary" size="lg" onClick={() => setOpen(false)}>
                닫기
              </Button>
              <Button size="lg">다시 보내기</Button>
            </div>
          ) : undefined
        }
      />
    </TabFrame>
  );
}
