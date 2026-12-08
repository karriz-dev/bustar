import { BRAND_FILES, FlagBadge, formatPercent, LOGO_ASPECT } from "@bustar/ui";
import { Check, FileText, X } from "lucide-react";
import type { ReactNode } from "react";
import type { DataFrom } from "../../api/queries/agent";
import type {
  ApprovalRecord,
  Event,
  FilingDiffResponse,
  FilingResponse,
  FilingSection,
  MetricsDisclosed,
} from "../../api/types";
import { AnnexStatement } from "../festival/AnnexStatement";
import {
  AI_DRAFT_NOTE,
  type ApprovalState,
  annexHeading,
  annexLead,
  approvalOf,
  checksLead,
  coverRows,
  type DocCell,
  diffHeading,
  diffLead,
  diffOp,
  keyRiskOf,
  kindLabelOf,
  METRICS_TITLE,
  metricsLead,
  metricsRows,
  OVERVIEW_NO_METRICS,
  overviewRows,
  overviewTitle,
  regulatoryLines,
  STATEMENTS_LEAD,
  sensitivityRows,
  sortedSections,
  sourceFrom,
  tocExtras,
} from "./filingText";
import { PRINT_NOTICE, VIRTUAL_MARK } from "./printStyles";

/*
 * 증권신고서 인쇄본(A4) — 받은 판(GET /events/{id}/filing?version=, docs/api.md §6.5)을 문서 꼴로 적기만 한다.
 * 상태 · 점검 결과 · 숫자는 모두 서버 값이다. 화면은 다시 계산하지 않는다(통과 · 실패 건수만 센다).
 * 표의 줄 · 문구는 filingText.ts 에서 만든다 — Word 내려받기(filingDocx.ts)와 같은 글 · 같은 순서.
 * 결재 칸은 종목 상태(§1.7) + 승인 기록(§5.2.1, 있으면)으로 적는다 — 사람 이름 · 계정 id 는 싣지 않는다(역할만).
 */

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

function cellNode(v: DocCell): ReactNode {
  if (typeof v === "string") return v;
  return (
    <span className="flex flex-col">
      <strong className="font-bold">{v.strong}</strong>
      <span>{v.detail}</span>
    </span>
  );
}

function KeyTable({ label, rows }: { label: string; rows: [string, DocCell][] }) {
  return (
    <table className="w-full border-collapse" aria-label={label}>
      <tbody>
        {rows.map(([k, v]) => (
          <tr key={k}>
            <th scope="row" className={`${th} w-40`}>
              {k}
            </th>
            <td className={td}>{cellNode(v)}</td>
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
  // 덱 v7 S3 "첫 장에 손실 시작 · 손익분기" — 요약정보 첫 문단(계약: 늘 규칙 문장 · 저장된 채점 값)을 그대로 옮긴다
  const keyRisk = keyRiskOf(res);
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
      <KeyTable label="표지 정보" rows={coverRows(event, res, latest, approval, printedAt)} />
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
          {regulatoryLines(res, approval).map((l) => (
            <li key={l}>{l}</li>
          ))}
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

function Overview({ event, metrics }: { event: Event; metrics: MetricsDisclosed | null }) {
  return (
    <section aria-labelledby="fp-overview" className="flex flex-col gap-3">
      {/* 머리와 개요 표를 한 쪽에(표 끝 한 줄만 다음 쪽으로 넘어가지 않게) */}
      <div className="fp-keep flex flex-col gap-3">
        <Heading id="fp-overview">개요 — {overviewTitle(metrics)}</Heading>
        <KeyTable label="모집 개요" rows={overviewRows(event)} />
      </div>
      {!metrics && <p className="m-0 text-xs text-fg-body">{OVERVIEW_NO_METRICS}</p>}
      {metrics && (
        <div className="flex flex-col gap-2">
          <div className="fp-keep flex flex-col gap-2">
            <h3 className="m-0 mt-2 text-sm font-bold text-fg">{METRICS_TITLE}</h3>
            <p className="m-0 text-xs text-fg-body">{metricsLead(metrics)}</p>
            <KeyTable label="투자 정보" rows={metricsRows(event, metrics)} />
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
                {sensitivityRows(metrics).map(([rate, revenue, profit, ret, zone]) => (
                  <tr key={rate}>
                    <th scope="row" className={`${th} tabular-nums`}>
                      {rate}
                    </th>
                    <td className={tdNum}>{revenue}</td>
                    <td className={tdNum}>{profit}</td>
                    <td className={tdNum}>{ret}</td>
                    <td className={td}>{zone}</td>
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

/* ---------- 부록 — 가상 발행인 · 재무제표(§0.12, D-38) ---------- */

function AnnexAppendix({ res }: { res: FilingResponse }) {
  const a = res.filing.annex;
  if (!a) return null;
  return (
    <section aria-labelledby="fp-annex" className="flex flex-col gap-5">
      <Heading id="fp-annex">{annexHeading()}</Heading>
      <p className="fp-keep m-0 rounded-sm border-2 border-fg px-3 py-2 text-xs font-semibold text-fg">
        {annexLead(res)}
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
  return (
    <section aria-labelledby="fp-checks" className="flex flex-col gap-2">
      <div className="fp-keep fp-lead flex flex-col gap-2">
        <Heading id="fp-checks">첨부 1. 필수 기재 점검 결과</Heading>
        <p className="m-0 text-xs text-fg-body">{checksLead(res)}</p>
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
        <p className="m-0 text-xs text-fg-body">{STATEMENTS_LEAD}</p>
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
  return (
    <section aria-labelledby="fp-diff" className="flex flex-col gap-2">
      <div className="fp-keep fp-lead flex flex-col gap-2">
        <Heading id="fp-diff">{diffHeading(diff)}</Heading>
        <p className="m-0 text-xs text-fg-body">{diffLead(diff)}</p>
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
  /** 승인 기록(§5.2.1) — 받았으면 결재 칸에 역할 · 시각을 적는다 */
  approvalRecord?: ApprovalRecord | null;
}

export function FilingPrintDocument({
  event,
  res,
  latest,
  from,
  diff,
  metrics,
  printedAt,
  approvalRecord = null,
}: FilingPrintDocumentProps) {
  const f = res.filing;
  const approval = approvalOf(event, f.version, latest, approvalRecord);
  const sections = sortedSections(res);
  const hasStatements = (f.statements?.length ?? 0) > 0;
  const extras = tocExtras(res, diff);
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
            {AI_DRAFT_NOTE}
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
