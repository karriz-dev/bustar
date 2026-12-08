import { FINANCIAL_VIRTUAL_TEXT, formatPercent } from "@bustar/ui";
import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  ImageRun,
  type IParagraphOptions,
  type ITableCellBorders,
  Packer,
  PageNumber,
  Paragraph,
  Tab,
  Table,
  TableCell,
  TableLayoutType,
  TableRow,
  TabStopType,
  TextRun,
  WidthType,
} from "docx";
import type {
  ApprovalRecord,
  Event,
  FilingDiffResponse,
  FilingResponse,
  FilingSection,
  MetricsDisclosed,
} from "../../api/types";
import { annexStatement } from "../festival/adapters";
import {
  AI_DRAFT_NOTE,
  annexHeading,
  annexLead,
  approvalOf,
  checksLead,
  coverRows,
  type DocCell,
  diffHeading,
  diffLead,
  diffOp,
  filingFileBase,
  keyRiskOf,
  kindLabelOf,
  METRICS_TITLE,
  metricsLead,
  metricsRows,
  OVERVIEW_NO_METRICS,
  overviewRows,
  overviewTitle,
  regulatoryLines,
  SENSITIVITY_HEAD,
  STATEMENTS_LEAD,
  sensitivityRows,
  sortedSections,
  sourceFrom,
  tocExtras,
} from "./filingText";
import { PRINT_NOTICE, VIRTUAL_MARK } from "./printStyles";

/*
 * 승인된 증권신고서 → Word(.docx) — 인쇄본(FilingPrintDocument)과 같은 서버 값 · 같은 순서를 고칠 수 있는 Word 문서로 적는다.
 * 표지(가상 띠 · 발행인 · 모집 총액 · 판 · 작성 · 결재) → 핵심 투자위험 → 규제 표시 → 목차 → 개요(투자 정보 · 판매율 민감도)
 * → 본문 8항목 → 제2부 부록 표 → 첨부 1 점검 → 첨부 2 기재 사항 → 정정 대비표.
 * 표는 모두 Word 표(고칠 수 있음). 매 쪽 머리(종목 · 판 · 가상 표시)와 꼬리(가상 고지 · 쪽 번호 n / N)를 넣는다.
 * 글꼴 맑은 고딕 · A4 세로 · 여백은 인쇄본과 같다(18 · 16 · 20mm). 색은 쓰지 않는다(검은 글자 · 검은 선 — 흑백 인쇄).
 * 이 모듈은 'Word' 단추를 누를 때만 불러온다(docx 라이브러리를 첫 화면 묶음에 넣지 않는다).
 */

const FONT = "맑은 고딕";

/** twip(1/20 pt) — mm 를 Word 단위로 */
const mm = (v: number) => Math.round((v * 1440) / 25.4);
const PAGE = { width: 11906, height: 16838 }; // A4 = 210 × 297mm
const MARGIN = { top: mm(18), right: mm(16), bottom: mm(20), left: mm(16) };
/** 본문 폭(178mm) */
const BODY = PAGE.width - MARGIN.left - MARGIN.right;

/** 글자 크기(반 pt) */
const SZ = {
  title: 48,
  sub: 28,
  h1: 28,
  h3: 22,
  body: 20,
  table: 18,
  small: 16,
  tiny: 15,
} as const;

const line = (size: number) => ({ style: BorderStyle.SINGLE, size, color: "auto" });
const CELL_BORDERS: ITableCellBorders = {
  top: line(4),
  bottom: line(4),
  left: line(4),
  right: line(4),
};

export interface FilingDocInput {
  event: Event;
  res: FilingResponse;
  /** 최신 판 번호(서버) */
  latest: number;
  /** 앞 판 → 이 판 정정 대비(판이 2 이상일 때). 없으면 부록을 뺀다 */
  diff: FilingDiffResponse | null;
  /** 승인 뒤 공개 종목의 투자 정보(§5.1) */
  metrics: MetricsDisclosed | null;
  /** 출력 일시(KST 글자) */
  printedAt: string;
  /** 승인 기록(§5.2.1) — 결재 칸의 역할 · 시각 */
  approvalRecord?: ApprovalRecord | null;
  /** 표지 로고(흰 종이판 PNG). 없으면 글자만 */
  logo?: ArrayBuffer | null;
}

