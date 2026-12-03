import { DataNotice } from "@bustar/ui";

/** 모든 화면의 공통 고지 바닥글. 지우거나 흐리게 하지 않는다(design.md §9) */
export const NOTICE_ITEMS = ["가상 데이터", "모의 연동", "원금 비보장"];

export function NoticeFooter({ className }: { className?: string }) {
  return (
    <footer className={className}>
      <DataNotice items={NOTICE_ITEMS} />
    </footer>
  );
}
