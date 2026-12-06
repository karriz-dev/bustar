import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { verifySession } from "../../api/queries/auth";
import { LiveStream } from "../../api/stream";
import { useArrivals } from "../../stores/arrivals";
import { hasLiveSession, useSession } from "../../stores/session";
import { browserCanToast, createInvestorRealtime } from "./realtime";

/**
 * 로그인돼 있는 동안 투자자 실시간 스트림(GET /me/stream) 하나를 잇는다 — 탭마다 하나(계정당 5개 한도 안).
 * 부팅(스플래시)이 끝난 뒤에만 그린다(RootLayout). 로그아웃 · 401 이면 토큰이 바뀌어 끊고, 세션 처리는 api/client.ts 규칙대로.
 * 끊김은 조용히(design.md 12.16 — 연결 표시 없음). 화면 값은 조회만으로도 맞고, 스트림은 "빨리 알게" 할 뿐이다.
 */
export function RealtimeBridge() {
  const token = useSession((s) => s.token);
  const live = useSession(hasLiveSession);
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!live || !token) return;
    const rt = createInvestorRealtime({
      queryClient,
      arrive: useArrivals.getState().push,
      refreshUser: verifySession,
      canToast: browserCanToast,
    });
    const stream = new LiveStream({
      path: "/me/stream",
      onMessage: rt.handle,
      onStatus: (s) => {
        if (s === "connecting") rt.connecting();
      },
    });
    stream.start();
    return () => {
      stream.stop();
      rt.dispose();
      useArrivals.getState().clear();
    };
  }, [live, token, queryClient]);

  return null;
}
