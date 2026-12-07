import {
  AppHeader,
  ApprovalItem,
  Badge,
  Button,
  Card,
  CardHeader,
  ChainAddress,
  ConfirmDialog,
  DataNotice,
  Field,
  FlagBadge,
  formatShares,
  formatWon,
  Input,
  KycBadge,
  ReconcileSummary,
  Sidebar,
  StatTile,
  Table,
  TBody,
  TD,
  TH,
  THead,
  TR,
  TxSignature,
  txStatus,
  Wordmark,
} from "@bustar/ui";
import { PlugZap } from "lucide-react";
import { type ReactNode, useState } from "react";
import { allocationRows, investor, kycQueue, wave27 } from "../data/wave27";

const done = "done" as const;

function sidebar(value: string) {
  return [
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
        { id: "kyc", label: "KYC · 허가 목록", ...(value === "kyc" ? {} : { status: done }) },
        { id: "subscribe", label: "청약 · 배정" },
        { id: "sales", label: "매출 연동" },
        { id: "settle", label: "정산 · 분배" },
        { id: "disclose", label: "공시" },
      ],
    },
  ];
}

function ConsoleFrame({
  value,
  title,
  actions,
  who,
  children,
}: {
  value: string;
  title: string;
  actions?: ReactNode;
  who: string;
  children: ReactNode;
}) {
  return (
    <div className="flex h-dvh bg-bg">
      <Sidebar
        groups={sidebar(value)}
        value={value}
        label="운영 콘솔 메뉴"
        header={
          <div className="flex flex-col">
            <Wordmark size="sm" />
            <span className="text-2xs text-fg-muted">Operations Console</span>
          </div>
        }
        footer={
          <div className="flex flex-col gap-1 text-xs">
            <span className="font-semibold text-fg">{who}</span>
            <span className="text-fg-muted">데모 계정</span>
          </div>
        }
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <AppHeader
          variant="console"
          title={title}
          subtitle={`${wave27.code} · ${wave27.title}`}
          actions={actions}
        />
        <main className="flex-1 overflow-y-auto">
          <div className="mx-auto grid max-w-content grid-cols-12 gap-5 p-6">{children}</div>
          <DataNotice items={["화면 예시", "가상 데이터", "모의 연동", "Solana devnet"]} />
        </main>
      </div>
    </div>
  );
}

