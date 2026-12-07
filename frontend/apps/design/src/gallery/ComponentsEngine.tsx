import {
  AdReviewItem,
  ApprovalItem,
  Button,
  Card,
  ChainAddress,
  ChainRejection,
  Checklist,
  ChecklistItem,
  ChecklistSummary,
  DiffBlock,
  DiffLine,
  DiffMark,
  DiffSection,
  describeChainRejection,
  FlagBadge,
  IndicatorBar,
  IndicatorGroup,
  ReconcileSummary,
  ScoreDial,
  SettlementSummary,
  Table,
  TBody,
  TD,
  TH,
  THead,
  TR,
  TxSignature,
  VirtualCurrencyNotice,
} from "@bustar/ui";
import { useState } from "react";
import { demoChain, filing, settlement, txUrl } from "../data/wave27";
import { Demo, Label, Section } from "./Demo";

/** design.md 8.5 표의 줄(갤러리에서 문구를 한눈에 보려고) */
const rejectionRows: { layer: string; code?: string; side?: "sender" | "recipient" }[] = [
  { layer: "token-2022", code: "ACCOUNT_FROZEN", side: "recipient" },
  { layer: "token-2022", code: "INSUFFICIENT_FUNDS" },
  { layer: "hook", code: "RECIPIENT_NOT_WHITELISTED" },
  { layer: "hook", code: "SENDER_NOT_WHITELISTED" },
  { layer: "hook", code: "RECIPIENT_LIMIT_EXCEEDED" },
  { layer: "hook", code: "SENDER_RESTRICTED" },
  { layer: "hook", code: "NOT_TRANSFERRING" },
  { layer: "hook", code: "UNAUTHORIZED" },
  { layer: "runtime" },
  { layer: "gateway", code: "UNKNOWN_WALLET" },
  { layer: "rpc", code: "RPC_UNAVAILABLE" },
];

const checkText = { pass: "통과", reject: "거부", skipped: "가지 않음" } as const;

const hookLog = "BUSTAR_HOOK_REJECT code=RECIPIENT_NOT_WHITELISTED wallet=DEMoXxxx…Xw01 amount=10";