/* ---------- 조각 ---------- */

interface RunOpts {
  bold?: boolean;
  size?: number;
}

function run(text: string, o: RunOpts = {}): TextRun {
  return new TextRun({
    text,
    ...(o.bold ? { bold: true } : {}),
    ...(o.size ? { size: o.size } : {}),
  });
}

/** 오른쪽 탭 뒤의 글(머리 · 꼬리 · 표지 첫 줄의 오른쪽 끝) */
function tabbed(text: string, size: number): TextRun {
  return new TextRun({ size, children: [new Tab(), text] });
}

function para(
  text: string | TextRun[],
  o: RunOpts & Omit<IParagraphOptions, "children" | "text"> = {},
): Paragraph {
  const { bold, size, ...rest } = o;
  const children =
    typeof text === "string"
      ? [run(text, { ...(bold ? { bold } : {}), ...(size ? { size } : {}) })]
      : text;
  return new Paragraph({ ...rest, children });
}

/** 굵은 아래 선 제목(인쇄본 Heading) — 다음 줄과 같은 쪽에 */
function heading(text: string): Paragraph {
  return para(text, {
    bold: true,
    size: SZ.h1,
    keepNext: true,
    spacing: { before: 360, after: 120 },
    border: { bottom: { ...line(12), space: 2 } },
  });
}

function subheading(text: string): Paragraph {
  return para(text, {
    bold: true,
    size: SZ.h3,
    keepNext: true,
    spacing: { before: 200, after: 80 },
  });
}

/** 테두리 상자(인쇄본의 테두리 문단) — 붙은 문단끼리 한 상자로 묶인다 */
function boxed(
  lines: { text: string; bold?: boolean; size?: number; bullet?: boolean }[],
  o: { thick?: boolean; center?: boolean } = {},
): Paragraph[] {
  const b = { ...line(o.thick ? 12 : 4), space: 6 };
  return lines.map(
    (l, i) =>
      new Paragraph({
        children: [
          run(l.bullet ? `• ${l.text}` : l.text, {
            bold: l.bold ?? false,
            size: l.size ?? SZ.small,
          }),
        ],
        border: { top: b, bottom: b, left: b, right: b },
        ...(o.center ? { alignment: AlignmentType.CENTER } : {}),
        keepLines: true,
        ...(i < lines.length - 1 ? { keepNext: true } : {}),
        spacing: { before: i === 0 ? 120 : 0, after: i === lines.length - 1 ? 200 : 20 },
      }),
  );
}

function cellParas(v: DocCell | string, o: RunOpts & { align?: "right" } = {}): Paragraph[] {
  const align = o.align === "right" ? { alignment: AlignmentType.RIGHT } : {};
  const size = o.size ?? SZ.table;
  const spacing = { after: 0, line: 252 };
  if (typeof v === "string") {
    return [para(v, { ...align, size, ...(o.bold ? { bold: true } : {}), spacing })];
  }
  return [
    para(v.strong, { ...align, size, bold: true, spacing }),
    para(v.detail, { ...align, size, spacing }),
  ];
}

interface Col {
  /** 본문 폭 대비 비율(합 1) */
  w: number;
  align?: "right";
}

/** 칸 하나 — 글자 또는 문단 묶음 */
type CellValue = DocCell | Paragraph[];

function cell(v: CellValue, width: number, o: RunOpts & { align?: "right" } = {}): TableCell {
  return new TableCell({
    children: Array.isArray(v) ? v : cellParas(v, o),
    width: { size: width, type: WidthType.DXA },
    borders: CELL_BORDERS,
    margins: { top: 40, bottom: 40, left: 100, right: 100 },
  });
}

/**
 * Word 표 — 머리 줄은 쪽마다 되풀이, 줄은 쪽에서 갈라지지 않게. 첫 열은 굵게(행 머리).
 * widths 의 합은 1(본문 폭 178mm 비율).
 */