/** 콘솔 · KYC 대기 · 승인/철회 — design.md 12.14 (플랫폼 운영자). confirm 이면 승인 확인 창을 연 상태 */
export function ConsoleKyc({ confirm = false }: { confirm?: boolean }) {
  const [open, setOpen] = useState(confirm);
  return (
    <ConsoleFrame
      value="kyc"
      title="KYC · 허가 목록"
      who="플랫폼 운영자(BUSTAR)"
      actions={
        <>
          <FlagBadge kind="mock" label="데모 KYC · 실제 신원 확인 아님" />
          <FlagBadge kind="virtual" />
        </>
      }
    >
      <Card className="col-span-8" padding="lg">
        <CardHeader
          eyebrow="OPERATE · KYC"
          title="확인을 기다리는 신청"
          level={2}
          meta="승인하면 허가 목록 등록 · 토큰 계정 잠김 풀림(devnet)"
        />
        <Table caption="KYC 신청 목록" captionHidden density="compact">
          <THead>
            <TR>
              <TH>신청</TH>
              <TH>투자자 · 지갑</TH>
              <TH>상태</TH>
              <TH numeric>투자한도(원)</TH>
              <TH>
                <span className="sr-only">행동</span>
              </TH>
            </TR>
          </THead>
          <TBody>
            {kycQueue.map((k) => (
              <TR key={k.id}>
                <TD className="whitespace-nowrap tabular-nums text-fg-muted">{k.at}</TD>
                <TD>
                  <span className="flex flex-col gap-0.5">
                    <span className="font-semibold text-fg">{k.who}</span>
                    <ChainAddress address={k.wallet} />
                  </span>
                </TD>
                <TD>
                  <KycBadge status={k.status} />
                </TD>
                <TD numeric>{k.status === "none" ? "—" : "5,000,000"}</TD>
                <TD>
                  <div className="flex justify-end gap-1.5 whitespace-nowrap">
                    {k.status === "pending" && (
                      <>
                        <Button size="sm" onClick={() => setOpen(true)}>
                          KYC 승인
                        </Button>
                        <Button size="sm" variant="secondary">
                          반려
                        </Button>
                      </>
                    )}
                    {k.status === "verified" && (
                      <Button size="sm" variant="danger">
                        철회
                      </Button>
                    )}
                    {k.status === "none" && (
                      <span className="text-2xs text-fg-muted">신청 없음 · 비인가 지갑</span>
                    )}
                  </div>
                </TD>
              </TR>
            ))}
          </TBody>
        </Table>
        <p className="m-0 mt-3 text-xs text-fg-body">
          Google 계정의 이름 · 이메일은 가려서 보입니다(데모 비밀번호가 공개라서). 비인가 지갑(데모
          투자자 X)은 승인할 수 없습니다 — 이 지갑으로 보낸 전송은 Transfer Hook 이 거부합니다(허가
          목록 밖).
        </p>
      </Card>
      <div className="col-span-4 flex flex-col gap-3">
        <TxSignature
          label="KYC 승인 · 데모 투자자 B"
          status="success"
          signature={investor.sigKyc}
          explorerUrl={investor.explorer}
          commitment="confirmed"
          slot={529_811_902}
          time="12.06 00:49"
        >
          <p className="m-0 text-xs text-fg-body">
            허가 목록 추가 · 토큰 계정 잠김 풀림 · 한도 500주
          </p>
        </TxSignature>
        <TxSignature label="KYC 승인 · 데모 투자자 A" status="pending" />
        <Card tone="inset" padding="md">
          <p className="m-0 text-xs text-fg-body">
            권리의 정본은 전자등록 계좌부이고, 솔라나는 실행 · 투명성 기록입니다.
          </p>
        </Card>
      </div>
      <ConfirmDialog
        open={open}
        onClose={() => setOpen(false)}
        title="이 투자자의 KYC 를 승인할까요?"
        description={`${kycQueue[0]?.who ?? ""} · 투자한도 500만 원(데모)`}
        confirmLabel="KYC 승인"
        onConfirm={() => setOpen(false)}
      >
        <div className="flex flex-col gap-3">
          <p className="m-0 text-sm text-fg-body">
            승인하면 발행된 종목마다 이 지갑이 허가 목록에 오르고 토큰 계정 잠김이 풀립니다(Solana
            devnet). 청약 중인 종목({wave27.code})은 배정분을 보낼 때 올립니다. 데모 KYC 라 실제
            신원 확인은 하지 않습니다.
          </p>
          <Field
            label="투자한도(데모)"
            hint="토큰 수량(1주 단위 버림)으로 바꿔 허가 목록에 적습니다."
          >
            <Input size="sm" defaultValue="5,000,000" suffix="원" inputMode="numeric" />
          </Field>
        </div>
      </ConfirmDialog>
    </ConsoleFrame>
  );
}

/**
 * 콘솔 · 청약 · 배정(Maker/Checker) — design.md 12.14. role=broker 는 요청한 증권사(Maker) 화면,
 * role=operator 는 승인할 신탁(Checker) 화면(D-49 — 배정 승인은 신탁)
 */
