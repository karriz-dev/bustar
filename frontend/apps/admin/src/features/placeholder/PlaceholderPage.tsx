import { AppHeader, ButtonLink, EmptyState, FlagBadge } from "@bustar/ui";
import { Construction, MapPinOff } from "lucide-react";
import { useLocation } from "react-router";
import { ConsolePage } from "../shell/ConsoleShell";
import { menuItemFor } from "../shell/menu";

/** 아직 만들지 않은 메뉴 — 무엇이 · 언제 생기는지(design.md 8.4 빈 상태) */
export function PlaceholderPage() {
  const { pathname } = useLocation();
  const item = menuItemFor(pathname);
  if (!item) {
    return (
      <ConsolePage header={<AppHeader variant="console" title="찾을 수 없음" />}>
        <EmptyState
          icon={<MapPinOff />}
          title="없는 화면입니다"
          description="왼쪽 메뉴에서 화면을 골라 주세요."
          action={<ButtonLink href="/issue/score">① STAR Score 로</ButtonLink>}
        />
      </ConsolePage>
    );
  }
  return (
    <ConsolePage
      header={
        <AppHeader
          variant="console"
          title={item.title ?? item.label}
          subtitle="WAVE-27 · 광안리 썸머 웨이브 페스티벌 2027"
          actions={<FlagBadge kind="virtual" />}
        />
      }
    >
      <EmptyState
        icon={<Construction />}
        title="아직 만들지 않은 화면입니다"
        description={item.plan}
      />
    </ConsolePage>
  );
}
