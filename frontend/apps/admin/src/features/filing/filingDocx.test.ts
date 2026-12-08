import { FINANCIAL_VIRTUAL_TEXT } from "@bustar/ui";
// docx 가 쓰는 zip 라이브러리(docx 의 의존성) — 만든 .docx 를 풀어 XML 을 읽는다
import { strFromU8, unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import type {
  ApprovalRecordResponse,
  Event,
  FilingDiffResponse,
  FilingResponse,
  PublicEvent,
} from "../../api/types";
import approvalFixture from "../../test/fixtures/brf27-approval.json";
import eventFixture from "../../test/fixtures/brf27-event-approved.json";
import diffFixture from "../../test/fixtures/brf27-filing-diff-2-3.json";
import v3Fixture from "../../test/fixtures/brf27-filing-v3.json";
import publicFixture from "../../test/fixtures/brf27-public-approved.json";
import { amountText, type FilingDocInput, filingDocxBytes, originText } from "./filingDocx";
import { PRINT_NOTICE, VIRTUAL_MARK } from "./printStyles";

/*
 * 승인본 Word(.docx) — 시험 스택(12-08, BRF-27 승인 · v3)의 실제 응답으로 만들고, zip 을 풀어 XML 을 본다.
 */
const event = eventFixture as unknown as Event;
const v3 = v3Fixture as unknown as FilingResponse;
const diff = diffFixture as unknown as FilingDiffResponse;
const pub = publicFixture as unknown as PublicEvent;
const record = (approvalFixture as unknown as ApprovalRecordResponse).approval;

const input: FilingDocInput = {
  event,
  res: v3,
  latest: 3,
  diff,
  metrics: pub.metrics.disclosed ? pub.metrics : null,
  printedAt: "2026.12.08 11:00",
  approvalRecord: record,
};

/** 1×1 PNG — 표지 로고 자리 */
const PNG_1PX = Uint8Array.from(
  atob(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  ),
  (c) => c.charCodeAt(0),
);

async function unpack(i: FilingDocInput) {
  const files = unzipSync(await filingDocxBytes(i));
  const read = (name: string) => {
    const f = files[name];
    if (!f) throw new Error(`${name} 없음`);
    return strFromU8(f);
  };
  return { files, read };
}

/** <w:t> 글만 이어 붙인다(굵기 · 크기로 갈라진 글을 한 줄로) */
function textOf(xml: string): string {
  return [...xml.matchAll(/<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>/g)]
    .map((m) => m[1] ?? "")
    .join("")
    .replaceAll("&amp;", "&")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&apos;", "'");
}

const count = (s: string, re: RegExp) => [...s.matchAll(re)].length;

describe("승인본 Word(.docx)", () => {
  it("표지 · 결재 · 규제 표시를 서버 값으로 적고, 계정 id 는 싣지 않는다", async () => {
    const { read } = await unpack(input);
    const text = textOf(read("word/document.xml"));
    expect(text).toContain("증권신고서(사업형 투자계약증권)");
    expect(text).toContain(VIRTUAL_MARK);
    expect(text).toContain(PRINT_NOTICE);
    expect(text).toContain(event.name);
    expect(text).toContain("v3 · STAR Agent 초안");
    // 발행인 = 부록 1 상호(서버 값)
    const issuer = v3.filing.annex?.tables.find((t) => t.key === "issuerOverview");
    const name = issuer?.kind === "keyValue" ? issuer.items.find((i) => i.label === "상호") : null;
    expect(name?.value).toBeTruthy();
    expect(text).toContain(`발행인${name?.value}`);
    expect(text).toContain("모집 총액");
    // 결재 — 승인 기록의 역할(서버 글) · 시각
    expect(text).toContain("승인 완료");
    expect(text).toContain(
      `Maker ${record?.maker?.roleLabel} → Checker ${record?.checker?.roleLabel} · 승인`,
    );
    expect(text).toContain("핵심 투자위험");
    for (const l of v3.disclosure.lines) expect(text).toContain(l);
    expect(text).toContain("투자자 혜택은 증권과 별도입니다.");
    expect(text.includes(v3.filing.createdBy)).toBe(false);
  });

  it("순서: 표지 → 목차 → 개요(민감도) → 본문 8항목 → 부록 → 첨부 1 · 2 → 정정 대비표", async () => {
    const { read } = await unpack(input);
    const text = textOf(read("word/document.xml"));
    const sections = [...v3.filing.sections].sort((a, b) => a.no - b.no);
    expect(sections.length).toBe(8);
    const marks = [
      "핵심 투자위험",
      "규제 표시",
      "목차",
      "개요 — 모집 개요 · 투자 정보",
      "판매율 민감도",
      ...sections.map((s) => `${s.no}. ${s.title}[`),
      "제2부 발행인에 관한 사항",
      "첨부 1. 필수 기재 점검 결과",
      "첨부 2. 기재 사항",
      "부록. 정정 대비표 — v2",
    ];
    let at = -1;
    for (const m of marks) {
      const i = text.indexOf(m, at + 1);
      expect(i, m).toBeGreaterThan(at);
      at = i;
    }
  });

  it("표는 모두 Word 표 — 부록 11개 · 점검 · 기재 사항 · 민감도 · 정정 대비", async () => {
    const { read } = await unpack(input);
    const xml = read("word/document.xml");
    const annex = v3.filing.annex?.tables ?? [];
    expect(annex.length).toBe(11);
    // 표지 · 목차 · 모집 개요 · 투자 정보 · 민감도 + 부록 + 점검 · 기재 사항 + 정정(기재 사항 · 목차)
    const expected =
      5 + annex.length + 2 + (diff.changes.length > 0 ? 1 : 0) + (diff.sections.length > 0 ? 1 : 0);
    expect(count(xml, /<w:tbl>/g)).toBe(expected);
    const text = textOf(xml);
    for (const t of annex) expect(text).toContain(`${t.no} ${t.title}`);
    // 부록 표마다 가상 재무 고지
    expect(
      count(text, new RegExp(FINANCIAL_VIRTUAL_TEXT.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "g")),
    ).toBe(annex.length);
    // 머리 줄은 쪽마다 되풀이, 줄은 쪽에서 갈라지지 않게
    expect(xml).toContain("<w:tblHeader/>");
    expect(xml).toContain("<w:cantSplit/>");
    // 민감도 10행 · 점검 8건 통과
    expect(count(text, /이익 분배 구간|후순위 흡수 구간|원금 손실 구간/g)).toBeGreaterThanOrEqual(
      pub.metrics.disclosed ? pub.metrics.sensitivity.length : 0,
    );
    expect(count(text, /통과/g)).toBeGreaterThanOrEqual(v3.filing.checks.length);
  });

  it("매 쪽 머리 · 꼬리에 가상 표시 · 고지 · 쪽 번호, 글꼴 맑은 고딕 · A4, 문서 제목 = 파일 이름", async () => {
    const { read, files } = await unpack({ ...input, logo: PNG_1PX.buffer });
    const header = Object.keys(files).find((n) => /^word\/header\d*\.xml$/.test(n));
    const footer = Object.keys(files).find((n) => /^word\/footer\d*\.xml$/.test(n));
    expect(header && textOf(read(header))).toBe(
      `BRF-27 · 증권신고서 v3 · STAR Agent 초안BUSTAR · ${VIRTUAL_MARK}`,
    );
    const footerXml = footer ? read(footer) : "";
    expect(textOf(footerXml)).toContain(PRINT_NOTICE);
    expect(footerXml).toContain("PAGE");
    expect(footerXml).toContain("NUMPAGES");
    const doc = read("word/document.xml");
    expect(doc).toContain('w:w="11906"');
    expect(doc).toContain('w:h="16838"');
    expect(read("word/styles.xml")).toContain('w:eastAsia="맑은 고딕"');
    expect(read("docProps/core.xml")).toContain("증권신고서_BRF-27_v3");
    // 표지 로고
    expect(Object.keys(files).some((n) => n.startsWith("word/media/"))).toBe(true);
  });

  it("승인 전(결재 중) 판이면 결재 칸은 '결재 중', AI 초안 고지를 싣는다", async () => {
    const reviewing: Event = {
      ...event,
      status: { code: "ad_review", label: "광고 심사" },
      allowedActions: [],
    };
    const { read } = await unpack({
      ...input,
      event: reviewing,
      metrics: null,
      approvalRecord: null,
    });
    const text = textOf(read("word/document.xml"));
    expect(text).toContain("결재 중 — 광고 심사 단계(승인 전)");
    expect(text).toContain("STAR Agent(AI)가 쓴 문단은 사람이 승인하기 전까지 초안입니다.");
    expect(text).not.toContain("판매율 민감도");
  });

  it("부록 숫자는 인쇄본(FinancialStatement)과 같은 표기 — 백만 원 · 괄호 음수 · 값 없음 —", () => {
    expect(amountText(1_234_500_000, 1_000_000)).toBe("1,235");
    expect(amountText(-120_000_000, 1_000_000)).toBe("(120)");
    expect(amountText(0, 1_000_000)).toBe("0");
    expect(amountText(null, 1)).toBe("—");
    expect(amountText("85%", 1)).toBe("85%");
    expect(originText("llm", "draft", true)).toBe("AI 작성");
    expect(originText("llm", "draft", false)).toBe("AI 초안");
    expect(originText("none", "draft", true)).toBeNull();
  });
});
