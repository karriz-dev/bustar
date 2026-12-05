/**
 * [목업] STAR Agent M2 주소(docs/api.md §6.4 T07 근거 문장 · §6.5 T08 신고서)가 아직 없을 때(404 NOT_FOUND —
 * "없는 주소")만 쓰는 앱 안의 가짜 서버다. 실제 서버 값이 아니다 — 화면은 이때 "목업 응답" 배지를 보인다.
 *
 * - 꼴은 §6.4 · §6.5 초안 그대로다. 초안이 바뀌면 이 파일과 api/types.ts 를 함께 고친다.
 * - LLM 을 부르지 않으므로 모든 응답은 `agent.source: "fallback"`(규칙 문장)이다 — AI 가 쓴 것처럼 보이지 않게.
 * - 점수 · 상태 · 점검 결과를 화면에서 만들지 않는다: 근거 문장은 받은 채점 기록의 채점 항목(label · detail)을
 *   옮겨 적기만 하고(§6.4 "대체 응답"), 신고서 목차 상태는 concept.md §3.2(WAVE-27)의 표를 옮겼다.
 * - 신고서 판은 이 모듈 안(가짜 서버의 저장소)에만 쌓인다 — 새로 고침하면 사라진다. 실제 종목 상태는 바뀌지 않는다.
 * 백엔드가 M2 주소를 열면(12-07) 이 경로는 저절로 쓰이지 않는다. 동결 점검(12-12)에서 지울지 정한다.
 */
import { ApiError } from "../client";
import type {
  AgentInfo,
  Disclosure,
  DraftFilingRequest,
  EventRef,
  EvidenceIndicator,
  EvidenceResponse,
  FieldSource,
  Filing,
  FilingCheck,
  FilingChecksResponse,
  FilingResponse,
  FilingSection,
  FilingSectionCode,
  ScoreResponse,
} from "../types";

/** 공개 주소 자체가 없다(백엔드가 아직 안 만듦) — 기록이 없는 것(…_NOT_FOUND)과 가른다 */
export function isMissingRoute(e: unknown): boolean {
  return (
    e instanceof ApiError && e.status === 404 && (e.code === undefined || e.code === "NOT_FOUND")
  );
}

const MOCK_DELAY_MS = import.meta.env.MODE === "test" ? 0 : 400;

function delay<T>(value: T, signal?: AbortSignal): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => resolve(value), MOCK_DELAY_MS);
    signal?.addEventListener("abort", () => {
      clearTimeout(t);
      reject(new DOMException("Aborted", "AbortError"));
    });
  });
}

const disclosure: Disclosure = {
  virtualData: true,
  mockIntegration: true,
  principalProtected: false,
  referralReward: "ticket_or_visit_only",
  lines: [
    "화면 예시 · 가상 데이터 · 모의 연동",
    "원금이 보장되지 않습니다.",
    "공유 보상은 예매 · 방문에만 연결되며 청약 전환에는 보상이 없습니다.",
  ],
};

function agent(task: string, fallbackReason: string): AgentInfo {
  return {
    source: "fallback",
    fallbackReason,
    task,
    model: "rules",
    promptVersion: `${task}-mock`,
    generatedAt: new Date().toISOString(),
    latencyMs: 0,
    usage: { inputTokens: 0, outputTokens: 0 },
  };
}

/* ---------- T07 근거 문장 ---------- */

