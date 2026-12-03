import { useEffect } from "react";
import { useNavigate } from "react-router";

/**
 * @bustar/ui 의 링크(BottomNav · EventCard · ButtonLink · Sidebar)는 평범한 <a href> 다.
 * 그대로 두면 누를 때마다 문서를 새로 받는다 — 같은 출처 안쪽 링크는 가로채 라우터로 옮긴다.
 * (라이브러리가 링크 컴포넌트를 주입받게 되면 이 훅을 지운다 — [bustar-designer] 요청)
 */
export function useSpaLinks(): void {
  const navigate = useNavigate();
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const target = e.target;
      if (!(target instanceof Element)) return;
      const a = target.closest("a");
      if (!a?.hasAttribute("href") || a.hasAttribute("download")) return;
      if (a.target && a.target !== "_self") return;
      const url = new URL(a.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (url.pathname.startsWith("/api/")) return;
      // 같은 쪽 안의 #앵커는 브라우저에 맡긴다
      if (
        url.pathname === window.location.pathname &&
        url.search === window.location.search &&
        url.hash
      ) {
        return;
      }
      e.preventDefault();
      navigate(`${url.pathname}${url.search}${url.hash}`);
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [navigate]);
}
