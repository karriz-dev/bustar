/*
 * 증권신고서 인쇄본(A4 세로)의 쪽 규칙 — 인쇄 라우트가 떠 있는 동안만 <style> 로 넣는다(라우트를 벗어나면 빠진다).
 * - 쪽 머리(종목 코드 · 판)와 꼬리(가상 고지 · 쪽 번호 n / N)는 @page 여백 상자(Chrome 131+)로 매 쪽에 찍는다.
 * - 색 · 글꼴 · 글자 크기는 토큰(var(--bx-*))만. 인쇄본은 라이트 토큰(<html data-theme="light">)으로 그린다.
 * - mm 는 종이 · 여백의 크기(A4 = 210 × 297mm)라 토큰이 아니다.
 */

/** 매 쪽 꼬리 — 지우지 않는다 */
export const PRINT_NOTICE = "가상 데이터 · 모의 연동 · 원금 비보장 — 실제 증권신고서가 아닙니다";
/** 표지 · 쪽 머리의 가상 표시 */
export const VIRTUAL_MARK = "가상 · 해커톤 시연용";

/** CSS 문자열 값으로 — 따옴표 · 역슬래시를 막고 줄바꿈 · 꺾쇠를 뺀다 */
export function cssString(text: string): string {
  return `"${text.replace(/[\\"]/g, "\\$&").replace(/[\r\n<>]/g, " ")}"`;
}

const marginBox = `
    font-family: var(--bx-font-sans);
    font-size: var(--bx-fs-2xs);
    color: var(--bx-fg-muted);`;

/** 쪽 머리 글(예: "WAVE-27 · 증권신고서 v3 · STAR Agent 초안")을 받아 인쇄 규칙 전체를 만든다 */
export function printCss(header: string): string {
  return `
@page {
  size: A4 portrait;
  margin: 18mm 16mm 20mm;
  @top-left { content: ${cssString(header)};${marginBox} }
  @top-right { content: ${cssString(`BUSTAR · ${VIRTUAL_MARK}`)};${marginBox} }
  @bottom-left { content: ${cssString(PRINT_NOTICE)};${marginBox} }
  @bottom-right { content: counter(page) " / " counter(pages);${marginBox} }
}
.fp-doc { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.fp-doc thead { display: table-header-group; }
.fp-doc tr, .fp-doc p, .fp-doc li, .fp-keep { break-inside: avoid; }
.fp-doc h1, .fp-doc h2, .fp-doc h3 { break-after: avoid; }
.fp-doc a { color: inherit; text-decoration: none; }
.fp-cover { break-after: page; }
@media screen {
  .fp-sheet {
    width: 210mm;
    min-height: 297mm;
    padding: 18mm 16mm 20mm;
    margin: calc(var(--bx-space-unit) * 6) auto;
    box-sizing: border-box;
  }
}
@media print {
  html, body { background: var(--bx-surface); }
  .fp-sheet { width: auto; min-height: 0; padding: 0; margin: 0; border: 0; }
}
`;
}
