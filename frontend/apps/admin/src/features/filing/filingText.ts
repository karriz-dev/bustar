import { formatPercent, formatShares, formatWon } from "@bustar/ui";
import type {
  ApprovalRecord,
  Event,
  EventScene,
  FilingDiffResponse,
  FilingResponse,
  FilingSection,
  MetricsDisclosed,
} from "../../api/types";
import { formatDateTime } from "../../lib/format";
import { statusRank } from "../../lib/permissions";
import { ROLE_NAME } from "../../lib/roles";
import { agentMeta } from "../agent/AgentSource";
import { thresholdText, zoneView } from "../score/view";

/*
 * 증권신고서 문서의 글(인쇄본 FilingPrintDocument · Word 내려받기 filingDocx 가 같이 쓴다).
 * 받은 판 · 종목 · 승인 기록의 서버 값을 문서 줄로 옮기기만 한다 — 숫자를 다시 계산하지 않는다(통과 · 실패 건수만 센다).
 * 두 출력이 같은 글 · 같은 순서가 되도록 표의 줄은 여기서만 만든다.
 */

export const sceneLabel: Record<EventScene, string> = {
  FESTIVAL: "FESTIVAL",
  STAGE: "STAGE",
  POP_UP: "POP-UP",
};

/** 기재 사항 줄의 근거(statements[].source.from) — FilingDiffCard 와 같은 말 */
export const sourceFrom: Record<string, string> = {
  scoreRun: "구조 설계 확정 채점 기록",
  facts: "신고서 기재 사항",
  issuer: "발행인(SPC) 원안 값",
};

export const diffOp: Record<string, string> = { changed: "변경", added: "추가", removed: "삭제" };

/** "2027-08-07" → "2027.08.07" */
export function dotDate(date: string | undefined): string {
  return date ? date.replaceAll("-", ".") : "—";
}

export function kindLabelOf(res: FilingResponse): string {
  const f = res.filing;
  if (f.kindLabel) return f.kindLabel;
  return f.kind === "issuer_original" ? "발행인(SPC) 원안" : "STAR Agent 초안";
}

/** 저장 파일 이름(확장자 없이) — PDF(인쇄 창의 문서 제목)와 Word 가 같은 이름: 증권신고서_BRF-27_v3 */
export function filingFileBase(code: string, version: number): string {
  return `증권신고서_${code}_v${version}`;
}

export interface ApprovalState {
  approved: boolean;
  label: string;
  detail: string;
}

/**
 * 결재 칸 — 종목 상태(서버)와 판 번호를 본다. 승인(§5.2)은 마지막 판을 결재하고, 광고 심사로 보낸 뒤에는 새 판을 만들 수 없다
 * (§1.7 draft_filing 은 구조 설계 · 신고서 작성에서만). 그래서 승인 뒤 종목의 최신 판 = 승인된 판, 그 앞의 판 = 대체된 판.
 * 승인 기록(GET /approval, §5.2.1)을 받았고 그 판이 승인된 판이면 결재 역할 · 시각을 서버 값으로 적는다(이름 · 계정 id 없이 역할만).
 */
export function approvalOf(
  event: Event,
  version: number,
  latest: number,
  record?: ApprovalRecord | null,
): ApprovalState {
  const rank = statusRank(event.status.code);
  if (version < latest) {
    return {
      approved: false,
      label: `대체된 판 — 뒤에 v${latest} 가 작성됨(이 판은 미승인)`,
      detail: "결재 대상은 마지막 판입니다.",
    };
  }
  if (rank >= statusRank("approved")) {
    const fallback = `Maker ${ROLE_NAME.issuer} → Checker ${ROLE_NAME.broker} · 종목 상태 '${event.status.label}'`;
    if (record && record.filingVersion === version) {
      const at = `승인 ${formatDateTime(record.approvedAt)}(KST)`;
      const detail =
        record.maker && record.checker
          ? `Maker ${record.maker.roleLabel} → Checker ${record.checker.roleLabel} · ${at}`
          : `데모 시작 상태로 승인(결재 기록 없음) · ${at}`;
      return { approved: true, label: "승인 완료", detail };
    }
    return { approved: true, label: "승인 완료", detail: fallback };
  }
  if (rank === statusRank("ad_review")) {
    return {
      approved: false,
      label: "결재 중 — 광고 심사 단계(승인 전)",
      detail: `Checker ${ROLE_NAME.broker}의 승인을 기다립니다. 승인 전까지 초안입니다.`,
    };
  }
  return {
    approved: false,
    label: "미승인 — 초안",
    detail: `Maker ${ROLE_NAME.issuer} → Checker ${ROLE_NAME.broker} 승인 전까지 확정이 아닙니다.`,
  };
}

