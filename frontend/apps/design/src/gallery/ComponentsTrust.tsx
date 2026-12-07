import {
  ApprovalItem,
  Button,
  Card,
  Checkbox,
  DrawdownSteps,
  FundFlow,
  MakerChecker,
  RadioCardGroup,
  TrustChannelTag,
  TrustLedger,
} from "@bustar/ui";
import { BriefcaseBusiness, Building2, Vault, Wrench } from "lucide-react";
import { useState } from "react";
import {
  drawdownSteps,
  drawdownTotal,
  TRUSTEE_NAME,
  trustLedgerEntries,
  trustLedgerMidEntries,
  trustLedgerMidSummary,
  trustLedgerSummary,
} from "../data/trust";
import { Demo, Label, Row, Section } from "./Demo";

/** 콘솔 역할 카드(D-49 · design.md 1.2) — 순서는 데모 흐름 순 */
export const roleOptions = [
  {
    value: "issuer",
    label: "발행인(SPC)",
    sub: "issuer",
    description: "등록 · 구조 · 신고서 · 사업비 인출 요청 · 정산 요청(Maker)",
    icon: <Building2 />,
  },
  {
    value: "broker",
    label: "증권사 A (가상)",
    sub: "broker",
    description: "광고 · 신고서 승인(Checker) · 청약 열기 · 배정 요청",
    icon: <BriefcaseBusiness />,
  },
  {
    value: "trustee",
    label: "신탁사 A (가상)",
    sub: "trustee",
    description: "청약금 · 매출금 보관(모의) · 배정 승인 · 인출 승인 · 정산 확정(Checker)",
    icon: <Vault />,
  },
  {
    value: "operator",
    label: "플랫폼 운영자(BUSTAR)",
    sub: "operator",
    description: "발행 · 분배 · 소각(체인) · KYC · 데모 리셋",
    icon: <Wrench />,
  },
];

function RoleCardsDemo() {
  const [value, setValue] = useState("issuer");
  return (
    <RadioCardGroup
      legend="역할(데모 계정)"
      options={roleOptions}
      value={value}
      onChange={setValue}
      note="가상 계정입니다. 요청(Maker)과 승인(Checker)은 다른 계정이 합니다 · 실행 권한은 서버가 확인합니다."
    />
  );
}

function EvidenceRequest() {
  const [a, setA] = useState(false);
  const [b, setB] = useState(false);
  return (
    <DrawdownSteps
      title={null}
      steps={[
        {
          key: "m2",
          code: "M2",
          title: "헤드라이너 출연 계약 · 공연 취소보험",
          dday: "D-45",
          date: "2027.08.17",
          amount: 817_000_000,
          cumulative: 897_000_000,
          items: "섭외 계약금 50% · 공연 취소보험 · 해외 마케팅 50%",
          recipient: "위탁 운영사 기획사 A (가상)",
          status: "open",
          actions: (
            <div className="flex w-full flex-col gap-2">
              <Checkbox label="출연 계약서 확인" checked={a} onCheckedChange={setA} />
              <Checkbox label="보험 증권 확인" checked={b} onCheckedChange={setB} />
              <Row>
                <Button disabled={!(a && b)}>인출 요청</Button>
                {!(a && b) && (
                  <span className="text-xs text-fg-body">
                    근거를 모두 확인해야 요청할 수 있습니다.
                  </span>
                )}
              </Row>
            </div>
          ),
        },
      ]}
    />
  );
}

