import {
  BRAND_FILES,
  FlagBadge,
  formatPercent,
  formatShares,
  formatWon,
  LOGO_ASPECT,
} from "@bustar/ui";
import { Check, FileText, X } from "lucide-react";
import type { ReactNode } from "react";
import type { DataFrom } from "../../api/queries/agent";
import type {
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
import { AnnexStatement } from "../festival/AnnexStatement";
import { thresholdText, zoneView } from "../score/view";
import { PRINT_NOTICE, VIRTUAL_MARK } from "./printStyles";

/*
 * 증권신고서 인쇄본(A4) — 받은 판(GET /events/{id}/filing?version=, docs/api.md §6.5)을 문서 꼴로 적기만 한다.
 * 상태 · 점검 결과 · 숫자는 모두 서버 값이다. 화면은 다시 계산하지 않는다(통과 · 실패 건수만 센다).
 * 승인 기록을 읽는 GET 주소가 없어 결재 칸은 종목 상태(§1.7)로만 적는다 — 사람 이름 · 계정 id 는 싣지 않는다(역할만).
 */

const sceneLabel: Record<EventScene, string> = {
  FESTIVAL: "FESTIVAL",
  STAGE: "STAGE",
  POP_UP: "POP-UP",
};

/** 기재 사항 줄의 근거(statements[].source.from) — FilingDiffCard 와 같은 말 */
const sourceFrom: Record<string, string> = {
  scoreRun: "구조 설계 확정 채점 기록",
  facts: "신고서 기재 사항",
  issuer: "발행인(SPC) 원안 값",
};

const diffOp: Record<string, string> = { changed: "변경", added: "추가", removed: "삭제" };

/** "2027-08-07" → "2027.08.07" */
function dotDate(date: string | undefined): string {
  return date ? date.replaceAll("-", ".") : "—";
}

export function kindLabelOf(res: FilingResponse): string {
  const f = res.filing;
  if (f.kindLabel) return f.kindLabel;
  return f.kind === "issuer_original" ? "발행인(SPC) 원안" : "STAR Agent 초안";
}

export interface ApprovalState {
  approved: boolean;
  label: string;
  detail: string;
}

/**
 * 결재 칸 — 종목 상태(서버)와 판 번호만 본다. 승인(§5.2)은 마지막 판을 결재하고, 광고 심사로 보낸 뒤에는 새 판을 만들 수 없다
 * (§1.7 draft_filing 은 구조 설계 · 신고서 작성에서만). 그래서 승인 뒤 종목의 최신 판 = 승인된 판, 그 앞의 판 = 대체된 판.
 */
export function approvalOf(event: Event, version: number, latest: number): ApprovalState {
  const rank = statusRank(event.status.code);
  if (version < latest) {
    return {
      approved: false,
      label: `대체된 판 — 뒤에 v${latest} 가 작성됨(이 판은 미승인)`,
      detail: "결재 대상은 마지막 판입니다.",
    };
  }
  if (rank >= statusRank("approved")) {
    return {
      approved: true,
      label: "승인 완료",
      detail: `Maker ${ROLE_NAME.issuer} → Checker ${ROLE_NAME.broker} · 종목 상태 '${event.status.label}'`,
    };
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

/* ---------- 작은 조각 ---------- */

const th =
  "border border-line-strong bg-surface-2 px-2 py-1.5 text-left align-top text-xs font-semibold text-fg";
const td = "border border-line-strong px-2 py-1.5 align-top text-xs text-fg";
const tdNum = `${td} text-right tabular-nums`;

function Heading({ id, children }: { id: string; children: ReactNode }) {
  return (
    <h2 id={id} className="m-0 border-b-2 border-fg pb-1 text-h3 font-bold tracking-tight text-fg">
      {children}
    </h2>
  );
}

/** 흑백 인쇄에서도 알아보는 테두리 표시(상태 · 원안) */
function Tag({ children, strong = false }: { children: ReactNode; strong?: boolean }) {
  return (
    <span
      className={
        strong
          ? "inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-sm border-2 border-fg px-1.5 py-0.5 text-2xs font-bold text-fg"
          : "inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-sm border border-line-strong px-1.5 py-0.5 text-2xs font-semibold text-fg-body"
      }
    >
      {children}
    </span>
  );
}

/** 문단을 쓴 쪽 — FilingPage 의 originBadge 와 같은 뜻(발행인(SPC) 원안 · AI · 규칙 문장). 문단 없음(none)은 표시 없음 */
function OriginTag({
  origin,
  kind,
  approved,
}: {
  origin: string | undefined;
  kind: string | undefined;
  approved: boolean;
}) {
  if (origin === "none") return null;
  if (kind === "issuer_original" || origin === "issuer")
    return (
      <Tag>
        <FileText aria-hidden className="size-3" />
        발행인(SPC) 원안
      </Tag>
    );
  if (origin === "llm")
    return <FlagBadge kind="ai-draft" label={approved ? "AI 작성" : "AI 초안"} />;
  if (origin === "rules") return <FlagBadge kind="fallback" label="규칙 문장" />;
  return null;
}

function KeyTable({ label, rows }: { label: string; rows: [string, ReactNode][] }) {
  return (
    <table className="w-full border-collapse" aria-label={label}>
      <tbody>
        {rows.map(([k, v]) => (
          <tr key={k}>
            <th scope="row" className={`${th} w-40`}>
              {k}
            </th>
            <td className={td}>{v}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/* ---------- 표지 ---------- */

function Cover({
  event,
  res,
  latest,
  from,
  approval,
  printedAt,
}: {
  event: Event;
  res: FilingResponse;
  latest: number;
  from: DataFrom;
  approval: ApprovalState;
  printedAt: string;
}) {
  const f = res.filing;
  const original = f.kind === "issuer_original";
  const passed = f.checks.filter((c) => c.ok).length;
  const failed = f.checks.length - passed;
  const writer = original
    ? "발행인(SPC) 원안 — 발행인이 낸 문단(AI 아님)"
    : `STAR Agent — ${agentMeta(res.agent)}`;
  // 덱 v7 S3 "첫 장에 손실 시작 · 손익분기" — 요약정보 첫 문단(계약: 늘 규칙 문장 · 저장된 채점 값)을 그대로 옮긴다
  const keyRisk = f.sections.find((s) => s.key === "summaryRisk")?.paragraphs?.[0] ?? null;
  // 발행인 — 부록 1 발행인(SPC) 개요의 상호(서버 값). 없으면(예전 판) 예전 문구
  const issuerTable = f.annex?.tables.find((t) => t.key === "issuerOverview");
  const issuerName =
    issuerTable?.kind === "keyValue"
      ? issuerTable.items.find((i) => i.label === "상호")?.value
      : undefined;
  return (
    <section aria-labelledby="fp-title" className="fp-cover flex flex-col gap-7">
      <div className="flex items-center justify-between gap-6 text-xs text-fg-muted">
        {/*
         * 정식 로고 흰 종이판(design.md 7.5 — 글자 · 테두리만 잉크색, 원본 크기 1260 × 324). 높이 48px(인쇄 zoom 0.8 → 약 10mm,
         * 최소 10mm). 여백 25%(12px) 밖에 글자. <img> 는 "배경 그래픽" 설정과 관계없이 인쇄된다.
         */}
        <span className="flex items-center gap-3">
          <img
            src={BRAND_FILES.printLight}
            alt="BUSTAR"
            width={Math.round(48 * LOGO_ASPECT)}
            height={48}
            className="block h-12 w-auto"
          />
          <span>STAR Launch 발행 콘솔 출력본</span>
        </span>
        <span className="font-mono">
          {event.code} · v{f.version}
        </span>
      </div>
      <div className="rounded-md border-2 border-fg px-5 py-4 text-center">
        <p className="m-0 text-h2 font-bold text-fg">{VIRTUAL_MARK}</p>
        <p className="m-0 mt-1 text-sm font-semibold text-fg">{PRINT_NOTICE}</p>
      </div>
      <header className="flex flex-col items-center gap-2 text-center">
        <h1 id="fp-title" className="m-0 text-display font-bold tracking-tight text-fg">
          증권신고서
          <span className="mt-2 block text-h3 font-semibold tracking-normal">
            (사업형 투자계약증권)
          </span>
        </h1>
        <p className="m-0 mt-5 text-h2 font-bold text-fg">{event.name}</p>
        <p className="m-0 font-mono text-md text-fg-body">{event.code}</p>
        <div className="mt-2 flex flex-wrap justify-center gap-1.5">
          <Tag strong>
            v{f.version} · {kindLabelOf(res)}
          </Tag>
          <FlagBadge kind="virtual" />
          <FlagBadge kind="mock" />
          {from === "mock" && <FlagBadge kind="mock" label="목업 응답" />}
        </div>
      </header>
      <KeyTable
        label="표지 정보"
        rows={[
          ["발행인", issuerName ?? "발행인(SPC) — 가상"],
          [
            "모집 총액",
            `${formatWon(event.offering.amount, { style: "exact" })}(${formatWon(event.offering.amount)}) · 1주 ${formatWon(event.offering.unitPrice, { style: "exact" })} × ${formatShares(event.offering.units)}`,
          ],
          [
            "신고서 판",
            `v${f.version} · ${kindLabelOf(res)}${f.version === latest ? " · 최신 판" : ` · 지난 판(최신 v${latest})`}`,
          ],
          ["작성", writer],
          ["작성 일시", `${formatDateTime(f.createdAt)}(KST)`],
          [
            "필수 기재 점검",
            `${f.checks.length}건 중 통과 ${passed} · 실패 ${failed} — 규칙 점검(AI 아님)`,
          ],
          [
            "결재 · 승인",
            <span key="approval" className="flex flex-col">
              <strong className="font-bold">{approval.label}</strong>
              <span>{approval.detail}</span>
            </span>,
          ],
          ["출력 일시", `${printedAt}(KST)`],
        ]}
      />
      {keyRisk && (
        <div className="fp-keep rounded-md border-2 border-fg p-4">
          <p className="m-0 mb-1 flex flex-wrap items-center gap-2 text-sm font-bold text-fg">
            핵심 투자위험
            <Tag>요약정보 첫 문단 · 규칙 문장</Tag>
          </p>
          <p className="m-0 text-sm text-fg">{keyRisk}</p>
        </div>
      )}
      <div className="fp-keep rounded-md border border-line-strong p-4">
        <p className="m-0 mb-1 text-xs font-bold text-fg">규제 표시</p>
        <ul className="m-0 list-disc pl-5 text-xs text-fg">
          {res.disclosure.lines.map((l) => (
            <li key={l}>{l}</li>
          ))}
          <li>투자자 혜택은 증권과 별도입니다.</li>
          {!original && !approval.approved && (
            <li>STAR Agent(AI)가 쓴 문단은 사람이 승인하기 전까지 초안입니다.</li>
          )}
          <li>DART 제출은 모의 연동입니다. 이 문서는 해커톤 시연용 가상 문서입니다.</li>
        </ul>
      </div>
    </section>
  );
}

/* ---------- 목차 ---------- */

function Toc({
  sections,
  extras,
  overview,
}: {
  sections: FilingSection[];
  extras: { id: string; label: string }[];
  overview: string;
}) {
  return (
    <nav aria-labelledby="fp-toc" className="flex flex-col gap-2">
      <Heading id="fp-toc">목차</Heading>
      <ol className="m-0 list-none p-0">
        <li className="border-b border-line py-1.5 text-sm">
          <a href="#fp-overview" className="flex gap-2 text-fg">
            <span className="w-10 shrink-0">개요</span>
            <span>{overview}</span>
          </a>
        </li>
        {sections.map((s) => (
          <li key={s.key} className="border-b border-line py-1.5 text-sm">
            <a href={`#fp-s-${s.key}`} className="flex items-baseline gap-2 text-fg">
              <span className="w-10 shrink-0 tabular-nums">{s.no}.</span>
              <span className="min-w-0 flex-1">{s.title}</span>
              <span className="shrink-0 text-xs text-fg-muted">{s.status.label}</span>
            </a>
          </li>
        ))}
        {extras.map((x) => (
          <li key={x.id} className="border-b border-line py-1.5 text-sm">
            <a href={`#${x.id}`} className="flex gap-2 text-fg">
              <span className="w-10 shrink-0" />
              <span>{x.label}</span>
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

/* ---------- 개요(숫자 표) ---------- */

function overviewTitle(metrics: MetricsDisclosed | null): string {
  return metrics ? "모집 개요 · 투자 정보" : "모집 개요";
}

function Overview({ event, metrics }: { event: Event; metrics: MetricsDisclosed | null }) {
  return (
    <section aria-labelledby="fp-overview" className="flex flex-col gap-3">
      {/* 머리와 개요 표를 한 쪽에(표 끝 한 줄만 다음 쪽으로 넘어가지 않게) */}
      <div className="fp-keep flex flex-col gap-3">
        <Heading id="fp-overview">개요 — {overviewTitle(metrics)}</Heading>
        <KeyTable
          label="모집 개요"
          rows={[
            ["종목", `${event.code} · ${event.name}`],
            ["분야 · 장소", `${sceneLabel[event.scene] ?? event.scene} · ${event.venueName}`],
            ["행사 기간", `${dotDate(event.startsOn)} ~ ${dotDate(event.endsOn)}`],
            ["청산 예정일", dotDate(event.liquidationOn)],
            ["1주 가격", formatWon(event.offering.unitPrice, { style: "exact" })],
            [
              "모집 주수",
              `${formatShares(event.offering.units)}(${formatShares(event.offering.units, "short")})`,
            ],
            [
              "모집 총액",
              `${formatWon(event.offering.amount, { style: "exact" })}(${formatWon(event.offering.amount)})`,
            ],
            ["사업 개요", event.summary],
            ...festivalRows(event),
          ]}
        />
      </div>
      {!metrics && (
        <p className="m-0 text-xs text-fg-body">
          투자 정보(손익분기 · 원금 손실 시작 판매율 · 민감도)는 승인된 최신 판에만 싣습니다. 이
          판이 적은 값은 본문과 첨부의 기재 사항에 있습니다.
        </p>
      )}
      {metrics && (
        <div className="flex flex-col gap-2">
          <div className="fp-keep flex flex-col gap-2">
            <h3 className="m-0 mt-2 text-sm font-bold text-fg">
              투자 정보 — 승인된 증권신고서의 값
            </h3>
            <p className="m-0 text-xs text-fg-body">
              {metrics.notice} · 근거 기록 {formatDateTime(metrics.asOf)}(KST). 수익률은 가정일 뿐
              보장하지 않습니다.
            </p>
            <KeyTable
              label="투자 정보"
              rows={[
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
              ]}
            />
          </div>
          {metrics.sensitivity.length > 0 && (
            <table className="w-full border-collapse" aria-label="판매율별 민감도">
              <thead>
                <tr>
                  <th scope="col" className={th}>
                    판매율
                  </th>
                  <th scope="col" className={`${th} text-right`}>
                    총매출
                  </th>
                  <th scope="col" className={`${th} text-right`}>
                    영업이익
                  </th>
                  <th scope="col" className={`${th} text-right`}>
                    투자자 수익률
                  </th>
                  <th scope="col" className={th}>
                    구간
                  </th>
                </tr>
              </thead>
              <tbody>
                {metrics.sensitivity.map((r) => (
                  <tr key={r.sellThrough.bp}>
                    <th scope="row" className={`${th} tabular-nums`}>
                      {formatPercent(r.sellThrough.pct)}
                      {r.isBase ? " (기본 가정)" : ""}
                    </th>
                    <td className={tdNum}>{formatWon(r.totalRevenue)}</td>
                    <td className={tdNum}>{formatWon(r.operatingProfit, { signed: true })}</td>
                    <td className={tdNum}>
                      {formatPercent(r.investorReturn.pct, { signed: true })}
                    </td>
                    <td className={td}>{zoneView[r.zone]?.label ?? r.zone}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </section>
  );
}

/** 덱 v7 축제 종목(§0.4): 무엇이 증권인지(Upside 층만) · 조달 트랜치 — 서버 festival 값 그대로 */
function festivalRows(event: Event): [string, string][] {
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

/* ---------- 부록 — 가상 발행인 · 재무제표(§0.12, D-38) ---------- */

function AnnexAppendix({ res }: { res: FilingResponse }) {
  const a = res.filing.annex;
  if (!a) return null;
  return (
    <section aria-labelledby="fp-annex" className="flex flex-col gap-5">
      <Heading id="fp-annex">제2부 발행인에 관한 사항 — 가상 발행인 · 재무 정보</Heading>
      <p className="fp-keep m-0 rounded-sm border-2 border-fg px-3 py-2 text-xs font-semibold text-fg">
        {a.notice} · 기준일 {dotDate(a.asOf)}. 표의 금액 단위는 백만 원(서버 원 단위 값을 줄여
        적음).
      </p>
      {a.tables.map((t) => (
        // 표 하나가 쪽에서 갈라지지 않게(한 쪽보다 긴 표는 줄 단위로 넘어가고 머리 줄이 반복된다)
        <div key={t.key} className="fp-keep">
          <AnnexStatement table={t} />
        </div>
      ))}
    </section>
  );
}

/* ---------- 본문 ---------- */

function SectionBlock({
  section,
  res,
  approved,
}: {
  section: FilingSection;
  res: FilingResponse;
  approved: boolean;
}) {
  const [first, ...rest] = section.paragraphs;
  const failing = res.filing.checks.filter((c) => !c.ok && c.section === section.key);
  const missing = section.status.code === "missing";
  const hid = `fp-s-${section.key}-h`;
  return (
    <section id={`fp-s-${section.key}`} aria-labelledby={hid} className="flex flex-col gap-2">
      <div className="fp-keep flex flex-col gap-2">
        <div className="flex flex-wrap items-end gap-2 border-b border-line-strong pb-1">
          <h2 id={hid} className="m-0 min-w-0 flex-1 text-h3 font-bold text-fg">
            {section.no}. {section.title}
          </h2>
          <span className="flex items-center gap-1.5">
            <OriginTag origin={section.origin} kind={res.filing.kind} approved={approved} />
            <Tag strong={missing}>{section.status.label}</Tag>
          </span>
        </div>
        {first === undefined ? (
          <p className="m-0 rounded-sm border-2 border-dashed border-fg p-3 text-sm font-semibold text-fg">
            {missing
              ? "누락 — 이 판에는 이 항목의 문단이 없습니다."
              : "이 항목의 문단이 아직 없습니다."}
          </p>
        ) : (
          <p className="m-0 text-sm text-fg">{first}</p>
        )}
      </div>
      {rest.map((p) => (
        <p key={p} className="m-0 text-sm text-fg">
          {p}
        </p>
      ))}
      {failing.length > 0 && (
        <p className="m-0 rounded-sm border border-fg px-2 py-1 text-xs font-semibold text-fg">
          필수 기재 점검 실패: {failing.map((c) => c.label).join(" · ")}
        </p>
      )}
      {section.sources.length > 0 && (
        <p className="m-0 text-2xs text-fg-muted">
          근거 입력: {section.sources.map((s) => s.label).join(" · ")}
        </p>
      )}
    </section>
  );
}

/* ---------- 첨부: 점검 · 기재 사항 ---------- */

function ChecksTable({ res }: { res: FilingResponse }) {
  const f = res.filing;
  const titleOf = new Map(f.sections.map((s) => [s.key, s.no]));
  const passed = f.checks.filter((c) => c.ok).length;
  return (
    <section aria-labelledby="fp-checks" className="flex flex-col gap-2">
      <div className="fp-keep fp-lead flex flex-col gap-2">
        <Heading id="fp-checks">첨부 1. 필수 기재 점검 결과</Heading>
        <p className="m-0 text-xs text-fg-body">
          {f.checks.length}건 중 통과 {passed} · 실패 {f.checks.length - passed}. 점검 결과는 서버
          규칙이 정합니다(AI 아님). 승인은 사람이 합니다.
        </p>
      </div>
      <table className="w-full border-collapse" aria-label="필수 기재 점검 결과">
        <thead>
          <tr>
            <th scope="col" className={`${th} w-8 text-right`}>
              번호
            </th>
            <th scope="col" className={th}>
              점검 항목
            </th>
            <th scope="col" className={`${th} w-16`}>
              결과
            </th>
            <th scope="col" className={th}>
              내용
            </th>
            <th scope="col" className={`${th} w-14`}>
              목차
            </th>
          </tr>
        </thead>
        <tbody>
          {f.checks.map((c, i) => (
            <tr key={c.key}>
              <td className={tdNum}>{i + 1}</td>
              <th scope="row" className={`${td} text-left ${c.ok ? "font-medium" : "font-bold"}`}>
                {c.label}
              </th>
              <td className={td}>
                <span className="inline-flex items-center gap-1 font-bold">
                  {c.ok ? (
                    <Check aria-hidden className="size-3.5" />
                  ) : (
                    <X aria-hidden className="size-3.5" />
                  )}
                  {c.ok ? "통과" : "실패"}
                </span>
              </td>
              <td className={td}>{c.message}</td>
              <td className={td}>
                {c.section && titleOf.has(c.section) ? `항목 ${titleOf.get(c.section)}` : "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function StatementsTable({ res }: { res: FilingResponse }) {
  const statements = res.filing.statements ?? [];
  const noOf = new Map(res.filing.sections.map((s) => [s.key, s.no]));
  return (
    <section aria-labelledby="fp-statements" className="flex flex-col gap-2">
      <div className="fp-keep fp-lead flex flex-col gap-2">
        <Heading id="fp-statements">첨부 2. 기재 사항</Heading>
        <p className="m-0 text-xs text-fg-body">
          정정 대비의 기준이 되는 기재 사항 줄입니다. 숫자는 이 판의 근거 기록에서 읽은 값입니다.
        </p>
      </div>
      <table className="w-full border-collapse" aria-label="기재 사항">
        <thead>
          <tr>
            <th scope="col" className={th}>
              항목
            </th>
            <th scope="col" className={th}>
              기재 내용
            </th>
            <th scope="col" className={`${th} w-14 text-right`}>
              값
            </th>
            <th scope="col" className={th}>
              근거
            </th>
          </tr>
        </thead>
        <tbody>
          {statements.map((s) => (
            <tr key={s.key}>
              <th scope="row" className={`${td} text-left font-semibold`}>
                {s.label}
                {noOf.has(s.section) && (
                  <span className="block font-normal text-fg-muted">
                    항목 {noOf.get(s.section)}
                  </span>
                )}
              </th>
              <td className={td}>{s.text}</td>
              <td className={tdNum}>{s.value ? formatPercent(s.value.pct) : "—"}</td>
              <td className={td}>
                {s.source.label} · {sourceFrom[s.source.from] ?? s.source.from}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

/* ---------- 부록: 정정 대비표(§6.6) ---------- */

function DiffAppendix({ diff }: { diff: FilingDiffResponse }) {
  const s = diff.summary;
  return (
    <section aria-labelledby="fp-diff" className="flex flex-col gap-2">
      <div className="fp-keep fp-lead flex flex-col gap-2">
        <Heading id="fp-diff">
          부록. 정정 대비표 — v{diff.from.version} {diff.from.kindLabel} → v{diff.to.version}{" "}
          {diff.to.kindLabel}
        </Heading>
        <p className="m-0 text-xs text-fg-body">
          기재 사항 변경 {s.changed} · 추가 {s.added} · 삭제 {s.removed} · 문단이 바뀐 목차{" "}
          {s.sectionsChanged}개. 근거 기록(구조 설계 확정): 기본 판매율{" "}
          {formatPercent(diff.basis.baseSellThrough.pct)} · 전년 동급 행사 판매율{" "}
          {formatPercent(diff.basis.prevYearSellThrough.pct)} · 손익분기{" "}
          {thresholdText(diff.basis.breakEven)} · 원금 손실 시작{" "}
          {thresholdText(diff.basis.lossStart)}.
        </p>
      </div>
      {diff.changes.length > 0 && (
        <table className="w-full border-collapse" aria-label="기재 사항 정정">
          <thead>
            <tr>
              <th scope="col" className={`${th} w-28`}>
                항목
              </th>
              <th scope="col" className={`${th} w-12`}>
                구분
              </th>
              <th scope="col" className={`${th} w-1/3`}>
                정정 전
              </th>
              <th scope="col" className={`${th} w-1/3`}>
                정정 후
              </th>
            </tr>
          </thead>
          <tbody>
            {diff.changes.map((c) => (
              <tr key={c.key}>
                <th scope="row" className={`${td} text-left font-semibold`}>
                  {c.label}
                </th>
                <td className={`${td} font-bold`}>{diffOp[c.op] ?? c.op}</td>
                <td className={td}>{c.before ?? "(기재 없음)"}</td>
                <td className={td}>
                  {c.after ?? "(삭제)"}
                  {c.source && (
                    <span className="mt-0.5 block text-fg-muted">
                      근거: {c.source.label} · {sourceFrom[c.source.from] ?? c.source.from}
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <table className="w-full border-collapse" aria-label="목차별 정정">
        <thead>
          <tr>
            <th scope="col" className={th}>
              목차
            </th>
            <th scope="col" className={`${th} w-20`}>
              정정 전
            </th>
            <th scope="col" className={`${th} w-20`}>
              정정 후
            </th>
            <th scope="col" className={`${th} w-16`}>
              문단
            </th>
          </tr>
        </thead>
        <tbody>
          {diff.sections.map((x) => (
            <tr key={x.key}>
              <th scope="row" className={`${td} text-left font-medium`}>
                {x.no}. {x.title}
              </th>
              <td className={td}>{x.statusBefore?.label ?? "—"}</td>
              <td className={td}>{x.statusAfter?.label ?? "—"}</td>
              <td className={`${td} ${x.changed ? "font-bold" : ""}`}>
                {x.changed ? "바뀜" : "같음"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

/* ---------- 문서 ---------- */

export interface FilingPrintDocumentProps {
  event: Event;
  res: FilingResponse;
  /** 최신 판 번호(서버) */
  latest: number;
  from: DataFrom;
  /** 앞 판 → 이 판 정정 대비(판이 2 이상일 때). 없으면 부록을 뺀다 */
  diff: FilingDiffResponse | null;
  /** 승인 뒤 공개 종목의 투자 정보(§5.1) — 승인된 최신 판에만 */
  metrics: MetricsDisclosed | null;
  /** 출력 일시(KST 글자) */
  printedAt: string;
}

export function FilingPrintDocument({
  event,
  res,
  latest,
  from,
  diff,
  metrics,
  printedAt,
}: FilingPrintDocumentProps) {
  const f = res.filing;
  const approval = approvalOf(event, f.version, latest);
  const sections = [...f.sections].sort((a, b) => a.no - b.no);
  const hasStatements = (f.statements?.length ?? 0) > 0;
  const extras = [
    ...(f.annex
      ? [{ id: "fp-annex", label: "제2부. 발행인에 관한 사항(가상 발행인 · 재무 정보)" }]
      : []),
    { id: "fp-checks", label: "첨부 1. 필수 기재 점검 결과" },
    ...(hasStatements ? [{ id: "fp-statements", label: "첨부 2. 기재 사항" }] : []),
    ...(diff
      ? [{ id: "fp-diff", label: `부록. 정정 대비표(v${diff.from.version} → v${diff.to.version})` }]
      : []),
  ];
  return (
    <article aria-label="증권신고서 인쇄본" className="fp-doc flex flex-col gap-7 text-fg">
      <Cover
        event={event}
        res={res}
        latest={latest}
        from={from}
        approval={approval}
        printedAt={printedAt}
      />
      <Toc
        sections={sections}
        extras={extras}
        overview={overviewTitle(approval.approved ? metrics : null)}
      />
      <Overview event={event} metrics={approval.approved ? metrics : null} />
      <div className="flex flex-col gap-6">
        {f.kind !== "issuer_original" && !approval.approved && (
          <p className="fp-keep m-0 rounded-sm border border-line-strong px-3 py-2 text-xs text-fg">
            초안 — 아래 문단은 STAR Agent(AI)가 썼습니다. 사람이 승인하기 전까지 확정이 아닙니다.
          </p>
        )}
        {sections.map((s) => (
          <SectionBlock key={s.key} section={s} res={res} approved={approval.approved} />
        ))}
      </div>
      <AnnexAppendix res={res} />
      <ChecksTable res={res} />
      {hasStatements && <StatementsTable res={res} />}
      {diff && <DiffAppendix diff={diff} />}
    </article>
  );
}
