import {
  AppHeader,
  ApprovalItem,
  Button,
  Card,
  CardHeader,
  Checkbox,
  ConfirmDialog,
  DataNotice,
  DrawdownSteps,
  FlagBadge,
  FundFlow,
  MakerChecker,
  Sidebar,
  StatTile,
  TrustLedger,
  WaterfallBar,
  Wordmark,
} from "@bustar/ui";
import { type ReactNode, useState } from "react";
import { brf27, waterfall85 } from "../data/brf27";
import {
  drawdownSteps,
  drawdownTotal,
  TRUSTEE_NAME,
  trustLedgerEntries,
  trustLedgerSummary,
} from "../data/trust";

export type TrustScreen = "ledger" | "drawdown" | "settlement";
type Role = "trustee" | "issuer";

const done = "done" as const;

const ROLE_NAME: Record<Role, string> = {
  trustee: "신탁사 A (가상)",
  issuer: "발행인(SPC)",
};

function sidebar() {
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
      label: "TRUST · 신탁",
      items: [
        { id: "ledger", label: "신탁 계좌" },
        { id: "drawdown", label: "사업비 인출" },
        { id: "settlement", label: "정산 확정" },
      ],
    },
    {
      label: "OPERATE",
      items: [
        { id: "kyc", label: "KYC · 허가 목록" },
        { id: "subscribe", label: "청약 · 배정" },
        { id: "sales", label: "매출 연동" },
        { id: "settle", label: "정산 · 분배" },
      ],
    },
  ];
}

const TITLE: Record<TrustScreen, string> = {
  ledger: "신탁 계좌",
  drawdown: "사업비 인출",
  settlement: "정산 확정",
};

const FLOW: Record<TrustScreen, string> = {
  ledger: "payout",
  drawdown: "drawdown",
  settlement: "settle",
};

function Frame({ view, role, children }: { view: TrustScreen; role: Role; children: ReactNode }) {
  return (
    <div className="flex h-dvh bg-bg">
      <Sidebar
        groups={sidebar()}
        value={view}
        label="콘솔 메뉴"
        header={
          <div className="flex flex-col">
            <Wordmark size="sm" />
            <span className="text-2xs text-fg-muted">Back Office</span>
          </div>
        }
        footer={
          <div className="flex flex-col gap-1 text-xs">
            <span className="font-semibold text-fg">
              {ROLE_NAME[role]} · {role === "trustee" ? "Checker" : "Maker"}
            </span>
            <span className="text-fg-muted">데모 계정</span>
          </div>
        }
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <AppHeader
          variant="console"
          title={TITLE[view]}
          subtitle={`${brf27.code} · ${brf27.title} · 발행인(SPC) 삼락글로벌스테이지 유한회사(가상)`}
          actions={
            <>
              <FlagBadge kind="mock" label="신탁 · 모의 연동" />
              <FlagBadge kind="virtual" />
            </>
          }
        />
        <main className="flex-1 overflow-y-auto">
          <div className="mx-auto flex max-w-content flex-col gap-5 p-6">
            <FundFlow current={FLOW[view]} />
            {children}
          </div>
          <DataNotice items={["화면 예시", "가상 데이터", "신탁 · 모의 연동", "Solana devnet"]} />
        </main>
      </div>
    </div>
  );
}

function DrawdownView({ role }: { role: Role }) {
  const [confirm, setConfirm] = useState(false);
  const steps = drawdownSteps("m2-requested").map((s) => {
    if (s.key === "m2") {
      return role === "trustee"
        ? {
            ...s,
            actions: (
              <>
                <Button onClick={() => setConfirm(true)}>인출 승인</Button>
                <Button variant="secondary">반려</Button>
              </>
            ),
          }
        : {
            ...s,
            actionNote: "요청한 계정은 승인할 수 없습니다. 신탁 계정으로 승인합니다.",
          };
    }
    if (s.key === "m3") return { ...s, actionNote: "M2 승인 뒤에 요청할 수 있습니다." };
    return s;
  });
  return (
    <div className="grid grid-cols-12 gap-5">
      <div className="col-span-8">
        <DrawdownSteps total={drawdownTotal} drawn={80_000_000} steps={steps} />
      </div>
      <div className="col-span-4 flex flex-col gap-3">
        <StatTile label="신탁 잔액" value="15.35" unit="억 원" sub="1,535,000,000원 · M2 승인 전" />
        <Card padding="md">
          <CardHeader eyebrow="DOWNSIDE" title="하방 방어 장치" level={2} />
          <ol className="m-0 flex list-decimal flex-col gap-1.5 pl-5 text-sm text-fg-body">
            <li>신탁 보관 — 청약금 · 출자금 · 매출금 분리 보관(모의)</li>
            <li>마일스톤 인출 — 발행인 요청 → 신탁 승인 뒤에만</li>
            <li>관객 선순위 — 금융사 후순위 8.32억이 손실을 먼저 흡수</li>
          </ol>
          <p className="m-0 mt-3 text-sm font-semibold text-fg">
            손실 가능성을 줄이는 구조일 뿐 원금은 보장되지 않습니다.
          </p>
        </Card>
      </div>
      <ConfirmDialog
        open={confirm}
        onClose={() => setConfirm(false)}
        onConfirm={() => setConfirm(false)}
        title="M2 사업비 8.17억 원 인출을 승인할까요?"
        confirmLabel="인출 승인"
      >
        <p className="m-0">
          승인하면 신탁에서 위탁 운영사 기획사 A (가상)로 817,000,000원이 나갑니다(모의). 금융사 A
          확인(모의)이 함께 기록됩니다.
        </p>
      </ConfirmDialog>
    </div>
  );
}

