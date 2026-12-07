import {
  type FinancialColumn,
  type FinancialRow,
  type FundingTone,
  formatPercent,
  type LayerSpec,
  type SensitivityRow,
  type SensitivityTag,
  type TrancheKey,
  type WaterfallKey,
  type WaterfallSegment,
} from "@bustar/ui";
import type {
  AnnexCell,
  AnnexColumn,
  AnnexTable,
  FestivalLayer,
  SimRow,
  SimRowFestival,
} from "../../api/types";

/*
 * 계약(§0.4 festival) 값을 @bustar/ui v7 컴포넌트의 props 로 옮기는 얇은 변환 — 값은 그대로, 계산 없음.
 * 같은 파일이 apps/web/src/features/festival/adapters.ts 에도 있다(둘을 같이 고친다).
 */

/** 자금 줄의 계열 점 색(그림만 — 업무 판단이 아니다). 서버 문구의 주체 낱말로 고른다 */
export function fundingTone(label: string): FundingTone {
  if (label.includes("관객")) return "fan";
  if (label.includes("금융사")) return "fin";
  if (label.includes("운영사")) return "ops";
  if (/시비|국비|예산|기금|부산시/.test(label)) return "city";
  return "neutral";
}

/** Baseline · Upside 한 층 — lead(한 줄) · 무엇을 · 누구 돈으로. fundedBy 를 바꿔 넣을 수 있다(승인 전 금액 숨김) */
export function layerSpec(layer: FestivalLayer, fundedBy: string[] = layer.fundedBy): LayerSpec {
  return {
    lead: layer.summary,
    what: layer.what,
    funding: fundedBy.map((label) => ({ label, tone: fundingTone(label) })),
  };
}

/** 계약 트랜치 key(senior · junior) → 디자인 계열(fan · fin) */
export function trancheKeyOf(key: string): TrancheKey {
  return key === "junior" ? "fin" : "fan";
}

/* ---------- 콘솔 전용(워터폴 · 민감도 · 신고서 부록) ---------- */

/** 워터폴 step key(§0.9) → 디자인 조각(design.md 7.8 기본안). 목표수익 · 초과 반분은 같은 수익 조각으로 합친다 */
const STEP_PART: Record<string, WaterfallKey> = {
  seniorPrincipal: "fan-principal",
  juniorPrincipal: "fin-principal",
  operatorBonus: "ops-fee",
  seniorTarget: "fan-return",
  seniorExcess: "fan-return",
  juniorTarget: "fin-return",
  juniorExcess: "fin-return",
  cityFund: "city-fund",
};

/** 받는 쪽(to: senior · junior · operator · city) 으로 고른다 — key 를 모를 때 */
const TO_PART: Record<string, WaterfallKey> = {
  senior: "fan-return",
  junior: "fin-return",
  operator: "ops-fee",
  city: "city-fund",
};

/**
 * 서버 순서의 step(금액) → WaterfallBar 조각. 같은 조각(예: 관객 목표수익 + 초과 반분)은 첫 자리에 묶어 금액을 잇는다 —
 * 그림 조각을 묶는 표시일 뿐 업무 계산이 아니다(합계 · 비율은 서버 값).
 */
export function waterfallSegments(
  steps: { key: string; amount: number; to?: string }[],
): WaterfallSegment[] {
  const out: WaterfallSegment[] = [];
  for (const s of steps) {
    const part = STEP_PART[s.key] ?? (s.to ? TO_PART[s.to] : undefined);
    if (!part) continue;
    const hit = out.find((o) => o.key === part);
    if (hit) hit.amount += s.amount;
    else out.push({ key: part, amount: s.amount });
  }
  return out;
}

/** 시뮬 행(Row.festival.waterfall) → 조각(§0.7 순서) */
export function segmentsOfRow(f: SimRowFestival): WaterfallSegment[] {
  const w = f.waterfall;
  return waterfallSegments([
    { key: "seniorPrincipal", amount: w.seniorPrincipal },
    { key: "juniorPrincipal", amount: w.juniorPrincipal },
    { key: "operatorBonus", amount: w.operatorBonus },
    { key: "seniorTarget", amount: w.seniorTarget },
    { key: "juniorTarget", amount: w.juniorTarget },
    { key: "cityFund", amount: w.cityFund },
    { key: "seniorExcess", amount: w.seniorExcess },
    { key: "juniorExcess", amount: w.juniorExcess },
  ]);
}