function table(
  cols: Col[],
  head: string[] | null,
  rows: { cells: CellValue[]; bold?: boolean }[],
  o: { rowHeader?: boolean } = {},
): Table {
  const widths = cols.map((c) => Math.round(BODY * c.w));
  const rowHeader = o.rowHeader ?? true;
  const headRow = head
    ? [
        new TableRow({
          tableHeader: true,
          cantSplit: true,
          children: head.map((h, i) =>
            cell(h, widths[i] ?? 0, { bold: true, ...(cols[i]?.align ? { align: "right" } : {}) }),
          ),
        }),
      ]
    : [];
  const bodyRows = rows.map(
    (r) =>
      new TableRow({
        cantSplit: true,
        children: r.cells.map((v, i) =>
          cell(v, widths[i] ?? 0, {
            bold: Boolean(r.bold) || (rowHeader && i === 0),
            ...(cols[i]?.align ? { align: "right" } : {}),
          }),
        ),
      }),
  );
  return new Table({
    rows: [...headRow, ...bodyRows],
    width: { size: BODY, type: WidthType.DXA },
    columnWidths: widths,
    layout: TableLayoutType.FIXED,
  });
}

/** 항목 · 값 2열 표(인쇄본 KeyTable — 항목 열 40) */
function keyTable(rows: [string, DocCell][]): Table {
  return table(
    [{ w: 0.24 }, { w: 0.76 }],
    null,
    rows.map(([k, v]) => ({ cells: [k, v] })),
  );
}

const spacer = () => para("", { spacing: { after: 120 } });

/* ---------- 부록 표의 숫자(FinancialStatement 와 같은 표기) ---------- */

