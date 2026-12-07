import {
  AppHeader,
  Badge,
  Button,
  Card,
  CardHeader,
  ChainAddress,
  DataNotice,
  FlagBadge,
  SellThroughChart,
  SettlementSummary,
  Sidebar,
  StatTile,
  Wordmark,
  ZoneBadge,
} from "@bustar/ui";
import { CheckCircle2, Plus } from "lucide-react";
import { salesSeries, settlement, txUrl, wave27 } from "../data/wave27";

const done = "done" as const;

const sidebarGroups = [
  {
    label: "ISSUE",
    items: [
      { id: "register", label: "행사 등록", status: done },
      { id: "score", label: "STAR Score", step: 1, status: done },
      { id: "structure", label: "구조 설계", step: 2, status: done },
      { id: "filing", label: "증권신고서", step: 3, status: done },
      { id: "ad", label: "광고 심사", step: 4, status: done },
      { id: "approve", label: "승인 · 제출", step: 5, status: done },
    ],
  },
  {
    label: "OPERATE",
    items: [
      { id: "subscribe", label: "청약 · 배정", status: done },
      { id: "sales", label: "매출 연동", status: done },
      { id: "settle", label: "정산 · 분배" },
      { id: "disclose", label: "공시" },
    ],
  },
];

const markers = [
  {
    value: wave27.lossStart,
    label: "원금 손실 시작",
    tone: "danger" as const,
    valueLabel: "37.5% 미만",
  },
  { value: wave27.breakEven, label: "손익분기", tone: "warning" as const },
];

const mint = "DEMoMintxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx1";

/** 운영 콘솔 · S8 판매율 공시 + S9 정산 · 분배 · 소각 — design.md 12.6 · 12.7 의 예시 */
export function ConsoleSettle() {
  return (
    <div className="flex h-dvh bg-bg">
      <Sidebar
        groups={sidebarGroups}
        value="settle"
        label="운영 콘솔 메뉴"
        header={
          <div className="flex flex-col">
            <Wordmark size="sm" />
            <span className="text-2xs text-fg-muted">Operations Console</span>
          </div>
        }
        footer={
          <div className="flex flex-col gap-1 text-xs">
            <span className="font-semibold text-fg">플랫폼 운영자(BUSTAR)</span>
            <span className="text-fg-muted">데모 계정</span>
          </div>
        }
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <AppHeader
          variant="console"
          title="정산 · 분배 · 소각"
          subtitle={`${wave27.code} · ${wave27.title}`}
          actions={
            <>
              <FlagBadge kind="virtual" />
              <Badge tone="success" size="md" icon={<CheckCircle2 />}>
                소각 · 종료
              </Badge>
              <Button variant="secondary" size="sm" iconStart={<Plus />} disabled>
                가상 판매 넣기
              </Button>
              <span className="text-xs text-fg-muted">종료된 종목에는 판매를 넣을 수 없습니다</span>
            </>
          }
        />
        <main className="flex-1 overflow-y-auto">
          <div className="mx-auto grid max-w-content grid-cols-12 gap-5 p-6">
            <Card className="col-span-8" padding="lg">
              <CardHeader
                eyebrow="S8 · 판매율 공시"
                title="티켓 판매율"
                level={2}
                meta="가상 판매 배치마다 갱신"
              />
              <SellThroughChart
                title="판매율 추이"
                points={salesSeries}
                markers={markers}
                meta={
                  <>
                    <FlagBadge kind="virtual" label="가상 예매 데이터" />
                    <FlagBadge kind="mock" label="예매처 · 모의 연동" />
                  </>
                }
                status={<ZoneBadge zone="profit" />}
                footnote="13,600장 / 16,000장 · 배치 4/4 · 다음 배치 없음 — 점은 백엔드 sales.history 값"
              />
            </Card>
            <div className="col-span-4 flex flex-col gap-3">
              <StatTile
                label="티켓 판매율"
                value="85"
                unit="%"
                sub="13,600장 / 16,000장"
                meta={<FlagBadge kind="mock" label="예매처" />}
              />
              <StatTile label="손익분기 판매율" value="65.3" unit="%" tone="risk" />
              <StatTile
                label="원금 손실 시작"
                value="37.5"
                unit="% 미만"
                tone="risk"
                sub="후순위 2억 원 소진 뒤"
              />
              <StatTile
                label="정산 원장 합계"
                value="892,000,000원"
                sub="티켓 · 협찬 · F&B · MD"
                meta={<FlagBadge kind="virtual" />}
              />
            </div>

            <Card className="col-span-8" padding="lg">
              <SettlementSummary
                title="S9 · 정산 요약"
                meta={
                  <>
                    <FlagBadge kind="virtual" />
                    <FlagBadge kind="mock" label="PG · 예매처 모의 연동" />
                  </>
                }
                asOf="2026.12.05 23:19"
                ledger={settlement.ledger}
                ledgerMeta={<FlagBadge kind="virtual" label="가상 예매 데이터" />}
                allocation={settlement.allocation}
                perUnit={settlement.perUnit}
                preBurn={{
                  status: "success",
                  signature: settlement.preBurn.signature,
                  explorerUrl: txUrl(settlement.preBurn.signature),
                }}
                offChain={settlement.offChain}
                distribution={settlement.distribution}
                payouts={settlement.payouts.map((p) => ({
                  ...p,
                  status: "success" as const,
                  explorerUrl: txUrl(p.signature),
                }))}
                payoutTotal={settlement.payoutTotal}
                dust={settlement.dust}
                burn={{
                  status: "success",
                  signature: settlement.burn.signature,
                  explorerUrl: txUrl(settlement.burn.signature),
                  supplyBefore: settlement.burn.supplyBefore,
                  supplyAfter: settlement.burn.supplyAfter,
                  supplyExplorerUrl: settlement.distribution.explorerUrl,
                  time: settlement.burn.time,
                  complete: true,
                }}
              />
            </Card>
            <div className="col-span-4 flex flex-col gap-3">
              <Card padding="md">
                <CardHeader eyebrow="EVIDENCE" title="체인 증거" level={2} />
                <div className="flex flex-col gap-3">
                  <ChainAddress
                    label="종목 mint"
                    address={mint}
                    explorerUrl={`https://explorer.solana.com/address/${mint}?cluster=devnet`}
                  />
                  <ChainAddress
                    label="분배 기록 계정"
                    address={settlement.distribution.address}
                    explorerUrl={settlement.distribution.explorerUrl}
                    network="devnet"
                  />
                  <p className="m-0 text-xs text-fg-body">
                    권리의 정본은 전자등록 계좌부이고, 솔라나는 실행 · 투명성 기록입니다.
                  </p>
                </div>
              </Card>
              <Card padding="md" tone="inset">
                <p className="m-0 text-xs text-fg-body">
                  수치는 docs/api.md §5.6 · §5.7 의 WAVE-27 예시(판매율 85% · +14.2% · 1주당
                  11,420원). 서명 · 주소는 예시이고 실제 값은 백엔드 · 게이트웨이 응답이다.
                </p>
              </Card>
            </div>
          </div>
          <DataNotice items={["화면 예시", "가상 데이터", "모의 연동", "원금 비보장 상품"]} />
        </main>
      </div>
    </div>
  );
}