export function ConsoleAllocation({ role = "operator" }: { role?: "broker" | "operator" }) {
  const checker = role === "operator";
  return (
    <ConsoleFrame
      value="subscribe"
      title="청약 · 배정"
      who={checker ? "신탁사 A (가상)" : "증권사 A (가상)"}
      actions={
        <>
          <FlagBadge kind="virtual" />
          <FlagBadge kind="mock" label="신탁 · 모의 연동" />
        </>
      }
    >
      <div className="col-span-12 grid grid-cols-4 gap-3">
        <StatTile label="청약 합계" value="52,000" unit="주" sub="5.2억 원 · 신탁 보관(모의)" />
        <StatTile label="모집 수량" value="40,000" unit="주" sub="1주 1만 원 · 4억 원" />
        <StatTile label="경쟁률" value="1.3" unit="배" sub="초과청약 → 안분 배정" />
        <StatTile
          label="배정 비율"
          value="76.9"
          unit="%"
          sub="1주 단위 버림 · 환급 1.2억 원(모의)"
        />
      </div>
      <Card className="col-span-8" padding="lg">
        <CardHeader
          eyebrow="OPERATE · 청약 · 배정"
          title="청약자별 배정"
          level={2}
          meta={<FlagBadge kind="virtual" label="배정 결과 시드" />}
        />
        <Table caption="청약자별 청약 · 배정 · 환급" captionHidden density="compact">
          <THead>
            <TR>
              <TH>투자자</TH>
              <TH numeric>청약(주)</TH>
              <TH numeric>배정(주)</TH>
              <TH numeric>배정 금액(원)</TH>
              <TH numeric>환급(원)</TH>
              <TH>토큰</TH>
            </TR>
          </THead>
          <TBody>
            {allocationRows.map((r) => {
              const t = r.tx === "offchain" ? null : txStatus[r.tx];
              return (
                <TR key={r.who}>
                  <TD strong>
                    <span className="flex flex-col">
                      {r.who}
                      {r.wallet && <ChainAddress address={r.wallet} />}
                    </span>
                  </TD>
                  <TD numeric>{r.applied.toLocaleString("ko-KR")}</TD>
                  <TD numeric>{r.allocated.toLocaleString("ko-KR")}</TD>
                  <TD numeric>{r.amount.toLocaleString("ko-KR")}</TD>
                  <TD numeric>{r.refund.toLocaleString("ko-KR")}</TD>
                  <TD>
                    {t ? (
                      <Badge tone={t.tone} icon={<t.Icon />}>
                        {t.label}
                      </Badge>
                    ) : (
                      <Badge tone="neutral" icon={<PlugZap />}>
                        계좌부 · 모의
                      </Badge>
                    )}
                  </TD>
                </TR>
              );
            })}
          </TBody>
        </Table>
        <p className="m-0 mt-3 text-xs text-fg-body">
          합계 {formatShares(52_000)} 청약 → {formatShares(40_000)} 배정 · 환급{" "}
          {formatWon(120_000_000, { style: "exact" })}(모의). 값은 백엔드 배정 결과 — 화면이 안분을
          계산하지 않는다.
        </p>
      </Card>
      <div className="col-span-4 flex flex-col gap-3">
        <Card padding="md">
          <CardHeader eyebrow="MAKER / CHECKER" title="결재" level={2} />
          <ApprovalItem
            code="APR-0419"
            title="배정 확정 · 초과청약 1.3배 안분"
            maker="증권사 A (가상)"
            checker="신탁사 A (가상)"
            status="waiting"
            detail="청약 52,000주 → 배정 40,000주 · 환급 1.2억 원(모의)"
            time="07.20 17:40"
            {...(checker
              ? {
                  actions: (
                    <>
                      <Button size="sm">승인</Button>
                      <Button size="sm" variant="secondary">
                        반려
                      </Button>
                    </>
                  ),
                }
              : {
                  actionNote:
                    "요청한 사람(Maker)은 승인할 수 없습니다. 신탁(Checker) 계정으로 승인합니다.",
                })}
          />
        </Card>
        <TxSignature
          label="배정분 전송 · 데모 투자자 A 40주"
          status="success"
          signature={investor.sigToken}
          explorerUrl={investor.explorer}
          commitment="confirmed"
          slot={529_812_101}
          time="07.20 18:02"
        />
        <Card padding="md">
          <CardHeader eyebrow="RECONCILE" title="3자 대사" level={2} />
          <ReconcileSummary
            items={[
              { label: "전자등록 계좌부", value: "40,000주", meta: <FlagBadge kind="mock" /> },
              { label: "Solana 공급량", value: "40,000" },
              { label: "신탁 청약금", value: "4.0억 원", meta: <FlagBadge kind="mock" /> },
            ]}
            matched
            time="2027.07.20 18:05"
          />
        </Card>
      </div>
    </ConsoleFrame>
  );
}