/** 쉼표 · 괄호 음수 · 값 없음 "—" · 원 단위는 divisor 로 줄여 반올림 */
export function amountText(raw: number | string | null | undefined, divisor: number): string {
  if (raw === null || raw === undefined || raw === "") return "—";
  if (typeof raw === "string") return raw;
  const value = divisor !== 1 && divisor > 0 ? raw / divisor : raw;
  const abs = Math.abs(value).toLocaleString("ko-KR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
  if (Number(abs.replace(/,/g, "")) === 0) return "0";
  return value >= 0 ? abs : `(${abs})`;
}

function annexBlocks(res: FilingResponse): (Paragraph | Table)[] {
  const a = res.filing.annex;
  if (!a) return [];
  const out: (Paragraph | Table)[] = [
    heading(annexHeading()),
    ...boxed([{ text: annexLead(res), bold: true }], { thick: true }),
  ];
  for (const t of a.tables) {
    const s = annexStatement(t);
    out.push(
      para(
        [
          run(s.title, { bold: true, size: SZ.h3 }),
          run("   [가상 발행인 · 가상 재무]", { size: SZ.tiny }),
        ],
        {
          keepNext: true,
          spacing: { before: 240, after: 60 },
        },
      ),
    );
    if (s.kind === "items") {
      out.push(keyTable(s.items.map((it) => [it.label, it.value])));
    } else {
      if (s.unit) {
        out.push(
          para(`(단위: ${s.unit})`, {
            size: SZ.tiny,
            keepNext: true,
            alignment: AlignmentType.RIGHT,
            spacing: { after: 40 },
          }),
        );
      }
      const n = s.columns.length;
      const first = n >= 6 ? 0.22 : n >= 4 ? 0.26 : 0.34;
      // 글자 열(용도 · 확인 · 통제)은 숫자 열보다 넓게(1.6 : 1)
      const weight = (c: { kind?: string }) => (c.kind === "text" ? 1.6 : 1);
      const total = s.columns.reduce((a, c) => a + weight(c), 0);
      const cols: Col[] = [
        { w: first },
        ...s.columns.map(
          (c): Col => ({
            w: ((1 - first) * weight(c)) / total,
            ...(c.kind === "text" ? {} : { align: "right" as const }),
          }),
        ),
      ];
      out.push(
        table(
          cols,
          [s.labelHeader, ...s.columns.map((c) => String(c.label))],
          s.rows.map((r) => ({
            cells: [String(r.label), ...(r.values ?? []).map((v) => amountText(v, s.divisor))],
            bold: r.kind === "total" || r.kind === "grand-total" || r.kind === "subtotal",
          })),
        ),
      );
    }
    for (const note of s.notes) out.push(para(note, { size: SZ.tiny, spacing: { after: 0 } }));
    out.push(para(FINANCIAL_VIRTUAL_TEXT, { size: SZ.tiny, spacing: { after: 120 } }));
  }
  return out;
}

/* ---------- 본문 ---------- */

/** 문단을 쓴 쪽(인쇄본 OriginTag 와 같은 뜻) */
export function originText(
  origin: string | undefined,
  kind: string | undefined,
  approved: boolean,
): string | null {
  if (origin === "none") return null;
  if (kind === "issuer_original" || origin === "issuer") return "발행인(SPC) 원안";
  if (origin === "llm") return approved ? "AI 작성" : "AI 초안";
  if (origin === "rules") return "규칙 문장";
  return null;
}

function sectionBlocks(
  section: FilingSection,
  res: FilingResponse,
  approved: boolean,
): Paragraph[] {
  const [first, ...rest] = section.paragraphs;
  const failing = res.filing.checks.filter((c) => !c.ok && c.section === section.key);
  const missing = section.status.code === "missing";
  const tags = [originText(section.origin, res.filing.kind, approved), section.status.label]
    .filter((x): x is string => Boolean(x))
    .join(" · ");
  const out: Paragraph[] = [
    para(`${section.no}. ${section.title}`, {
      bold: true,
      size: SZ.h1 - 4,
      keepNext: true,
      spacing: { before: 280, after: 40 },
      border: { bottom: { ...line(6), space: 2 } },
    }),
    para(`[${tags}]`, { size: SZ.tiny, keepNext: true, spacing: { after: 80 } }),
  ];
  if (first === undefined) {
    out.push(
      ...boxed(
        [
          {
            text: missing
              ? "누락 — 이 판에는 이 항목의 문단이 없습니다."
              : "이 항목의 문단이 아직 없습니다.",
            bold: true,
            size: SZ.body,
          },
        ],
        { thick: true },
      ),
    );
  } else {
    out.push(para(first, { spacing: { after: 100 } }));
  }
  for (const p of rest) out.push(para(p, { spacing: { after: 100 } }));
  if (failing.length > 0) {
    out.push(
      ...boxed([
        { text: `필수 기재 점검 실패: ${failing.map((c) => c.label).join(" · ")}`, bold: true },
      ]),
    );
  }
  if (section.sources.length > 0) {
    out.push(
      para(`근거 입력: ${section.sources.map((s) => s.label).join(" · ")}`, { size: SZ.tiny }),
    );
  }
  return out;
}

/* ---------- 문서 ---------- */

export function buildFilingDocument(input: FilingDocInput): Document {
  const { event, res, latest, diff, printedAt } = input;
  const f = res.filing;
  const approval = approvalOf(event, f.version, latest, input.approvalRecord ?? null);
  const metrics = approval.approved ? input.metrics : null;
  const sections = sortedSections(res);
  const kind = kindLabelOf(res);
  const keyRisk = keyRiskOf(res);
  const base = filingFileBase(event.code, f.version);
  const tab = [{ type: TabStopType.RIGHT, position: BODY }];

  /* 표지 */
  const cover: (Paragraph | Table)[] = [
    new Paragraph({
      tabStops: tab,
      spacing: { after: 40 },
      children: [
        ...(input.logo
          ? [
              new ImageRun({
                type: "png",
                data: input.logo,
                // 정식 로고 흰 종이판(1260 × 324) — 높이 약 10mm
                transformation: { width: 148, height: 38 },
                altText: { name: "BUSTAR", title: "BUSTAR", description: "BUSTAR 로고" },
              }),
              run("   "),
            ]
          : [run("BUSTAR   ", { bold: true })]),
        run("STAR Launch 발행 콘솔 출력본", { size: SZ.small }),
        tabbed(`${event.code} · v${f.version}`, SZ.small),
      ],
    }),
    ...boxed(
      [
        { text: VIRTUAL_MARK, bold: true, size: 28 },
        { text: PRINT_NOTICE, bold: true, size: SZ.body },
      ],
      { thick: true, center: true },
    ),
    para("증권신고서", {
      bold: true,
      size: SZ.title,
      alignment: AlignmentType.CENTER,
      spacing: { before: 80, after: 40 },
    }),
    para("(사업형 투자계약증권)", {
      bold: true,
      size: SZ.sub,
      alignment: AlignmentType.CENTER,
      spacing: { after: 120 },
    }),
    para(event.name, {
      bold: true,
      size: 32,
      alignment: AlignmentType.CENTER,
      spacing: { after: 40 },
    }),
    para(event.code, { size: SZ.h3, alignment: AlignmentType.CENTER, spacing: { after: 60 } }),
    para(`[v${f.version} · ${kind}]   가상 데이터 · 모의 연동`, {
      bold: true,
      size: SZ.small,
      alignment: AlignmentType.CENTER,
      spacing: { after: 120 },
    }),
    keyTable(coverRows(event, res, latest, approval, printedAt)),
    ...(keyRisk
      ? boxed(
          [
            { text: "핵심 투자위험   [요약정보 첫 문단 · 규칙 문장]", bold: true, size: SZ.body },
            { text: keyRisk, size: SZ.body },
          ],
          { thick: true },
        )
      : []),
    ...boxed([
      { text: "규제 표시", bold: true },
      ...regulatoryLines(res, approval).map((t) => ({ text: t, bullet: true })),
    ]),
  ];

  /* 목차 */
  const toc: (Paragraph | Table)[] = [
    new Paragraph({ pageBreakBefore: true, children: [] }),
    heading("목차"),
    table(
      [{ w: 0.1 }, { w: 0.7 }, { w: 0.2 }],
      null,
      [
        { cells: ["개요", overviewTitle(metrics), ""] },
        ...sections.map((s) => ({ cells: [`${s.no}.`, s.title, s.status.label] })),
        ...tocExtras(res, diff).map((x) => ({ cells: ["", x.label, ""] })),
      ],
      { rowHeader: false },
    ),
  ];

  /* 개요 */
  const overview: (Paragraph | Table)[] = [
    heading(`개요 — ${overviewTitle(metrics)}`),
    keyTable(overviewRows(event)),
  ];
  if (!metrics) {
    overview.push(para(OVERVIEW_NO_METRICS, { size: SZ.small, spacing: { before: 120 } }));
  } else {
    overview.push(
      subheading(METRICS_TITLE),
      para(metricsLead(metrics), { size: SZ.small, keepNext: true }),
      keyTable(metricsRows(event, metrics)),
    );
    if (metrics.sensitivity.length > 0) {
      overview.push(
        subheading("판매율 민감도"),
        table(
          [
            { w: 0.2 },
            { w: 0.18, align: "right" },
            { w: 0.18, align: "right" },
            { w: 0.18, align: "right" },
            { w: 0.26 },
          ],
          [...SENSITIVITY_HEAD],
          sensitivityRows(metrics).map((r) => ({ cells: [...r] })),
        ),
      );
    }
  }

  /* 본문 */
  const body: (Paragraph | Table)[] = [
    ...(f.kind !== "issuer_original" && !approval.approved ? boxed([{ text: AI_DRAFT_NOTE }]) : []),
    ...sections.flatMap((s) => sectionBlocks(s, res, approval.approved)),
  ];

  /* 첨부 1 · 2 */
  const noOf = new Map(f.sections.map((s) => [s.key, s.no]));
  const checks: (Paragraph | Table)[] = [
    heading("첨부 1. 필수 기재 점검 결과"),
    para(checksLead(res), { size: SZ.small, keepNext: true }),
    table(
      [{ w: 0.07, align: "right" }, { w: 0.25 }, { w: 0.09 }, { w: 0.47 }, { w: 0.12 }],
      ["번호", "점검 항목", "결과", "내용", "목차"],
      f.checks.map((c, i) => ({
        cells: [
          String(i + 1),
          c.label,
          c.ok ? "통과" : "실패",
          c.message,
          c.section && noOf.has(c.section) ? `항목 ${noOf.get(c.section)}` : "—",
        ],
      })),
      { rowHeader: false },
    ),
  ];
  const statements = f.statements ?? [];
  const statementBlocks: (Paragraph | Table)[] =
    statements.length > 0
      ? [
          heading("첨부 2. 기재 사항"),
          para(STATEMENTS_LEAD, { size: SZ.small, keepNext: true }),
          table(
            [{ w: 0.22 }, { w: 0.44 }, { w: 0.1, align: "right" }, { w: 0.24 }],
            ["항목", "기재 내용", "값", "근거"],
            statements.map((s) => ({
              cells: [
                [
                  para(s.label, { bold: true, size: SZ.table, spacing: { after: 0 } }),
                  ...(noOf.has(s.section)
                    ? [
                        para(`항목 ${noOf.get(s.section)}`, {
                          size: SZ.tiny,
                          spacing: { after: 0 },
                        }),
                      ]
                    : []),
                ],
                s.text,
                s.value ? formatPercent(s.value.pct) : "—",
                `${s.source.label} · ${sourceFrom[s.source.from] ?? s.source.from}`,
              ],
            })),
          ),
        ]
      : [];

  /* 정정 대비표 */
  const diffBlocks: (Paragraph | Table)[] = diff
    ? [
        heading(diffHeading(diff)),
        para(diffLead(diff), { size: SZ.small, keepNext: true }),
        ...(diff.changes.length > 0
          ? [
              table(
                [{ w: 0.2 }, { w: 0.08 }, { w: 0.36 }, { w: 0.36 }],
                ["항목", "구분", "정정 전", "정정 후"],
                diff.changes.map((c) => ({
                  cells: [
                    c.label,
                    diffOp[c.op] ?? c.op,
                    c.before ?? "(기재 없음)",
                    [
                      para(c.after ?? "(삭제)", { size: SZ.table, spacing: { after: 0 } }),
                      ...(c.source
                        ? [
                            para(
                              `근거: ${c.source.label} · ${sourceFrom[c.source.from] ?? c.source.from}`,
                              {
                                size: SZ.tiny,
                                spacing: { after: 0 },
                              },
                            ),
                          ]
                        : []),
                    ],
                  ],
                })),
              ),
              spacer(),
            ]
          : []),
        table(
          [{ w: 0.52 }, { w: 0.16 }, { w: 0.16 }, { w: 0.16 }],
          ["목차", "정정 전", "정정 후", "문단"],
          diff.sections.map((x) => ({
            cells: [
              `${x.no}. ${x.title}`,
              x.statusBefore?.label ?? "—",
              x.statusAfter?.label ?? "—",
              x.changed ? "바뀜" : "같음",
            ],
          })),
        ),
      ]
    : [];

  const small = { size: SZ.tiny };
  return new Document({
    title: base,
    subject: "증권신고서(사업형 투자계약증권) — 가상 · 해커톤 시연용",
    creator: "BUSTAR STAR Launch(가상)",
    lastModifiedBy: "BUSTAR STAR Launch(가상)",
    description: PRINT_NOTICE,
    keywords: "가상 데이터, 모의 연동, 원금 비보장, 해커톤 시연용",
    styles: {
      default: {
        document: {
          run: {
            font: { ascii: FONT, eastAsia: FONT, hAnsi: FONT, cs: FONT },
            size: SZ.body,
            language: { value: "ko-KR", eastAsia: "ko-KR" },
          },
          paragraph: { spacing: { after: 80, line: 276 } },
        },
      },
    },
    sections: [
      {
        properties: {
          page: {
            size: PAGE,
            margin: { ...MARGIN, header: mm(8), footer: mm(9) },
          },
        },
        headers: {
          default: new Header({
            children: [
              new Paragraph({
                tabStops: tab,
                children: [
                  run(`${event.code} · 증권신고서 v${f.version} · ${kind}`, small),
                  tabbed(`BUSTAR · ${VIRTUAL_MARK}`, small.size),
                ],
              }),
            ],
          }),
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                tabStops: tab,
                children: [
                  run(PRINT_NOTICE, small),
                  new TextRun({
                    ...small,
                    children: [new Tab(), PageNumber.CURRENT, " / ", PageNumber.TOTAL_PAGES],
                  }),
                ],
              }),
            ],
          }),
        },
        children: [
          ...cover,
          ...toc,
          ...overview,
          ...body,
          ...annexBlocks(res),
          ...checks,
          ...statementBlocks,
          ...diffBlocks,
        ],
      },
    ],
  });
}

export const DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

/** .docx 파일(Blob) — 이름은 filingFileBase(…).docx */
export async function filingDocxBlob(input: FilingDocInput): Promise<Blob> {
  const blob = await Packer.toBlob(buildFilingDocument(input));
  return blob.type === DOCX_MIME ? blob : new Blob([blob], { type: DOCX_MIME });
}

/** 시험용 — zip 바이트 */
export function filingDocxBytes(input: FilingDocInput): Promise<Uint8Array> {
  return Packer.pack(buildFilingDocument(input), "uint8array");
}