/** design.md 7.10 신탁 · 사업비 인출 · Maker/Checker (D-49) + 7.1 RadioCardGroup */
export function ComponentsTrust() {
  return (
    <Section
      id="c-trust"
      title="신탁 · 사업비 인출 (D-49)"
      lead="design.md 7.10 · 1.2 · 12.19. 하방 방어 장치 ① 신탁 보관 · ② 마일스톤 인출을 화면에서 — 값은 BRF-27 부록 6(인출) · 기본 시나리오 85% 회수재원(예시). 신탁은 모의, 금융사 A 확인은 표시만, 체인 표시는 관객 분배 줄에만. 하방 방어 장치는 보장이 아니다 — 원금 비보장은 그대로."
    >
      <Demo
        id="c-trust-flow"
        title="FundFlow — 자금 흐름 띠"
        note="부록 7 여섯 단계 · 지금 칸 = 테두리 + 글자 '지금'(면 채움 없음) · 640px 아래 2열"
        wide
        code={`<FundFlow current="drawdown" />          // 콘솔 신탁 화면 머리
<FundFlow />                             // 설명용(신고서 부록) — 모두 중립
<FundFlow size="sm" current="settle" />  // 카드 안 · 투자자 앱 — 이름만`}
      >
        <div className="flex flex-col gap-5">
          <Label>current="drawdown" — 발행 뒤 인출 중</Label>
          <FundFlow current="drawdown" />
          <Label>current 없음 — 설명용</Label>
          <FundFlow />
          <Label>size="sm" · current="settle"</Label>
          <div className="max-w-md">
            <FundFlow size="sm" current="settle" />
          </div>
          <Row>
            <Label>TrustChannelTag</Label>
            <TrustChannelTag channel="trust" />
            <TrustChannelTag channel="chain" />
          </Row>
        </div>
      </Demo>

      <Demo
        id="c-trust-ledger"
        title="TrustLedger — 신탁 계좌(모의) 원장"
        note="시각 순 · 줄마다 잔액 · 들어옴 / 나감은 열로(색 없음) · 신탁 줄에는 서명 없음 — 체인 줄(관객 분배)만"
        wide
        code={`<TrustLedger
  trustee="신탁사 A (가상)" asOf="2027.11.17 18:00 기준"
  summary={{ balance, totalIn, totalOut }}   // 받은 값 — 화면이 더하지 않는다
  entries={[{ id, at, kind: "사업비 인출 M2", counterparty, memo,
    outflow: 817_000_000, balance: 1_535_000_000, channel: "trust" },
    { …, kind: "관객 분배", channel: "chain", signature, explorerUrl, href: "/operate/settlement" }]}
  highlightId="t13" footer="청산 뒤 잔액 5,000원(끝전) …" />
<TrustLedger entries={[]} />           // 빈 상태
<TrustLedger entries={[]} loading />   // 불러오는 중`}
      >
        <div className="flex flex-col gap-8">
          <TrustLedger
            trustee={TRUSTEE_NAME}
            asOf="2027.11.17 18:00 기준"
            summary={trustLedgerSummary}
            entries={trustLedgerEntries}
            highlightId="t13"
            headingLevel={3}
            footer="청산 뒤 잔액 5,000원(끝전) — 원장 잔액 = 신탁 잔고(모의) 일치 · 2027.11.17 18:00"
          />
          <TrustLedger
            title="신탁 계좌(모의) — M1 인출 뒤"
            trustee={TRUSTEE_NAME}
            asOf="2027.06.15 12:00 기준"
            summary={trustLedgerMidSummary}
            entries={trustLedgerMidEntries}
            headingLevel={3}
          />
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card padding="md">
              <TrustLedger title="빈 상태" entries={[]} headingLevel={3} />
            </Card>
            <Card padding="md">
              <TrustLedger title="불러오는 중" entries={[]} loading headingLevel={3} />
            </Card>
          </div>
        </div>
      </Demo>

      <Demo
        id="c-trust-drawdown"
        title="DrawdownSteps — 마일스톤 사업비 인출"
        note="M1~M4 · 인출액 · 누적 · 근거 확인 · 요청(발행인) → 승인(신탁) · 금융사 A 확인(모의) · 잠겨도 금액은 보인다"
        wide
        code={`<DrawdownSteps total={2_432_000_000} drawn={80_000_000}
  steps={[{ key: "m2", code: "M2", title: "헤드라이너 출연 계약 · 공연 취소보험",
    dday: "D-45", date: "2027.08.17", amount: 817_000_000, cumulative: 897_000_000,
    items, recipient: "위탁 운영사 기획사 A (가상)",
    evidence: [{ label: "출연 계약서 확인", checked: true }],
    status: "requested",                 // locked · open · requested · approved
    maker: { at: "2027.08.17 10:02" },   // who 기본 발행인(SPC) · checker 기본 신탁사 A (가상)
    actions: role === "trustee" ? <Button>인출 승인</Button> : undefined,
    actionNote: "요청한 계정은 승인할 수 없습니다. 신탁 계정으로 승인합니다." }]} />`}
      >
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          <div className="flex flex-col gap-2">
            <Label>M2 요청됨 — 신탁 로그인(승인 단추)</Label>
            <DrawdownSteps
              total={drawdownTotal}
              drawn={80_000_000}
              steps={drawdownSteps("m2-requested").map((s) =>
                s.key === "m2"
                  ? {
                      ...s,
                      actions: (
                        <>
                          <Button>인출 승인</Button>
                          <Button variant="secondary">반려</Button>
                        </>
                      ),
                    }
                  : s.key === "m3"
                    ? { ...s, actionNote: "M2 승인 뒤에 요청할 수 있습니다." }
                    : s,
              )}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label>모두 승인 — 사업비 24.32억 원 인출 끝</Label>
            <DrawdownSteps
              total={drawdownTotal}
              drawn={drawdownTotal}
              steps={drawdownSteps("all-approved")}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label>요청 전 — 발행인(SPC) 로그인 · 근거 체크 뒤 요청(미리 체크 없음)</Label>
            <EvidenceRequest />
          </div>
        </div>
      </Demo>

      <Demo
        id="c-trust-makerchecker"
        title="MakerChecker — 요청 → 승인 한 줄"
        note="결재 목록 한 줄은 ApprovalItem, 그 안 · 옆의 '누가 언제'가 MakerChecker"
        code={`<MakerChecker status="requested"
  maker={{ who: "발행인(SPC)", at: "2027.11.10 10:00" }}
  checker={{ who: "신탁사 A (가상)" }} />
<MakerChecker status="approved" … cosign={{ who: "금융사 A 확인(모의)", done: true }} />
<MakerChecker status="rejected" … reason="판매 마감 확인 전입니다." />`}
      >
        <div className="flex flex-col gap-4">
          <Card padding="sm">
            <ApprovalItem
              code="STL-0001"
              title="정산 확정 · 회수재원 3,177,650,000원"
              maker="발행인(SPC)"
              checker="신탁사 A (가상)"
              status="waiting"
              detail="판매 마감 확인 · 업그레이드권 판매율 85%"
              time="2027.11.10 10:00"
              actions={<Button size="sm">정산 확정</Button>}
            />
            <MakerChecker
              status="requested"
              maker={{ who: "발행인(SPC)", at: "2027.11.10 10:00" }}
              checker={{ who: "신탁사 A (가상)" }}
              className="pt-3"
            />
          </Card>
          <Card padding="sm">
            <Label>승인 · 공동 확인</Label>
            <MakerChecker
              status="approved"
              maker={{ who: "발행인(SPC)", at: "2027.08.17 10:02" }}
              checker={{ who: "신탁사 A (가상)", at: "2027.08.17 15:20" }}
              cosign={{ who: "금융사 A 확인(모의)", done: true }}
            />
          </Card>
          <Card padding="sm">
            <Label>반려</Label>
            <MakerChecker
              status="rejected"
              maker={{ who: "발행인(SPC)", at: "2027.11.10 10:00" }}
              checker={{ who: "신탁사 A (가상)", at: "2027.11.10 11:12" }}
              reason="판매 마감 확인 전입니다. 마지막 판매 배치가 끝난 뒤 다시 요청해 주세요."
            />
          </Card>
        </div>
      </Demo>

      <Demo
        id="c-radio-card"
        title="RadioCardGroup — 콘솔 로그인 역할 카드"
        note="design.md 7.1 · 12.8 · 네이티브 라디오(화살표로 고름) · 고름 = 테두리 + 아이콘 모양 · 고른 뒤 로그인 단추로"
        code={`<RadioCardGroup legend="역할(데모 계정)" columns={2}
  options={[{ value: "issuer", label: "발행인(SPC)", sub: "issuer",
    description: "등록 · 구조 · 신고서 · 사업비 인출 요청 · 정산 요청(Maker)", icon: <Building2 /> }, …]}
  value={username} onChange={setUsername}
  note="가상 계정입니다. 요청(Maker)과 승인(Checker)은 다른 계정이 합니다 · 실행 권한은 서버가 확인합니다." />`}
      >
        <RoleCardsDemo />
      </Demo>
    </Section>
  );
}
