import {
  AppHeader,
  Badge,
  Button,
  Card,
  CardHeader,
  Checklist,
  ChecklistItem,
  ChecklistSummary,
  DataNotice,
  DiffBlock,
  DiffLine,
  FlagBadge,
  IndicatorBar,
  IndicatorGroup,
  ScoreDial,
  Sidebar,
  Slider,
  StatTile,
  Table,
  TBody,
  TD,
  TH,
  THead,
  Toggle,
  TR,
  Wordmark,
} from "@bustar/ui";
import { AlertOctagon, ArrowRight, Check, FileSearch } from "lucide-react";
import { useState } from "react";
import { filing, score, sensitivity, wave27 } from "../data/wave27";

const sidebarGroups = [
  {
    label: "ISSUE",
    items: [
      { id: "register", label: "행사 등록", status: "done" as const },
      { id: "score", label: "STAR Score", step: 1 },
      { id: "structure", label: "구조 설계", step: 2 },
      { id: "filing", label: "증권신고서", step: 3 },
      { id: "ad", label: "광고 심사", step: 4 },
      { id: "approve", label: "승인 · 제출", step: 5 },
    ],
  },
  {
    label: "OPERATE",
    items: [
      {
        id: "subscribe",
        label: "청약 · 배정",
        status: "locked" as const,
        lockedReason: "⑤ 승인 뒤에 열립니다",
      },
      {
        id: "sales",
        label: "매출 연동",
        status: "locked" as const,
        lockedReason: "⑤ 승인 뒤에 열립니다",
      },
      {
        id: "settle",
        label: "정산 · 분배",
        status: "locked" as const,
        lockedReason: "⑤ 승인 뒤에 열립니다",
      },
      {
        id: "disclose",
        label: "공시",
        status: "locked" as const,
        lockedReason: "⑤ 승인 뒤에 열립니다",
      },
    ],
  },
];

/** 판매율 구간 — 예시 화면용 표시(실제 판단 · 손익 값은 백엔드) */
function zone(rate: number) {
  if (rate < wave27.lossStart)
    return { label: "원금 손실 구간", tone: "danger" as const, icon: <AlertOctagon /> };
  if (rate < wave27.breakEven)
    return { label: "후순위 흡수 구간 · 이익 없음", tone: "warning" as const };
  return { label: "이익 분배 구간", tone: "neutral" as const };
}