/**
 * 내려받을 승인본의 판 — 승인 기록(§5.2.1 filingVersion)이 정본. 승인 전 종목은 null.
 * 기록을 받지 못했으면(오류) 결재 칸과 같은 규칙(승인 뒤 최신 판 = 승인된 판)으로, 기록에 판이 없으면(시드 · 판 없음) null.
 */
export function approvedVersionOf(
  event: Event,
  latest: number | null,
  record: { approval: ApprovalRecord | null } | undefined,
  recordFailed: boolean,
): number | null {
  if (statusRank(event.status.code) < statusRank("approved")) return null;
  if (record) return record.approval?.filingVersion ?? null;
  return recordFailed ? latest : null;
}

/** 표 한 칸 — 글자 또는 굵은 첫 줄 + 둘째 줄(결재 칸) */
export type DocCell = string | { strong: string; detail: string };
export type DocRow = [string, DocCell];

/** 발행인 — 부록 1 발행인(SPC) 개요의 상호(서버 값). 없으면(예전 판) 예전 문구 */
export function issuerNameOf(res: FilingResponse): string {
  const t = res.filing.annex?.tables.find((x) => x.key === "issuerOverview");
  const name = t?.kind === "keyValue" ? t.items.find((i) => i.label === "상호")?.value : undefined;
  return name ?? "발행인(SPC) — 가상";
}

/** 덱 v7 S3 "첫 장에 손실 시작 · 손익분기" — 요약정보 첫 문단(계약: 늘 규칙 문장 · 저장된 채점 값) */
export function keyRiskOf(res: FilingResponse): string | null {
  return res.filing.sections.find((s) => s.key === "summaryRisk")?.paragraphs?.[0] ?? null;
}

export function checkCounts(res: FilingResponse): {
  total: number;
  passed: number;
  failed: number;
} {
  const total = res.filing.checks.length;
  const passed = res.filing.checks.filter((c) => c.ok).length;
  return { total, passed, failed: total - passed };
}

export function versionText(res: FilingResponse, latest: number): string {
  const v = res.filing.version;
  return `v${v} · ${kindLabelOf(res)}${v === latest ? " · 최신 판" : ` · 지난 판(최신 v${latest})`}`;
}

/** 표지 표 — 발행인 · 모집 총액 · 판 · 작성 · 작성 일시 · 점검 · 결재 · 출력 일시 */
export function coverRows(
  event: Event,
  res: FilingResponse,
  latest: number,
  approval: ApprovalState,
  printedAt: string,
): DocRow[] {
  const f = res.filing;
  const original = f.kind === "issuer_original";
  const { total, passed, failed } = checkCounts(res);
  const o = event.offering;
  return [
    ["발행인", issuerNameOf(res)],
    [
      "모집 총액",
      `${formatWon(o.amount, { style: "exact" })}(${formatWon(o.amount)}) · 1주 ${formatWon(o.unitPrice, { style: "exact" })} × ${formatShares(o.units)}`,
    ],
    ["신고서 판", versionText(res, latest)],
    [
      "작성",
      original
        ? "발행인(SPC) 원안 — 발행인이 낸 문단(AI 아님)"
        : `STAR Agent — ${agentMeta(res.agent)}`,
    ],
    ["작성 일시", `${formatDateTime(f.createdAt)}(KST)`],
    ["필수 기재 점검", `${total}건 중 통과 ${passed} · 실패 ${failed} — 규칙 점검(AI 아님)`],
    ["결재 · 승인", { strong: approval.label, detail: approval.detail }],
    ["출력 일시", `${printedAt}(KST)`],
  ];
}

