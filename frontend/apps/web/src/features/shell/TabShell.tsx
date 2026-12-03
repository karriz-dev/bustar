import { BottomNav, type BottomNavItem } from "@bustar/ui";
import { Home, PieChart, Ticket, Wallet } from "lucide-react";
import { Outlet, useLocation } from "react-router";
import { NoticeFooter } from "./NoticeFooter";

/** 하단 탭(사용자 확정): 홈 · 내 투자 · 예매 · 내 지갑 */
const tabs: (BottomNavItem & { href: string })[] = [
  { id: "home", label: "홈", icon: <Home />, href: "/" },
  { id: "portfolio", label: "내 투자", icon: <PieChart />, href: "/portfolio" },
  { id: "booking", label: "예매", icon: <Ticket />, href: "/booking" },
  { id: "wallet", label: "내 지갑", icon: <Wallet />, href: "/wallet" },
];

function currentTab(pathname: string): string {
  const hit = tabs.find((t) => t.href !== "/" && pathname.startsWith(t.href));
  return hit?.id ?? (pathname === "/" ? "home" : "");
}

/** 하단 탭이 있는 화면의 틀. 종목 페이지처럼 하단 고정 행동이 있는 화면은 이 틀 밖에 둔다 */
export function TabShell() {
  const { pathname } = useLocation();
  return (
    <div className="mx-auto flex min-h-dvh max-w-app flex-col bg-bg">
      <div className="flex flex-1 flex-col">
        <Outlet />
      </div>
      <NoticeFooter />
      {/* 하단 탭 높이 + 아래 안전 영역만큼 비운다 */}
      <div aria-hidden className="box-content h-(--bx-bottomnav-h) pb-safe" />
      <BottomNav items={tabs} value={currentTab(pathname)} />
    </div>
  );
}
