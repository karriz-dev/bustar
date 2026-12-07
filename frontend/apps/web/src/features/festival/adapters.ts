import type { FundingTone, LayerSpec, TrancheKey } from "@bustar/ui";
import type { FestivalLayer } from "../../api/types";

/*
 * 계약(§0.4 festival) 값을 @bustar/ui v7 컴포넌트의 props 로 옮기는 얇은 변환 — 값은 그대로, 계산 없음.
 * 같은 파일이 apps/admin/src/features/festival/adapters.ts 에도 있다(둘을 같이 고친다).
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
