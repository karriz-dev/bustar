import { Button } from "@bustar/ui";
import { UserRoundCog } from "lucide-react";
import { useLocation, useNavigate } from "react-router";
import { useLogout } from "../../api/queries/auth";

/**
 * 계정 바꾸기 — Maker/Checker 흐름에서 다른 역할로 이어 하려고. 서버 세션을 끊고 로그인으로 가서
 * 그 계정을 미리 고르고(?as=), 로그인하면 지금 화면으로 돌아온다. 권한은 서버가 확인한다.
 */
export function SwitchAccountButton({ username, label }: { username: string; label: string }) {
  const logout = useLogout();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  return (
    <Button
      variant="secondary"
      size="sm"
      iconStart={<UserRoundCog />}
      loading={logout.isPending}
      onClick={() => {
        const target = `/login?next=${encodeURIComponent(pathname + search)}&as=${encodeURIComponent(username)}`;
        // 세션이 지워지면 이 단추는 사라진다(로그인으로 보내짐) — mutate 콜백 대신 약속을 기다려 이동한다
        void logout
          .mutateAsync()
          .catch(() => undefined)
          .finally(() => navigate(target, { replace: true }));
      }}
    >
      {label}
    </Button>
  );
}