/** 채점 항목 → §4.1 입력 칸(출처). 목업에서 출처 칸을 채우려고 둔 표 — 실제 출처는 서버가 준다 */
const itemSource: Record<string, FieldSource> = {
  venue: { field: "venue", label: "장소" },
  headliner: { field: "headlinerConfirmed", label: "핵심 콘텐츠 확정" },
  eventDays: { field: "eventDays", label: "행사 일수" },
  costScale: { field: "projectCost", label: "사업비" },
  prevYearBasis: { field: "prevYearSellThroughBp", label: "전년 동급 행사 판매율" },
  safetyMargin: { field: "baseSellThroughBp", label: "기본 판매율 가정" },
  sponsorPrepay: { field: "sponsorPrepayConfirmed", label: "협찬 선입금 확정" },
  rainInsurance: { field: "rainInsurance", label: "우천 · 취소 보험" },
  nonTicketShare: { field: "sponsorRevenue", label: "협찬 매출 총액" },
  issuerTrackRecord: { field: "issuerPriorEditions", label: "발행인 동급 행사 개최 실적" },
  artistContract: { field: "artistContractSigned", label: "출연 · 입점 계약 체결" },
  venueContract: { field: "venueContractSigned", label: "대관(장소) 계약 체결" },
  sponsorTier: { field: "sponsorTier", label: "협찬사 구분" },
  subordinatedRatio: { field: "subordinatedAmount", label: "발행인 후순위 자기투자" },
  lossStart: { field: "subordinatedAmount", label: "발행인 후순위 자기투자" },
  milestoneDrawdown: { field: "milestoneDrawdown", label: "마일스톤별 사업비 인출" },
  thirdPartyCustody: { field: "thirdPartyCustody", label: "청약금 · 매출금 제3자 보관" },
  principalFirst: { field: "principalFirst", label: "원금 우선 회수 순서" },
  investorProfitShare: { field: "investorProfitShareBp", label: "이익 중 투자자 몫" },
  salesDataLinked: { field: "salesDataLinked", label: "예매처 · PG 매출 연동 공시" },
  term: { field: "termMonths", label: "발행부터 청산까지" },
  settlementProcedure: { field: "settlementProcedure", label: "정산 · 분배 · 소각 절차" },
  refundOnUndersubscription: { field: "refundOnUndersubscription", label: "모집 미달 시 반환" },
  offeringToCost: { field: "units", label: "모집 주수" },
  broker: { field: "brokerStatus", label: "증권사" },
  trustee: { field: "trusteeStatus", label: "신탁" },
  minUnit: { field: "unitPrice", label: "1주 가격" },
  conflictDisclosed: { field: "conflictDisclosed", label: "이해상충 · 후순위 기재" },
  perksSeparated: { field: "perksSeparated", label: "혜택과 증권 분리" },
  referralTicketOnly: { field: "referralTicketOnly", label: "공유 보상은 예매 · 방문에만" },
  riskDisclosure: { field: "riskDisclosureWritten", label: "위험 고지" },
  prevYearSellThrough: { field: "prevYearSellThroughBp", label: "전년 동급 행사 판매율" },
  audienceScale: { field: "ticketCapacity", label: "판매 가능 티켓" },
  recurring: { field: "recurring", label: "정례 개최" },
  mdShare: { field: "fnbMdRevenue", label: "F&B · MD 매출" },
  localTourism: { field: "localTourismLinked", label: "부산 관광 · 지역 연계" },
};

/**
 * §6.4 대체 응답: 채점 항목의 label + detail 로 만든 규칙 문장. 지표마다 1~3개 — 덜 받은 항목부터.
 * 점수 · 합계는 채점 기록 그대로 옮긴다.
 */
export function evidenceFromRecord(
  record: ScoreResponse,
  fallbackReason: string,
): EvidenceResponse {
  const indicators: EvidenceIndicator[] = record.result.groups.flatMap((g) =>
    g.indicators.map((it) => {
      const ordered = [...it.items].sort((a, b) => a.points / a.maxPoints - b.points / b.maxPoints);
      return {
        key: it.key,
        name: it.name,
        score: it.score,
        max: it.max,
        sentences: ordered.slice(0, 3).map((item) => {
          const src = itemSource[item.key];
          return {
            // detail 의 " — " 뒤는 채점 구간 설명이라 문장에서는 뺀다(목업 표시용)
            text: `${item.label}: ${item.detail.split(" — ")[0]}`,
            sources: src ? [src] : [],
          };
        }),
      };
    }),
  );
  return {
    event: record.event,
    runId: record.run.id,
    inputVersion: record.run.inputVersion,
    total: record.result.total,
    indicators,
    agent: agent("evidence", fallbackReason),
    disclosure: record.disclosure,
  };
}

