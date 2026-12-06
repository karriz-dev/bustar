import { NotificationBell } from "@bustar/ui";
import { useUnreadCount } from "../../api/queries/notifications";
import { hasLiveSession, useSession } from "../../stores/session";

/**
 * 머리말 알림 종(design.md 12.1 · 12.16) — 하단 탭이 있는 화면의 머리말 오른쪽, "계정" 왼쪽. 로그인 뒤에만.
 * 안 읽은 수는 서버 값(GET /me/notifications · 스트림 ready). 못 받았으면 배지 없이(마지막 값이 있으면 그것).
 */
export function HeaderBell() {
  const live = useSession(hasLiveSession);
  const unread = useUnreadCount();
  if (!live) return null;
  return <NotificationBell unread={unread.data ?? 0} href="/notifications" />;
}
