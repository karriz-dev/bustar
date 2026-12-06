import { ButtonLink } from "@bustar/ui";
import { Printer } from "lucide-react";

/** 인쇄 라우트 주소 — routes.tsx 의 issue/filing/print */
export function filingPrintHref(eventId: string, version: number): string {
  return `/issue/filing/print?event=${encodeURIComponent(eventId)}&version=${version}`;
}

/**
 * ③ 증권신고서의 "PDF로 저장" — 보고 있는 판을 새 탭의 A4 인쇄본으로 연다.
 * rel="opener": 새 탭이 이 탭의 sessionStorage(콘솔 세션)를 이어받아 다시 로그인하지 않게(noopener 면 이어받지 않는다).
 * 같은 출처 · 같은 앱의 탭이라 opener 를 열어 둬도 바깥에 노출되는 것이 없다.
 */
export function FilingPrintButton({ eventId, version }: { eventId: string; version: number }) {
  return (
    <ButtonLink
      href={filingPrintHref(eventId, version)}
      target="_blank"
      rel="opener"
      size="sm"
      variant="secondary"
      iconStart={<Printer />}
    >
      PDF로 저장 · v{version}
      <span className="sr-only">(새 탭)</span>
    </ButtonLink>
  );
}
