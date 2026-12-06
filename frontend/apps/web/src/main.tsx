import { QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "react-router/dom";
import { configureApi } from "./api/client";
import { createQueryClient } from "./api/queryClient";
import { BootSplash } from "./features/boot/BootSplash";
import { isBooted, startBoot, useBoot } from "./features/boot/boot";
import { isPublicPath } from "./lib/next";
import { createRouter } from "./routes";
import { hasLiveSession, loginHref, useSession } from "./stores/session";
import "./styles.css";

const startedAt = performance.now();
const queryClient = createQueryClient();
const router = createRouter();

configureApi({
  getToken: () => useSession.getState().token,
  // 401(세션 끝남): 세션을 지우고 로그인으로 — 로그인 뒤 보던 화면으로 돌아온다.
  // 부팅 중(스플래시)에는 지우기만 한다 — 갈 곳은 부팅이 끝난 뒤 관문(RequireSession)이 정한다(공유 링크는 그대로 연다).
  onUnauthorized: () => {
    useSession.getState().signOut();
    queryClient.removeQueries({ queryKey: ["me"] });
    if (!isBooted(useBoot.getState())) return;
    const { pathname, search } = router.state.location;
    if (pathname !== "/login") router.navigate(loginHref(pathname + search), { replace: true });
  },
});

/** 첫 화면의 코드 조각까지 받은 뒤에 스플래시를 걷는다(빈 화면이 끼지 않게) */
function routerReady(): Promise<void> {
  if (router.state.initialized) return Promise.resolve();
  return new Promise((resolve) => {
    const stop = router.subscribe((state) => {
      if (state.initialized) {
        stop();
        resolve();
      }
    });
  });
}

/** 로그인 안 된 채 앱 화면을 열면 곧 로그인 화면이다 — 그 코드 조각도 스플래시 동안 받아 둔다(실패해도 부팅은 막지 않음) */
function preloadLogin(): Promise<unknown> | undefined {
  const { pathname, search } = window.location;
  if (hasLiveSession(useSession.getState()) || isPublicPath(pathname, search)) return undefined;
  return import("./features/auth/LoginPage").catch(() => undefined);
}

// 앱 실행(새 탭 · 새로고침)마다 한 번 — 화면 이동에는 다시 돌지 않는다
startBoot(queryClient, { waitFor: Promise.all([routerReady(), preloadLogin()]), startedAt });

const root = document.getElementById("root");
if (root) {
  createRoot(root).render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
        <BootSplash />
      </QueryClientProvider>
    </StrictMode>,
  );
}