/** 발행 콘솔 · ① STAR Score 72점 — design.md 12.4 의 예시 */
export function ConsoleScore() {
  const [insurance, setInsurance] = useState(false);
  const [prepaid, setPrepaid] = useState(false);
  const [rate, setRate] = useState(85);
  const boosted = insurance && prepaid;
  const total = boosted ? score.boosted : score.base;
  const z = zone(rate);
  return (
    <div className="flex h-dvh bg-bg">
      <Sidebar
        groups={sidebarGroups}
        value="score"
        label="발행 콘솔 메뉴"
        header={
          <div className="flex flex-col">
            <Wordmark size="sm" />
            <span className="text-2xs text-fg-muted">Issuer Console</span>
          </div>
        }
        footer={
          <div className="flex flex-col gap-1 text-xs">
            <span className="font-semibold text-fg">기획사 A (가상) · Maker</span>
            <span className="text-fg-muted">데모 계정</span>
          </div>
        }
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <AppHeader
          variant="console"
          title="① STAR Score"
          subtitle={`${wave27.code} · ${wave27.title}`}
          actions={
            <>
              <FlagBadge kind="virtual" />
              <Button variant="ghost" size="sm" iconStart={<FileSearch />}>
                근거 보기
              </Button>
              <Button size="sm" iconEnd={<ArrowRight />}>
                구조 설계로
              </Button>
            </>
          }
        />
        <main className="flex-1 overflow-y-auto">
          <div className="mx-auto grid max-w-content grid-cols-12 gap-5 p-6">
            {/* 왼쪽: 점수 */}
            <Card className="col-span-7" padding="lg">
              <CardHeader
                eyebrow="ENGINE 1 · 진단"
                title="STAR Score"
                meta="Framework v1.0"
                level={2}
              />
              <ScoreDial
                size="lg"
                label="종합 점수"
                score={total}
                grade={score.grade}
                breakdown={
                  boosted
                    ? "자산안정성 24/35 · 구조화 30/35 · 실행가능성 24/30"
                    : "자산안정성 20/35 · 구조화 28/35 · 실행가능성 24/30"
                }
                {...(boosted
                  ? { comparison: { label: "보강 전", score: score.base } }
                  : { comparison: { label: "보강 시", score: score.boosted } })}
              />
              <div className="mt-5 flex flex-col gap-2">
                {score.groups.map((g) => {
                  const gScore = g.items.reduce(
                    (s, it) => s + it.base + (boosted ? it.boost : 0),
                    0,
                  );
                  return (
                    <IndicatorGroup key={g.title} title={g.title} score={gScore} max={g.max}>
                      {g.items.map((it) => (
                        <IndicatorBar
                          key={it.label}
                          label={it.label}
                          score={it.base + (boosted ? it.boost : 0)}
                          max={it.max}
                          {...(boosted && it.boost ? { change: it.boost } : {})}
                        />
                      ))}
                    </IndicatorGroup>
                  );
                })}
              </div>
              <Card tone="inset" className="mt-5">
                <div className="mb-1 flex items-center justify-between">
                  <h3 className="m-0 text-sm font-bold text-fg">보강 시뮬레이션</h3>
                  <span className="text-xs text-fg-muted">
                    둘 다 켜면 현금흐름 +4 · 신용보강 +2
                  </span>
                </div>
                <div className="flex min-h-(--bx-touch) items-center justify-between gap-4">
                  <div>
                    <p className="m-0 text-sm font-semibold text-fg">발행인 후순위 2억 원</p>
                    <p className="m-0 text-xs text-fg-muted">기본 구조에 반영됨 — 72점에 포함</p>
                  </div>
                  <Badge tone="neutral" icon={<Check />}>
                    반영됨
                  </Badge>
                </div>
                <Toggle
                  checked={insurance}
                  onCheckedChange={setInsurance}
                  label="우천 취소보험 가입"
                />
                <Toggle
                  checked={prepaid}
                  onCheckedChange={setPrepaid}
                  label="협찬 선입금 1.5억 원 확정"
                />
              </Card>
            </Card>

            {/* 오른쪽: 판매율 */}
            <div className="col-span-5 flex flex-col gap-5">
              <Card padding="lg">
                <CardHeader title="판매율 시뮬레이션" meta="투자자 기준" level={2} />
                <Slider
                  label="티켓 판매율"
                  value={rate}
                  onValueChange={setRate}
                  step={0.1}
                  format={(v) => `${Number.isInteger(v) ? v : v.toFixed(1)}%`}
                  getValueText={(v) => `${v}%, ${zone(v).label}`}
                  markers={[
                    {
                      value: wave27.lossStart,
                      label: "원금 손실 시작",
                      tone: "danger",
                      valueLabel: "37.5% 미만",
                    },
                    { value: wave27.breakEven, label: "손익분기", tone: "warning" },
                  ]}
                  status={
                    <Badge tone={z.tone} size="md" {...(z.icon ? { icon: z.icon } : {})}>
                      {z.label}
                    </Badge>
                  }
                />
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <StatTile label="손익분기 판매율" value="65.3" unit="%" />
                  <StatTile label="원금 손실 시작" value="37.5" unit="% 미만" tone="risk" />
                </div>
              </Card>
              <Card padding="lg">
                <Table caption="판매율 민감도 · 투자자 기준" density="compact">
                  <THead>
                    <tr>
                      <TH>판매율</TH>
                      <TH numeric>총매출(억 원)</TH>
                      <TH numeric>영업손익(억 원)</TH>
                      <TH numeric>투자자 수익률</TH>
                    </tr>
                  </THead>
                  <TBody>
                    {sensitivity.map((r) => (
                      <TR key={r.rate} selected={r.base}>
                        <TD strong>
                          {r.rate}%
                          {r.base && (
                            <span className="ml-1 text-xs font-medium text-accent-text">기본</span>
                          )}
                        </TD>
                        <TD numeric>{r.revenue}</TD>
                        <TD numeric>{r.profit}</TD>
                        <TD numeric>
                          <span className="inline-flex items-center justify-end gap-1.5">
                            {r.loss && (
                              <Badge tone="danger" icon={<AlertOctagon />}>
                                원금 손실
                              </Badge>
                            )}
                            <span className="font-semibold text-fg">{r.investor}</span>
                          </span>
                          {r.note && <span className="block text-2xs text-fg-muted">{r.note}</span>}
                        </TD>
                      </TR>
                    ))}
                  </TBody>
                </Table>
                <p className="m-0 mt-2 text-2xs text-fg-muted">
                  덱 05A 값(영업손익 0.1억 반올림). 계산 방식은 decisions D-18 결정 뒤 백엔드 값으로
                  바뀝니다.
                </p>
              </Card>
            </div>

            {/* 아래: 신고서 초안 요약 */}
            <Card className="col-span-12" padding="lg">
              <CardHeader
                eyebrow="ENGINE 2 · 서류"
                title="증권신고서 초안"
                meta={
                  <>
                    <span>투자계약증권 · STAR Agent</span>
                    <FlagBadge kind="ai-draft" />
                  </>
                }
                level={2}
              />
              <div className="grid grid-cols-12 gap-5">
                <div className="col-span-7">
                  <ChecklistSummary counts={{ done: 5, review: 1, evidence: 1, missing: 1 }} />
                  <Checklist label="신고서 목차 상태" className="mt-2">
                    {filing.map((f) => (
                      <ChecklistItem
                        key={f.label}
                        label={f.label}
                        status={f.status}
                        {...(f.status === "missing"
                          ? { detail: "후순위 자기투자 2억 원과 이해상충 설명이 없습니다" }
                          : {})}
                      />
                    ))}
                  </Checklist>
                </div>
                <div className="col-span-5">
                  <DiffBlock title="정정 diff v2 → v3" meta="2026.12.03 (가상)">
                    <DiffLine kind="remove">기본 판매율 가정 95%</DiffLine>
                    <DiffLine kind="add" note="근거: 전년 동급 행사 판매율">
                      기본 판매율 가정 85%
                    </DiffLine>
                    <DiffLine kind="add">판매율 37.5% 미만 시 원금 손실 문구 추가</DiffLine>
                  </DiffBlock>
                </div>
              </div>
            </Card>
          </div>
          <DataNotice />
        </main>
      </div>
    </div>
  );
}