export const mockEvidence = {
  /** GET — LLM 을 부르지 않는다: 만든 적 없으면 규칙 문장(not_generated) */
  get(record: ScoreResponse, signal?: AbortSignal) {
    return delay(evidenceFromRecord(record, "not_generated"), signal);
  },
  /** POST — 목업은 LLM 이 없어 규칙 문장(사유 mock)을 돌려준다 */
  generate(record: ScoreResponse) {
    return delay(evidenceFromRecord(record, "mock"));
  },
};

/* ---------- T08 신고서 목차 · 누락 점검 ---------- */

/** 목차 8개(§6.5 key 순서 = concept.md §3.2)와 WAVE-27 의 상태(덱 04①) */
const outline: {
  key: string;
  title: string;
  base: FilingSectionCode;
  paragraphs: string[];
  sources: FieldSource[];
}[] = [
  {
    key: "summaryRisk",
    title: "요약정보 · 핵심투자위험",
    base: "done",
    paragraphs: [
      "[목업 문단] 이 증권은 원금이 보장되지 않습니다. 티켓 판매율이 원금 손실 시작 판매율 미만이면 발행인 후순위가 모두 쓰인 뒤 투자자 원금 손실이 시작됩니다. 수치는 M1 채점 · 시뮬 결과에서 옮깁니다.",
    ],
    sources: [{ field: "baseSellThroughBp", label: "기본 판매율 가정" }],
  },
  {
    key: "offering",
    title: "모집 또는 매출에 관한 사항",
    base: "done",
    paragraphs: ["[목업 문단] 1주 가격 · 모집 주수 · 모집 금액과 청약 · 배정 일정을 적습니다."],
    sources: [
      { field: "unitPrice", label: "1주 가격" },
      { field: "units", label: "모집 주수" },
    ],
  },
  {
    key: "businessDistribution",
    title: "공동사업의 내용 · 수익 배분 순서",
    base: "done",
    paragraphs: [
      "[목업 문단] 매출에서 사업비를 뺀 이익의 투자자 몫과 원금 우선 회수 순서를 적습니다.",
    ],
    sources: [
      { field: "investorProfitShareBp", label: "이익 중 투자자 몫" },
      { field: "principalFirst", label: "원금 우선 회수 순서" },
    ],
  },
  {
    key: "investmentRisk",
    title: "투자위험(판매 부진 · 우천 · 출연 취소)",
    base: "check",
    paragraphs: [
      "[목업 문단] 판매 부진 · 우천 · 출연 취소 위험과 대응(보험 가입 여부)을 적습니다.",
    ],
    sources: [{ field: "rainInsurance", label: "우천 · 취소 보험" }],
  },
  {
    key: "businessReality",
    title: "사업 실재성(대관 · 출연 계약)",
    base: "evidence",
    paragraphs: ["[목업 문단] 대관 계약 · 출연 계약 체결 사실과 근거 문서를 붙입니다."],
    sources: [
      { field: "venueContractSigned", label: "대관(장소) 계약 체결" },
      { field: "artistContractSigned", label: "출연 · 입점 계약 체결" },
    ],
  },
  {
    key: "custody",
    title: "청약금 · 매출금 제3자 보관(신탁)",
    base: "done",
    paragraphs: ["[목업 문단] 청약금과 매출금을 신탁에 보관하고 마일스톤별로 사업비를 인출합니다."],
    sources: [{ field: "thirdPartyCustody", label: "청약금 · 매출금 제3자 보관" }],
  },
  {
    key: "conflictSubordination",
    title: "이해상충 · 발행인 후순위 투자",
    base: "missing",
    paragraphs: [
      "[목업 문단] 발행인이 후순위로 자기투자하고 손실을 먼저 흡수한다는 사실과 이해상충 내용을 적습니다.",
    ],
    sources: [{ field: "subordinatedAmount", label: "발행인 후순위 자기투자" }],
  },
  {
    key: "disclosureSettlement",
    title: "수시공시 사유 · 정산 · 청산 절차",
    base: "done",
    paragraphs: [
      "[목업 문단] 판매율 · 헤드라이너 변경 같은 수시공시 사유와 정산 · 분배 · 소각 절차를 적습니다.",
    ],
    sources: [{ field: "settlementProcedure", label: "정산 · 분배 · 소각 절차" }],
  },
];