/** 표지의 규제 표시 — 서버 고지 줄 + 늘 붙는 줄(지우지 않는다) */
export function regulatoryLines(res: FilingResponse, approval: ApprovalState): string[] {
  const original = res.filing.kind === "issuer_original";
  return [
    ...res.disclosure.lines,
    "투자자 혜택은 증권과 별도입니다.",
    ...(!original && !approval.approved
      ? ["STAR Agent(AI)가 쓴 문단은 사람이 승인하기 전까지 초안입니다."]
      : []),
    "DART 제출은 모의 연동입니다. 이 문서는 해커톤 시연용 가상 문서입니다.",
  ];
}

export function overviewTitle(metrics: MetricsDisclosed | null): string {
  return metrics ? "모집 개요 · 투자 정보" : "모집 개요";
}

export const OVERVIEW_NO_METRICS =
  "투자 정보(손익분기 · 원금 손실 시작 판매율 · 민감도)는 승인된 최신 판에만 싣습니다. 이 판이 적은 값은 본문과 첨부의 기재 사항에 있습니다.";

/** 덱 v7 축제 종목(§0.4): 무엇이 증권인지(Upside 층만) · 조달 트랜치 — 서버 festival 값 그대로 */
export function festivalRows(event: Event): [string, string][] {
  const f = event.festival;
  if (!f) return [];
  const rows: [string, string][] = [];
  if (f.example?.isExample) rows.push(["행사 이름", f.example.notice]);
  if (f.upside)
    rows.push([
      "증권이 되는 층",
      `${f.upside.label} — ${f.upside.what.join(" · ")}${f.upside.revenue?.length ? ` / 수익: ${f.upside.revenue.join(" · ")}` : ""}`,
    ]);
  if (f.baseline)
    rows.push([
      "증권이 아닌 층",
      `${f.baseline.label} — ${f.baseline.what.join(" · ")} / ${f.baseline.fundedBy.join(" · ")}`,
    ]);
  if (f.capex !== undefined) rows.push(["Upside 사업비", formatWon(f.capex, { style: "exact" })]);
  for (const t of f.tranches ?? []) {
    rows.push([
      t.label,
      `${formatWon(t.amount, { style: "exact" })} · ${t.holder} · 목표 원금의 ${formatPercent(t.targetReturn.pct)}까지 · ${t.record} — ${t.note}`,
    ]);
  }
  if (f.waterfall?.length)
    rows.push(["회수재원 배분 순서", f.waterfall.map((w) => `${w.no} ${w.label}`).join(" → ")]);
  if (f.publicSupport)
    rows.push([
      f.publicSupport.label,
      `${f.publicSupport.items.join(" · ")} — ${f.publicSupport.note}`,
    ]);
  return rows;
}

/** 개요 — 모집 개요 표 */
export function overviewRows(event: Event): [string, string][] {
  const o = event.offering;
  return [
    ["종목", `${event.code} · ${event.name}`],
    ["분야 · 장소", `${sceneLabel[event.scene] ?? event.scene} · ${event.venueName}`],
    ["행사 기간", `${dotDate(event.startsOn)} ~ ${dotDate(event.endsOn)}`],
    ["청산 예정일", dotDate(event.liquidationOn)],
    ["1주 가격", formatWon(o.unitPrice, { style: "exact" })],
    ["모집 주수", `${formatShares(o.units)}(${formatShares(o.units, "short")})`],
    ["모집 총액", `${formatWon(o.amount, { style: "exact" })}(${formatWon(o.amount)})`],
    ["사업 개요", event.summary],
    ...festivalRows(event),
  ];
}

export const METRICS_TITLE = "투자 정보 — 승인된 증권신고서의 값";

export function metricsLead(metrics: MetricsDisclosed): string {
  return `${metrics.notice} · 근거 기록 ${formatDateTime(metrics.asOf)}(KST). 수익률은 가정일 뿐 보장하지 않습니다.`;
}

