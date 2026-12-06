import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { LiveStream } from "../../api/stream";
import { useSession } from "../../stores/session";
import { useToasts } from "../../stores/toast";
import { createOpsRealtime } from "./ops";

/**
 * 콘솔이 로그인돼 있는 동안 실시간 신호(GET /admin/stream) 하나를 잇는다 — 탭마다 하나. ConsoleShell(로그인 관문 안)에 둔다.
 * 끊김은 조용히(design.md 12.16 — 연결 표시 없음). 화면은 조회만으로도 맞고, 신호는 다시 읽기를 앞당길 뿐이다.
 * 로그아웃 · 401 이면 토큰이 바뀌어 끊는다(401 의 세션 처리는 api/client.ts).
 */
export function OpsStream() {
  const token = useSession((s) => s.token);
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!token) return;
    const rt = createOpsRealtime({
      queryClient,
      toast: useToasts.getState().signal,
      role: () => useSession.getState().user?.role,
    });
    const stream = new LiveStream({
      path: "/admin/stream",
      onMessage: rt.handle,
      onStatus: (s) => {
        if (s === "connecting") rt.connecting();
      },
    });
    stream.start();
    return () => {
      stream.stop();
      rt.dispose();
    };
  }, [token, queryClient]);

  return null;
}
