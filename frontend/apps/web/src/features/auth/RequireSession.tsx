import { Navigate, Outlet, useLocation } from "react-router";
import { isPublicPath } from "../../lib/next";
import { hasLiveSession, loginHref, useSession } from "../../stores/session";

/**
 * 로그인 관문(레이아웃 라우트) — 로그인 안 된 채 앱 화면에 오면 /login?next=<원래 주소> 로 바꿔 보낸다(replace — 뒤로 가기에 남지 않음).
 * 공유 유입 주소(isPublicPath)는 그대로 연다. 부팅(스플래시)이 세션을 확인한 뒤에만 그려진다(RootLayout).
 * 막는 것은 서버다(401) — 이것은 화면 흐름일 뿐이다.
 */
export function RequireSession() {
  const live = useSession(hasLiveSession);
  const loggedOut = useSession((s) => s.loggedOut);
  const { pathname, search, hash } = useLocation();
  if (!live && !isPublicPath(pathname, search)) {
    // 사람이 로그아웃했으면 보던 곳으로 되돌아오지 않게 그냥 /login
    return <Navigate to={loggedOut ? "/login" : loginHref(pathname + search + hash)} replace />;
  }
  return <Outlet />;
}