const statusLabel: Record<FilingSectionCode, string> = {
  done: "작성완료",
  check: "확인필요",
  evidence: "근거첨부",
  missing: "누락",
};

/** 규칙 점검표 — WAVE-27 은 이해상충 · 후순위 기재 하나가 걸린다(R2.2) */
function checksFor(conflictDisclosed: boolean): FilingCheck[] {
  return [
    {
      key: "lossStartDisclosed",
      label: "원금 손실 시작 판매율 요약 첫 장 기재",
      ok: true,
      severity: "required",
      message: "M1 채점 결과의 원금 손실 시작 판매율을 요약에 적었습니다.",
    },
    {
      key: "custodyDisclosed",
      label: "청약금 · 매출금 제3자 보관",
      ok: true,
      severity: "required",
      message: "신탁 보관 · 마일스톤 인출을 적었습니다.",
    },
    {
      key: "contractsEvidence",
      label: "사업 실재성 — 대관 · 출연 계약 근거",
      ok: true,
      severity: "required",
      message: "계약 체결 사실이 입력에 있습니다. 근거 문서를 붙여 주세요.",
    },
    {
      key: "conflictDisclosure",
      label: "이해상충 · 발행인 후순위 투자 기재",
      ok: conflictDisclosed,
      severity: "required",
      message: conflictDisclosed
        ? "발행인 후순위 자기투자와 이해상충 내용을 적었습니다."
        : "발행인 후순위 자기투자와 이해상충 내용을 기재해야 합니다.",
      fix: { field: "facts.conflictDisclosed" },
    },
  ];
}

function buildFiling(version: number, conflictDisclosed: boolean): Filing {
  const sections: FilingSection[] = outline.map((o, i) => {
    const code: FilingSectionCode =
      o.key === "conflictSubordination" && conflictDisclosed ? "done" : o.base;
    return {
      key: o.key,
      no: i + 1,
      title: o.title,
      status: { code, label: statusLabel[code] },
      paragraphs: code === "missing" ? [] : o.paragraphs,
      sources: code === "missing" ? [] : o.sources,
    };
  });
  const count = (c: FilingSectionCode) => sections.filter((s) => s.status.code === c).length;
  return {
    version,
    createdAt: new Date().toISOString(),
    createdBy: "목업",
    facts: { conflictDisclosed },
    sections,
    checks: checksFor(conflictDisclosed),
    summary: {
      sections: sections.length,
      done: count("done"),
      check: count("check"),
      evidence: count("evidence"),
      missing: count("missing"),
    },
  };
}

/** 가짜 서버의 저장소: 종목 id → 신고서 판(덧붙이기만) */
const store = new Map<string, Filing[]>();

function filingNotFound(): ApiError {
  return new ApiError({
    status: 404,
    requestId: "mock",
    code: "FILING_NOT_FOUND",
    serverMessage: "아직 신고서 초안이 없습니다.",
  });
}

export const mockFiling = {
  async get(event: EventRef, signal?: AbortSignal): Promise<FilingResponse> {
    const versions = store.get(event.id) ?? [];
    const latest = versions.at(-1);
    await delay(null, signal);
    if (!latest) throw filingNotFound();
    return { event, filing: latest, agent: agent("filing", "mock"), disclosure };
  },
  checks(event: EventRef, signal?: AbortSignal): Promise<FilingChecksResponse> {
    const latest = store.get(event.id)?.at(-1);
    return delay({ checks: checksFor(Boolean(latest?.facts.conflictDisclosed)) }, signal);
  },
  async draft(event: EventRef, body: DraftFilingRequest): Promise<FilingResponse> {
    const versions = store.get(event.id) ?? [];
    const prev = versions.at(-1);
    const conflictDisclosed =
      body.facts?.conflictDisclosed ?? prev?.facts.conflictDisclosed ?? false;
    const next = buildFiling(versions.length + 1, conflictDisclosed);
    store.set(event.id, [...versions, next]);
    await delay(null);
    return { event, filing: next, agent: agent("filing", "mock"), disclosure };
  },
  /** 시험용 — 가짜 서버 저장소 비우기 */
  reset() {
    store.clear();
  },
};