export function ComponentsEngine() {
  const [selected, setSelected] = useState(6);
  return (
    <Section
      id="c-engine"
      title="컴포넌트 · STAR Score · STAR Agent · 체인 · 운영"
      lead="design.md 7.3 · 7.4 · 8.5 · 10. 수치는 docs/concept.md 의 가상 값. STAR Score 컴포넌트는 백오피스 전용(D-25)."
    >
      <Demo
        id="c-score"
        title="ScoreDial · IndicatorBar"
        note="백오피스 전용(D-25) · 판정은 백엔드 값 · 약한 지표는 경고 막대 + 아이콘 · 변화는 ↑ / ↓ + 부호"
        code={`<ScoreDial score={72} grade="조건부추진" size="lg"
  breakdown="자산안정성 20/35 · 구조화 28/35 · 실행가능성 24/30"
  comparison={{ label: "보강 시", score: 78 }} />
<IndicatorGroup title="자산안정성" score={20} max={35}>
  <IndicatorBar label="현금흐름 안정성" score={6} max={15} />
  <IndicatorBar label="신용보강" score={17} max={20} change={2} />
  <IndicatorBar label="신용보강" score={15} max={20} change={-2} />  // ↓−2 · 낭독기 "보강 비교로 2점 내림"
</IndicatorGroup>`}
      >
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="flex flex-col gap-6">
            <ScoreDial
              score={72}
              grade="조건부추진"
              size="lg"
              breakdown="자산안정성 20/35 · 구조화 28/35 · 실행가능성 24/30"
              comparison={{ label: "보강 시", score: 78 }}
            />
            <div className="flex flex-wrap gap-6">
              <ScoreDial score={74} grade="조건부추진" label="불꽃축제 프리미엄석(예시)" />
              <ScoreDial score={58} grade="구조보완" label="벡스코 게임 · IP 팝업" />
            </div>
          </div>
          <div>
            <IndicatorGroup title="자산안정성" score={20} max={35}>
              <IndicatorBar label="자산위험" score={6} max={10} />
              <IndicatorBar
                label="현금흐름 안정성"
                score={6}
                max={15}
                note={
                  <span className="inline-flex items-center gap-1.5">
                    전년 동급 행사 판매율 근거 <FlagBadge kind="ai-draft" />
                  </span>
                }
              />
              <IndicatorBar label="거래상대방 신용" score={8} max={10} />
            </IndicatorGroup>
            <IndicatorGroup title="구조화 (보강 후)" score={30} max={35} className="mt-3">
              <IndicatorBar label="신용보강" score={17} max={20} change={2} />
              <IndicatorBar label="구조 적합성" score={9} max={10} />
              <IndicatorBar label="만기 · 상환" score={4} max={5} />
            </IndicatorGroup>
            <IndicatorGroup title="구조화 (후순위 해제 비교)" score={26} max={35} className="mt-3">
              <IndicatorBar label="신용보강" score={13} max={20} change={-2} />
            </IndicatorGroup>
          </div>
        </div>
      </Demo>

      <Demo
        id="c-checklist"
        title="Checklist · DiffBlock (T08 · T09)"
        note="작성완료 · 확인필요 · 근거첨부 · 누락 — api.md §6.5 sections · summary 와 짝"
        code={`// api.md §6.5 filing → 그대로
<ChecklistSummary total={f.summary.sections} failed={f.summary.failedChecks}
  counts={{ done: f.summary.done, review: f.summary.check,
            evidence: f.summary.evidence, missing: f.summary.missing }} />
<Checklist label="신고서 목차 상태">
  {f.sections.map((s) => (
    <ChecklistItem key={s.key} no={s.no} label={s.title}
      status={toChecklistStatus(s.status.code)}      // 서버 check → review
      meta={s.origin === "llm" ? <FlagBadge kind="ai-draft" />
          : s.origin === "rules" ? <FlagBadge kind="fallback" label="규칙 문장" /> : null}
      onSelect={() => open(s.key)} />
  ))}
</Checklist>

<DiffBlock from={2} to={3} counts={{ add: 2, remove: 1 }}>
  <DiffSection no={1} title="요약정보 · 핵심투자위험" />
  <DiffLine kind="remove">기본 판매율 가정 <DiffMark>95%</DiffMark></DiffLine>
  <DiffLine kind="add" note="근거: 전년 동급 행사 판매율">
    기본 판매율 가정 <DiffMark>85%</DiffMark></DiffLine>
  <DiffLine kind="add">판매율 37.5% 미만이면 투자자 원금 손실이 시작됩니다</DiffLine>
</DiffBlock>`}
      >
        <div className="grid gap-5 lg:grid-cols-2">
          <div>
            <ChecklistSummary
              counts={{ done: 5, review: 1, evidence: 1, missing: 1 }}
              total={8}
              failed={1}
            />
            <Checklist label="신고서 목차 상태" className="mt-2">
              {filing.map((f, i) => (
                <ChecklistItem
                  key={f.label}
                  no={i + 1}
                  label={f.label}
                  status={f.status}
                  {...(f.status === "missing"
                    ? {}
                    : {
                        meta:
                          i === 0 ? (
                            <FlagBadge kind="fallback" label="규칙 문장" />
                          ) : (
                            <FlagBadge kind="ai-draft" />
                          ),
                      })}
                  onSelect={() => setSelected(i)}
                  selected={selected === i}
                  {...(f.status === "missing"
                    ? { detail: "후순위 자기투자 2억 원과 이해상충 설명이 없습니다" }
                    : {})}
                />
              ))}
            </Checklist>
          </div>
          <div className="flex flex-col gap-4">
            <DiffBlock from={2} to={3} counts={{ add: 2, remove: 1 }} meta="2026.12.03 (가상)">
              <DiffSection no={1} title="요약정보 · 핵심투자위험" />
              <DiffLine kind="remove">
                기본 판매율 가정 <DiffMark>95%</DiffMark>
              </DiffLine>
              <DiffLine kind="add" note="근거: 전년 동급 행사 판매율">
                기본 판매율 가정 <DiffMark>85%</DiffMark>
              </DiffLine>
              <DiffLine kind="add">판매율 37.5% 미만이면 투자자 원금 손실이 시작됩니다</DiffLine>
              <DiffSection no={4} title="투자위험(판매 부진 · 우천 · 출연 취소)" />
              <DiffLine kind="context">우천 취소보험 가입(구조 설계 v2)</DiffLine>
            </DiffBlock>
            <DiffBlock from={3} to={4} />
          </div>
        </div>
      </Demo>

      <Demo
        id="c-adreview"
        title="AdReviewItem (홍보 문구 분류)"
        note="분류 = 투자 광고, 처리 = 준법 심사(D-11 기본안) · 위험 고지는 투자 광고에만 · 반려 문구는 인용"
        code={`<AdReviewItem code="PRM-032" text="연 20% 수익 기대" quote format="배너 문구"
  kind="rejected" reason="수익률을 약속하는 표현" meta={<FlagBadge kind="ai-draft" />} />

<AdReviewItem code="PRM-033" text="관객이 주주가 되는 페스티벌" quote format="청약 안내"
  kind="investment-ad" reason="청약을 언급 — 준법 심사"
  riskNotice="원금이 보장되지 않습니다. 판매율 37.5% 미만이면 원금 손실이 시작됩니다. 청약 전 증권신고서를 확인하세요." />

// 즉석 문구 — 분류하는 중
<AdReviewItem code="즉석" text={draft} quote kind="pending" />`}
      >
        <Card padding="sm">
          <AdReviewItem
            code="PRM-031"
            text="광안리에서 여름 밤을"
            quote
            format="라인업 숏폼"
            kind="event-promo"
            reason="행사 · 라인업만 — 증권 · 수익 언급 없음"
            meta={<FlagBadge kind="ai-draft" />}
          />
          <AdReviewItem
            code="PRM-032"
            text="연 20% 수익 기대"
            quote
            format="배너 문구"
            kind="rejected"
            reason="수익률을 약속하는 표현 — 게시하지 않습니다"
            meta={<FlagBadge kind="ai-draft" />}
          />
          <AdReviewItem
            code="PRM-033"
            text="관객이 주주가 되는 페스티벌"
            quote
            format="청약 안내"
            kind="investment-ad"
            reason="청약을 언급 — 투자 위험 고지를 붙여 준법 심사"
            meta={<FlagBadge kind="cached" />}
            riskNotice="원금이 보장되지 않습니다. 판매율 37.5% 미만이면 원금 손실이 시작됩니다. 청약 전 증권신고서를 확인하세요."
          />
          <AdReviewItem
            code="즉석"
            text="광안리 바다 앞 무대, 올여름 라인업 공개"
            quote
            kind="pending"
          />
          <AdReviewItem
            code="즉석"
            text="광안리 바다 앞 무대, 올여름 라인업 공개"
            quote
            kind="event-promo"
            reason="규칙 기반 대체 응답 — AI 응답 시간 초과"
            meta={<FlagBadge kind="fallback" />}
          />
        </Card>
      </Demo>

      <Demo
        id="c-tx"
        title="TxSignature · ChainAddress"
        note="실패도 서명 · 탐색기 · 사유를 남긴다. 거부는 두 겹(rejection), 사전 실행은 source='replay'. 서명은 예시(실제 트랜잭션 아님)"
        code={`// 게이트웨이 응답 → 칸 하나 (ok · signature · explorerUrl · error · source)
<TxSignature label="인가 지갑 전송 (발행인 → 투자자 A)" status="success"
  signature={res.signature} explorerUrl={res.explorerUrl} time="2026.12.15 14:02" />

<TxSignature label="비인가 지갑 전송 (발행인 → X)" status="failed"
  signature={res.signature} explorerUrl={res.explorerUrl}
  rejection={{ layer: res.error.layer, code: res.error.code, log: res.error.hookLog }} />

<TxSignature label="KYC 전 지갑 전송 (발행인 → 투자자 B)" status="failed" …
  rejection={{ layer: "token-2022", code: "ACCOUNT_FROZEN",
               side: res.error.frozen.recipient ? "recipient" : "sender",
               log: res.error.reason }} />

// 대체 기록 — 결과는 그대로, "사전 실행" 배지 + 안내 줄 + 기록 시각
<TxSignature … source="replay" time={res.recordedAt} />

// api.md §5.4 chain 의 나머지 — commitment · slot · repeated, 칸 안 증거(children)
<TxSignature … commitment={chain.commitment} slot={chain.slot} repeated={chain.repeated}>
  <p className="m-0 text-xs text-fg-body">받는 지갑 잔고 0 → 0주 (전송 전 · 후)</p>
</TxSignature>`}
        wide
      >
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          <TxSignature
            label="인가 지갑 전송 (발행인 → 투자자 A)"
            status="success"
            signature={demoChain.sigOk}
            explorerUrl={demoChain.explorer}
            time="2026.12.15 14:02"
          />
          <TxSignature
            label="비인가 지갑 전송 (발행인 → X)"
            status="failed"
            signature={demoChain.sigFail}
            explorerUrl={demoChain.explorer}
            rejection={{ layer: "hook", code: "RECIPIENT_NOT_WHITELISTED", log: hookLog }}
            time="2026.12.15 14:03"
            commitment="confirmed"
            slot={529195984}
          >
            <p className="m-0 text-xs text-fg-body">
              받는 지갑(X) 잔고 <span className="tabular-nums">0 → 0주</span> · 보내는 지갑 잔고{" "}
              <span className="tabular-nums">39,900 → 39,900주</span> (전송 전 · 후)
            </p>
          </TxSignature>
          <TxSignature
            label="KYC 전 지갑 전송 (발행인 → 투자자 B)"
            status="failed"
            signature={demoChain.sigFail}
            explorerUrl={demoChain.explorer}
            rejection={{
              layer: "token-2022",
              code: "ACCOUNT_FROZEN",
              side: "recipient",
              log: "Program log: Error: Account is frozen",
            }}
            time="2026.12.15 14:04"
          />
          <TxSignature
            label="비인가 지갑 전송 (발행인 → X)"
            status="failed"
            source="replay"
            signature={demoChain.sigFail}
            explorerUrl={demoChain.explorer}
            rejection={{ layer: "hook", code: "RECIPIENT_NOT_WHITELISTED", log: hookLog }}
            time="2026.12.13 21:40"
          />
          <TxSignature
            label="종목 mint 발행"
            status="success"
            source="replay"
            signature={demoChain.sigOk}
            explorerUrl={demoChain.explorer}
            time="2026.12.13 21:38"
          />
          <TxSignature
            label="인가 지갑 전송 (발행인 → 투자자 A)"
            status="failed"
            rejection={{ layer: "rpc", code: "RPC_UNAVAILABLE" }}
          />
          <TxSignature label="분배" status="pending" />
          <TxSignature
            label="종목 mint 발행"
            status="success"
            signature={demoChain.sigOk}
            explorerUrl={demoChain.explorer}
            commitment="confirmed"
            slot={529195938}
            repeated
            time="2026.12.15 14:01"
          />
          <TxSignature
            label="소각 (이전 꼴 — substituted)"
            status="substituted"
            signature={demoChain.sigOk}
            explorerUrl={demoChain.explorer}
            time="2026.12.13 21:40"
          />
          <Card tone="inset" className="flex items-center">
            <ChainAddress
              label="내 지갑"
              address={demoChain.wallet}
              explorerUrl={demoChain.explorer}
              network="devnet"
            />
          </Card>
        </div>
      </Demo>

      <Demo
        id="c-reject"
        title="ChainRejection (거부 두 겹)"
        note="① Token-2022(계정 잠김) → ② Transfer Hook(허가 목록). 문구 정본은 design.md 8.5"
        code={`<ChainRejection layer="hook" code="RECIPIENT_NOT_WHITELISTED" log={error.hookLog} />
<ChainRejection layer="token-2022" code="ACCOUNT_FROZEN" side="recipient" />

// 토스트 · 표에서 같은 문구가 필요할 때
const { title, detail, checks } = describeChainRejection(error.layer, error.code);`}
        wide
      >
        <div className="flex flex-col gap-6">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-md border border-danger bg-surface-2 p-3.5">
              <Label>layer="hook" — 데모 중심 장면(S9)</Label>
              <ChainRejection layer="hook" code="RECIPIENT_NOT_WHITELISTED" log={hookLog} />
            </div>
            <div className="rounded-md border border-danger bg-surface-2 p-3.5">
              <Label>layer="token-2022" — KYC 전(동결) · Hook 까지 가지 않음</Label>
              <ChainRejection
                layer="token-2022"
                code="ACCOUNT_FROZEN"
                side="recipient"
                log="Program log: Error: Account is frozen"
              />
            </div>
          </div>
          <Table
            caption="체인 거부 문구 (describeChainRejection — design.md 8.5)"
            density="compact"
          >
            <THead>
              <TR>
                <TH>layer</TH>
                <TH>code</TH>
                <TH>제목</TH>
                <TH>설명</TH>
                <TH>① Token-2022</TH>
                <TH>② Hook</TH>
              </TR>
            </THead>
            <TBody>
              {rejectionRows.map((r) => {
                const t = describeChainRejection(r.layer, r.code, r.side);
                return (
                  <TR key={`${r.layer}-${r.code ?? ""}`}>
                    <TD>
                      <code className="font-mono text-xs">{r.layer}</code>
                    </TD>
                    <TD>
                      <code className="font-mono text-xs">{r.code ?? "(없음)"}</code>
                    </TD>
                    <TD>
                      <span className="font-semibold text-fg">{t.title}</span>
                    </TD>
                    <TD>{t.detail}</TD>
                    <TD>{t.checks ? checkText[t.checks.token] : "검사 밖"}</TD>
                    <TD>{t.checks ? checkText[t.checks.hook] : "검사 밖"}</TD>
                  </TR>
                );
              })}
            </TBody>
          </Table>
        </div>
      </Demo>

      <Demo
        id="c-ops"
        title="ApprovalItem · ReconcileSummary"
        note="Maker / Checker 처리 주체 분리 · 일 1회 3자 대사 · S5 승인 게이트(api.md §5.2)"
        code={`// S5 — 결재 번호 없는 승인 게이트. Checker(증권사)만 단추, 그 밖에는 actionNote
<ApprovalItem title="증권신고서 v3 승인 · 광고 심사 통과" maker="발행인(SPC)" checker="증권사"
  status="waiting" detail="필수 점검 8/8 통과 · 홍보 문구 3건 분류" time="2026.12.07 14:02"
  actions={role === "broker" ? <Button size="sm">승인</Button> : undefined}
  actionNote="요청한 사람(Maker)은 승인할 수 없습니다. 증권사(Checker) 계정으로 승인합니다." />

<ApprovalItem code="APR-0418" title="M2 사업비 인출 · 8.17억 원"
  maker="발행인(SPC)" checker="신탁사 A (가상)" status="waiting" actions={…} />
<ReconcileSummary matched time="2027.07.15 18:00" items={[…]} />`}
      >
        <div className="flex flex-col gap-4">
          <Card padding="sm">
            <Label>S5 — 발행인(SPC · Maker)으로 로그인했을 때</Label>
            <ApprovalItem
              title="증권신고서 v3 승인 · 광고 심사 통과"
              maker="발행인(SPC)"
              checker="증권사"
              status="waiting"
              detail="필수 점검 8/8 통과 · 홍보 문구 3건 분류"
              time="2026.12.07 14:02"
              actionNote="요청한 사람(Maker)은 승인할 수 없습니다. 증권사(Checker) 계정으로 승인합니다."
            />
          </Card>
          <Card padding="sm">
            <Label>S5 — 증권사(Checker)로 로그인했을 때 · 승인 뒤</Label>
            <ApprovalItem
              title="증권신고서 v3 승인 · 광고 심사 통과"
              maker="발행인(SPC)"
              checker="증권사"
              status="waiting"
              detail="필수 점검 8/8 통과 · 홍보 문구 3건 분류"
              time="2026.12.07 14:02"
              actions={<Button size="sm">승인</Button>}
            />
            <ApprovalItem
              title="증권신고서 v3 승인 · 광고 심사 통과"
              maker="발행인(SPC)"
              checker="증권사"
              status="approved"
              detail="공개 종목 페이지에 손익분기 · 원금 손실 시작 판매율을 공시했습니다"
              time="2026.12.07 14:05"
            />
          </Card>
          <Card padding="sm">
            <ApprovalItem
              code="APR-0418"
              title="M2 사업비 인출 · 8.17억 원"
              maker="발행인(SPC)"
              checker="신탁사 A (가상)"
              status="waiting"
              actions={
                <>
                  <Button size="sm" variant="secondary">
                    반려
                  </Button>
                  <Button size="sm">승인</Button>
                </>
              }
            />
            <ApprovalItem
              code="APR-0419"
              title="배정 확정 · 초과청약 1.3배 안분"
              maker="운영 C"
              checker="증권사 B"
              status="approved"
            />
          </Card>
          <ReconcileSummary
            matched
            time="2027.07.15 18:00"
            items={[
              { label: "전자등록 계좌부", value: "40,000주", meta: <FlagBadge kind="mock" /> },
              { label: "Solana 공급량", value: "40,000" },
              { label: "신탁 청약금", value: "4.0억 원", meta: <FlagBadge kind="mock" /> },
            ]}
          />
        </div>
      </Demo>
      <Demo
        id="c-settle"
        title="SettlementSummary · VirtualCurrencyNotice (S9)"
        note="원장 합계 → 투자자 배분 → 보유자별 분배 서명 → 소각 · 공급량 0. 합계 · 지급액은 백엔드 · 게이트웨이 값. 수치 = api.md §5.7 WAVE-27 85% 예시, 서명 · 주소는 예시(실제 트랜잭션 아님)"
        surface="surface"
        wide
        code={`// api.md §5.7 GET /events/{id}/settlement → 그대로(합계 · 지급액은 백엔드 값)
<SettlementSummary
  meta={<><FlagBadge kind="virtual" /><FlagBadge kind="mock" label="PG · 예매처 모의 연동" /></>}
  ledger={[
    { label: "티켓 매출", amount: st.revenue.ticket }, { label: "협찬", amount: st.revenue.sponsor },
    { label: "F&B · MD", amount: st.revenue.fnbMd },
    { label: "총매출", amount: st.revenue.total, kind: "subtotal" },
    { label: "사업비", amount: st.projectCost, deduct: true },
    { label: "영업이익", amount: st.operatingProfit, kind: "total", signed: true }]}
  allocation={[
    { label: "투자자 원금 우선 회수", amount: st.investor.principal },
    { label: \`이익 중 투자자 몫 \${formatPercent(st.investor.profitShare.pct)}\`, amount: st.investor.profit, signed: true },
    { label: "투자자 배분 합계", amount: st.investor.payout, kind: "total" }]}
  perUnit={dist.perUnitPayout}
  preBurn={preBurn && { status: preBurn.ok ? "success" : "failed", signature: preBurn.signature,
                        explorerUrl: preBurn.explorerUrl, source: preBurn.source }}
  distribution={{ address: dist.address, explorerUrl: dist.explorerUrl }}
  payouts={dist.holders.map((h) => ({ holder: walletName(h.label), wallet: h.wallet, units: h.units,
    amount: h.amount, signature: h.signature, explorerUrl: h.explorerUrl, status: "success", source: dist.source }))}
  offChain={dist.offChain} payoutTotal={dist.totalAmount} dust={dist.dust}
  burn={burn && { status: burn.ok ? "success" : "failed", signature: burn.signature, explorerUrl: burn.explorerUrl,
    source: burn.source, supplyBefore: burn.detail.burn?.supplyBefore, supplyAfter: supply.supply,
    supplyExplorerUrl: supply.explorerUrl, complete: supply.supply === "0" }}
  distributeAction={<Button size="sm" variant="danger">분배 실행</Button>}
  burnAction={<Button size="sm" variant="danger">소각 실행</Button>} />

// vKRW 가 보이는 다른 묶음(투자자 앱 분배 받은 칸 등)
<VirtualCurrencyNotice />`}
      >
        <div className="grid grid-cols-1 gap-8 xl:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
          <SettlementSummary
            meta={
              <>
                <FlagBadge kind="virtual" />
                <FlagBadge kind="mock" label="PG · 예매처 모의 연동" />
              </>
            }
            asOf="2027.09.21 18:00"
            ledger={settlement.ledger}
            ledgerMeta={<FlagBadge kind="virtual" label="가상 예매 데이터" />}
            allocation={settlement.allocation}
            perUnit={settlement.perUnit}
            preBurn={{
              status: "success",
              signature: settlement.preBurn.signature,
              explorerUrl: txUrl(settlement.preBurn.signature),
            }}
            distribution={settlement.distribution}
            payouts={settlement.payouts.map((p) => ({
              ...p,
              status: "success" as const,
              explorerUrl: txUrl(p.signature),
            }))}
            offChain={settlement.offChain}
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
          <div className="flex flex-col gap-4">
            <Label>정산 뒤 · 분배 전 — 빈 상태 + 행동</Label>
            <SettlementSummary
              level={3}
              title="정산 요약 (분배 전)"
              ledger={settlement.ledger.slice(-1)}
              allocation={settlement.allocation.slice(-1)}
              distributeAction={
                <Button size="sm" variant="danger">
                  분배 실행
                </Button>
              }
            />
            <Label>분배 중 · 사전 실행(replay) 섞임</Label>
            <SettlementSummary
              level={3}
              title="정산 요약 (분배 중)"
              ledger={settlement.ledger.slice(-1)}
              allocation={settlement.allocation.slice(-1)}
              preBurn={{
                status: "success",
                source: "replay",
                signature: settlement.preBurn.signature,
                explorerUrl: txUrl(settlement.preBurn.signature),
                time: "2026.12.07 11:40",
              }}
              payouts={[
                {
                  holder: "투자자 A",
                  units: 40,
                  amount: 456_800,
                  status: "pending",
                },
              ]}
            />
            <Label>vKRW 가 보이는 다른 묶음 — VirtualCurrencyNotice</Label>
            <VirtualCurrencyNotice />
          </div>
        </div>
      </Demo>
    </Section>
  );
}
