import { QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "react-router/dom";
import { configureApi } from "./api/client";
import { createQueryClient } from "./api/queryClient";
import { createRouter } from "./routes";
import { loginHref, useSession } from "./stores/session";
import "./styles.css";

const queryClient = createQueryClient();
const router = createRouter();

configureApi({
  getToken: () => useSession.getState().token,
  // 401(세션 끝남): 세션을 지우고 로그인으로 — 로그인 뒤 보던 화면으로 돌아온다
  onUnauthorized: () => {
    useSession.getState().signOut();
    queryClient.removeQueries({ queryKey: ["me"] });
    const { pathname, search } = router.state.location;
    if (pathname !== "/login") router.navigate(loginHref(pathname + search), { replace: true });
  },
});

const root = document.getElementById("root");
if (root) {
  createRoot(root).render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </StrictMode>,
  );
}
