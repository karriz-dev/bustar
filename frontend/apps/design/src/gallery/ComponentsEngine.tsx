import {
  AdReviewItem,
  ApprovalItem,
  Button,
  Card,
  ChainAddress,
  Checklist,
  ChecklistItem,
  ChecklistSummary,
  DiffBlock,
  DiffLine,
  FlagBadge,
  IndicatorBar,
  IndicatorGroup,
  ReconcileSummary,
  ScoreDial,
  TxSignature,
} from "@bustar/ui";
import { useState } from "react";
import { demoChain, filing } from "../data/wave27";
import { Demo, Section } from "./Demo";

export function ComponentsEngine() {
  const [selected, setSelected] = useState(6);
  return (
    <Section
      id="c-engine"
      title="컴포넌트 · STAR Score · STAR Agent · 체인 · 운영"
      lead="design.md 7.3 · 7.4 · 10. 수치는 docs/concept.md 의 가상 값."
    >
      <Demo
        id="c-score"
        title="ScoreDial · IndicatorBar"
        note="판정은 백엔드 값 · 약한 지표는 경고 막대 + 아이콘"
        code={`<ScoreDial score={72} grade="조건부추진" size="lg"
  breakdown="자산안정성 20/35 · 구조화 28/35 · 실행가능성 24/30"
  comparison={{ label: "보강 시", score: 78 }} />
<IndicatorGroup title="자산안정성" score={20} max={35}>
  <IndicatorBar label="현금흐름 안정성" score={6} max={15} />
  <IndicatorBar label="신용보강" score={17} max={20} change={2} />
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
          </div>
        </div>
      </Demo>

      <Demo
        id="c-checklist"
        title="Checklist · DiffBlock"
        note="작성완료 · 확인필요 · 근거첨부 · 누락"
        code={`<ChecklistSummary counts={{ done: 5, review: 1, evidence: 1, missing: 1 }} />
<Checklist label="신고서 목차 상태">
  <ChecklistItem label="이해상충 · 발행인 후순위 투자" status="missing" onSelect={open} />
</Checklist>
<DiffBlock title="정정 diff v2 → v3">
  <DiffLine kind="remove">기본 판매율 가정 95%</DiffLine>
  <DiffLine kind="add" note="근거: 전년 동급 행사 판매율">기본 판매율 가정 85%</DiffLine>
</DiffBlock>`}
      >
        <div className="grid gap-5 lg:grid-cols-2">
          <div>
            <ChecklistSummary counts={{ done: 5, review: 1, evidence: 1, missing: 1 }} />
            <Checklist label="신고서 목차 상태" className="mt-2">
              {filing.map((f, i) => (
                <ChecklistItem
                  key={f.label}
                  label={f.label}
                  status={f.status}
                  onSelect={() => setSelected(i)}
                  selected={selected === i}
                  {...(f.status === "missing"
                    ? { detail: "후순위 자기투자 2억 원과 이해상충 설명이 없습니다" }
                    : {})}
                />
              ))}
            </Checklist>
          </div>
          <DiffBlock title="정정 diff v2 → v3" meta="2026.12.03 (가상)">
            <DiffLine kind="context">요약정보 · 핵심투자위험</DiffLine>
            <DiffLine kind="remove">기본 판매율 가정 95%</DiffLine>
            <DiffLine kind="add" note="근거: 전년 동급 행사 판매율">
              기본 판매율 가정 85%
            </DiffLine>
            <DiffLine kind="add">판매율 37.5% 미만 시 원금 손실 문구 추가</DiffLine>
          </DiffBlock>
        </div>
      </Demo>

      <Demo
        id="c-adreview"
        title="AdReviewItem (홍보 문구 분류)"
        note="분류 = 투자 광고, 처리 = 준법 심사(D-11 기본안)"
        code={`<AdReviewItem code="PRM-032" text={'"연 20% 수익 기대" 배너 문구'} kind="rejected"
  reason="수익률을 약속하는 표현" meta={<FlagBadge kind="ai-draft" />} />`}
      >
        <Card padding="sm">
          <AdReviewItem
            code="PRM-031"
            text={'"광안리에서 여름 밤을" 라인업 숏폼'}
            kind="event-promo"
          />
          <AdReviewItem
            code="PRM-032"
            text={'"연 20% 수익 기대" 배너 문구'}
            kind="rejected"
            reason="수익률을 약속하는 표현 — 게시하지 않습니다"
            meta={<FlagBadge kind="ai-draft" />}
          />
          <AdReviewItem
            code="PRM-033"
            text={'"관객이 주주가 되는 페스티벌" 청약 안내'}
            kind="investment-ad"
            reason="청약을 언급 — 투자 위험 고지를 붙여 준법 심사"
          />
        </Card>
      </Demo>

      <Demo
        id="c-tx"
        title="TxSignature · ChainAddress"
        note="실패도 서명 · 탐색기 · 사유를 남긴다. 아래 서명은 예시(실제 트랜잭션 아님)"
        code={`<TxSignature label="비인가 지갑 전송" status="failed" signature={sig}
  explorerUrl={url} reason="Transfer Hook 거부 — 받는 지갑이 KYC 화이트리스트에 없음" />
<ChainAddress label="내 지갑" address={addr} explorerUrl={url} network="devnet" />`}
      >
        <div className="grid gap-3 md:grid-cols-2">
          <TxSignature
            label="인가 지갑 전송 (투자자 A → B)"
            status="success"
            signature={demoChain.sigOk}
            explorerUrl={demoChain.explorer}
            time="2026.12.15 14:02"
          />
          <TxSignature
            label="비인가 지갑 전송 (A → X)"
            status="failed"
            signature={demoChain.sigFail}
            explorerUrl={demoChain.explorer}
            reason="Transfer Hook 거부 — 받는 지갑이 KYC 화이트리스트에 없음"
            time="2026.12.15 14:03"
          />
          <TxSignature label="분배" status="pending" />
          <TxSignature
            label="소각"
            status="substituted"
            signature={demoChain.sigOk}
            explorerUrl={demoChain.explorer}
            time="2026.12.13 21:40"
          />
          <Card tone="inset" className="md:col-span-2">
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
        id="c-ops"
        title="ApprovalItem · ReconcileSummary"
        note="Maker / Checker 처리 주체 분리 · 일 1회 3자 대사"
        code={`<ApprovalItem code="APR-0418" title="2차 사업비 인출(무대 제작 잔금 1.2억 원)"
  maker="기획사 A" checker="증권사 B" status="waiting" actions={…} />
<ReconcileSummary matched time="2027.07.15 18:00" items={[…]} />`}
      >
        <div className="flex flex-col gap-4">
          <Card padding="sm">
            <ApprovalItem
              code="APR-0418"
              title="2차 사업비 인출(무대 제작 잔금 1.2억 원)"
              maker="기획사 A"
              checker="증권사 B"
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
    </Section>
  );
}