const MARKER_TAG: Record<string, SensitivityTag> = {
  current: "current",
  base: "base",
  breakEven: "break-even",
  lossStart: "loss-start",
};

/** 서버 sensitivity 줄 → SensitivityTable 줄(festival 이 없는 줄은 뺀다 — 예전 종목) */
export function sensitivityRows(rows: SimRow[]): SensitivityRow[] {
  const out: SensitivityRow[] = [];
  for (const r of rows) {
    const f = r.festival;
    if (!f) continue;
    const tags = r.markers.map((m) => MARKER_TAG[m]).filter((t): t is SensitivityTag => !!t);
    out.push({
      rate: r.sellThrough.pct,
      ...(tags.length > 0 ? { tags } : {}),
      tickets: f.upgradeSold,
      gross: f.grossSales,
      profit: f.businessProfit,
      fan: f.senior.return.pct,
      fin: f.junior.return.pct,
      city: f.city.total,
      zone: r.zone,
    });
  }
  return out;
}

/* 신고서 부록(§0.12 filing.annex) → FinancialStatement. 원 단위 금액은 백만 원으로 줄여 적는다(divisor) */

export const ANNEX_DIVISOR = 1_000_000;
export const ANNEX_UNIT = "백만 원";

function isRate(v: AnnexCell): v is { bp: number; pct: number } {
  return typeof v === "object" && v !== null && "pct" in v;
}

/** 한 칸 — won 은 숫자(표가 나눈다), 그 밖은 글자로 */
function annexValue(type: AnnexColumn["type"], v: AnnexCell): number | string | null {
  if (v === null || v === undefined) return null;
  if (isRate(v)) return formatPercent(v.pct);
  if (typeof v === "number") {
    if (type === "won") return v;
    if (type === "count") return v.toLocaleString("ko-KR");
    if (type === "rate") return formatPercent(v);
    return String(v);
  }
  if (type === "date") return v.replaceAll("-", ".");
  return v;
}

/** 부록 표 하나를 FinancialStatement 에 넘길 꼴 — keyValue 는 items(2열 표), table 은 columns · rows */
export type AnnexStatement =
  | {
      kind: "items";
      key: string;
      title: string;
      items: { label: string; value: string }[];
      notes: string[];
    }
  | {
      kind: "table";
      key: string;
      title: string;
      /** false 면 단위 줄을 숨긴다(원 단위 칸도 서버 단위도 없는 글자 · 개수 표) */
      unit: string | false;
      labelHeader: string;
      columns: FinancialColumn[];
      rows: FinancialRow[];
      notes: string[];
      /** 원 단위 금액 칸이 있으면 백만 원으로 줄여 적는다 */
      divisor: number;
    };

/** 부록 표 하나 → FinancialStatement props. keyValue 는 items(항목 · 값 2열 표 — 단위 줄 없음) */
export function annexStatement(t: AnnexTable): AnnexStatement {
  const title = `${t.no} ${t.title}`;
  const notes = t.notes ?? [];
  if (t.kind === "keyValue") {
    return { kind: "items", key: t.key, title, items: t.items, notes };
  }
  const [first, ...rest] = t.columns;
  const hasWon = rest.some((c) => c.type === "won");
  return {
    kind: "table",
    key: t.key,
    title,
    unit: hasWon ? ANNEX_UNIT : t.unit || false,
    labelHeader: first?.label ?? "과목",
    columns: rest.map((c) => ({
      key: c.key,
      label: c.label,
      kind: c.type === "text" || c.type === "date" ? "text" : "number",
    })),
    rows: t.rows.map((r) => ({
      label: first ? String(r.cells[first.key] ?? "") : r.key,
      values: rest.map((c) => annexValue(r.type ?? c.type, r.cells[c.key] ?? null)),
      ...(r.emphasis ? { kind: "total" as const } : {}),
    })),
    notes,
    divisor: hasWon ? ANNEX_DIVISOR : 1,
  };
}