function SettlementView({ role }: { role: Role }) {
  const [checked, setChecked] = useState(true);
  return (
    <div className="grid grid-cols-12 gap-5">
      <Card className="col-span-8" padding="lg">
        <CardHeader eyebrow="SETTLEMENT · D+45" title="정산 근거 — 판매 마감" level={2} />
        <div className="mt-4 grid grid-cols-4 gap-3">
          <StatTile label="업그레이드권 판매율" value="85" unit="%" sub="42,500장 / 50,000장" />
          <StatTile label="회수재원" value="31.78" unit="억 원" sub="3,177,650,000원" />
          <StatTile label="사업비" value="24.32" unit="억 원" sub="M1~M4 인출 합계" />
          <StatTile label="사업 손익" value="+7.46" unit="억 원" sub="745,650,000원" />
        </div>
        <WaterfallBar
          className="mt-6"
          title="회수재원 배분 순서(워터폴)"
          segments={waterfall85}
          revenue={brf27.base.revenue}
          cost={brf27.cost}
        />
      </Card>
      <div className="col-span-4 flex flex-col gap-3">
        <Card padding="md">
          <CardHeader eyebrow="MAKER / CHECKER" title="결재" level={2} />
          <ApprovalItem
            code="STL-0001"
            title="정산 확정 · 회수재원 3,177,650,000원"
            maker="발행인(SPC)"
            checker="신탁사 A (가상)"
            status="waiting"
            detail="판매 마감 확인 · 업그레이드권 판매율 85%"
            time="11.17 10:00"
            {...(role === "trustee"
              ? { actions: <Button size="sm">정산 확정</Button> }
              : {
                  actionNote:
                    "요청한 사람(Maker)은 확정할 수 없습니다. 신탁(Checker) 계정으로 확정합니다.",
                })}
          />
          <MakerChecker
            status="requested"
            maker={{ who: "발행인(SPC)", at: "2027.11.17 10:00" }}
            checker={{ who: TRUSTEE_NAME }}
            className="pt-3"
          />
        </Card>
        {role === "issuer" && (
          <Card padding="md">
            <CardHeader title="정산 요청(Maker)" level={2} />
            <Checkbox
              label="판매 마감을 확인했습니다"
              description="마지막 판매 배치(D-DAY)가 원장에 들어간 뒤 요청합니다."
              checked={checked}
              onCheckedChange={setChecked}
              disabled
            />
            <p className="m-0 mb-3 text-sm text-fg-body">
              정산을 요청했습니다(2027.11.17 10:00) — 신탁 확정을 기다립니다.
            </p>
            <Button block disabled>
              정산 요청됨
            </Button>
          </Card>
        )}
        <p className="m-0 text-xs text-fg-body">
          확정 뒤 관객 분배 · 소각은 플랫폼 운영자(BUSTAR)가 체인에서 실행하고, 금융사 · 운영사 ·
          부산 축제기금 몫은 신탁 지급(모의)으로 나갑니다.
        </p>
      </div>
    </div>
  );
}

/** 콘솔 TRUST · 신탁 — design.md 12.19 의 예시(D-49) */
export function ConsoleTrust({
  view = "drawdown",
  role = "trustee",
}: {
  view?: TrustScreen;
  role?: Role;
}) {
  return (
    <Frame view={view} role={role}>
      {view === "ledger" && (
        <TrustLedger
          trustee={TRUSTEE_NAME}
          asOf="2027.11.17 18:00 기준"
          summary={trustLedgerSummary}
          entries={trustLedgerEntries}
          highlightId="t13"
          footer="청산 뒤 잔액 5,000원(끝전) — 원장 잔액 = 신탁 잔고(모의) 일치 · 2027.11.17 18:00"
        />
      )}
      {view === "drawdown" && <DrawdownView role={role} />}
      {view === "settlement" && <SettlementView role={role} />}
    </Frame>
  );
}