/** 투자 정보 표 — 승인 공시 값(§5.1 metrics) 그대로 */
export function metricsRows(event: Event, metrics: MetricsDisclosed): [string, string][] {
  return [
    ["기본 판매율 가정", formatPercent(metrics.baseSellThrough.pct)],
    [
      event.festival ? "관객 선순위 수익률(기본 가정)" : "투자자 수익률(기본 가정)",
      formatPercent(metrics.baseReturn.pct, { signed: true }),
    ],
    ["손익분기 판매율", thresholdText(metrics.breakEven)],
    ["원금 손실 시작 판매율", `${thresholdText(metrics.lossStart)} 미만`],
    ...(event.festival
      ? ([
          [
            "금융사 후순위 출자",
            `${formatWon(metrics.subordinatedAmount)} — 손실을 먼저 흡수 · 보증 아님`,
          ],
        ] as [string, string][])
      : ([
          ["발행인 후순위 자기투자", formatWon(metrics.subordinatedAmount)],
          ["이익 중 투자자 몫", formatPercent(metrics.investorProfitShare.pct)],
        ] as [string, string][])),
  ];
}

export const SENSITIVITY_HEAD = ["판매율", "총매출", "영업이익", "투자자 수익률", "구간"] as const;

/** 판매율 민감도 표의 줄 — [판매율, 총매출, 영업이익, 투자자 수익률, 구간] */
export function sensitivityRows(
  metrics: MetricsDisclosed,
): [string, string, string, string, string][] {
  return metrics.sensitivity.map((r) => [
    `${formatPercent(r.sellThrough.pct)}${r.isBase ? " (기본 가정)" : ""}`,
    formatWon(r.totalRevenue),
    formatWon(r.operatingProfit, { signed: true }),
    formatPercent(r.investorReturn.pct, { signed: true }),
    zoneView[r.zone]?.label ?? r.zone,
  ]);
}

/** 목차 뒤에 붙는 줄(부록 · 첨부) */
export function tocExtras(
  res: FilingResponse,
  diff: FilingDiffResponse | null,
): { id: string; label: string }[] {
  const f = res.filing;
  return [
    ...(f.annex
      ? [{ id: "fp-annex", label: "제2부. 발행인에 관한 사항(가상 발행인 · 재무 정보)" }]
      : []),
    { id: "fp-checks", label: "첨부 1. 필수 기재 점검 결과" },
    ...((f.statements?.length ?? 0) > 0
      ? [{ id: "fp-statements", label: "첨부 2. 기재 사항" }]
      : []),
    ...(diff
      ? [{ id: "fp-diff", label: `부록. 정정 대비표(v${diff.from.version} → v${diff.to.version})` }]
      : []),
  ];
}

export function sortedSections(res: FilingResponse): FilingSection[] {
  return [...res.filing.sections].sort((a, b) => a.no - b.no);
}

export const AI_DRAFT_NOTE =
  "초안 — 아래 문단은 STAR Agent(AI)가 썼습니다. 사람이 승인하기 전까지 확정이 아닙니다.";

export function annexHeading(): string {
  return "제2부 발행인에 관한 사항 — 가상 발행인 · 재무 정보";
}

export function annexLead(res: FilingResponse): string {
  const a = res.filing.annex;
  return a
    ? `${a.notice} · 기준일 ${dotDate(a.asOf)}. 표의 금액 단위는 백만 원(서버 원 단위 값을 줄여 적음).`
    : "";
}

export function checksLead(res: FilingResponse): string {
  const { total, passed, failed } = checkCounts(res);
  return `${total}건 중 통과 ${passed} · 실패 ${failed}. 점검 결과는 서버 규칙이 정합니다(AI 아님). 승인은 사람이 합니다.`;
}

export const STATEMENTS_LEAD =
  "정정 대비의 기준이 되는 기재 사항 줄입니다. 숫자는 이 판의 근거 기록에서 읽은 값입니다.";

export function diffHeading(diff: FilingDiffResponse): string {
  return `부록. 정정 대비표 — v${diff.from.version} ${diff.from.kindLabel} → v${diff.to.version} ${diff.to.kindLabel}`;
}

export function diffLead(diff: FilingDiffResponse): string {
  const s = diff.summary;
  const b = diff.basis;
  return `기재 사항 변경 ${s.changed} · 추가 ${s.added} · 삭제 ${s.removed} · 문단이 바뀐 목차 ${s.sectionsChanged}개. 근거 기록(구조 설계 확정): 기본 판매율 ${formatPercent(b.baseSellThrough.pct)} · 전년 동급 행사 판매율 ${formatPercent(b.prevYearSellThrough.pct)} · 손익분기 ${thresholdText(b.breakEven)} · 원금 손실 시작 ${thresholdText(b.lossStart)}.`;
}
