import {
  BottomSheet,
  Button,
  ButtonLink,
  FlagBadge,
  IconButton,
  KycBadge,
  toKycStatus,
} from "@bustar/ui";
import { LogIn, LogOut, UserRound } from "lucide-react";
import { useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { useLogout } from "../../api/queries/auth";
import { hasLiveSession, loginHref, useSession } from "../../stores/session";

/**
 * 머리말 오른쪽 계정 자리(design.md 12.1). 로그인 뒤: 사람 아이콘 → 시트(이메일 · 데모 표시 · 로그아웃).
 * 로그인 전: 작은 "로그인"(보던 곳으로 돌아온다).
 */
export function AccountButton() {
  const live = useSession(hasLiveSession);
  const user = useSession((s) => s.user);
  const [open, setOpen] = useState(false);
  const logout = useLogout();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();

  if (!live || !user) {
    return (
      <ButtonLink
        href={loginHref(pathname + search)}
        variant="ghost"
        size="sm"
        iconStart={<LogIn />}
      >
        로그인
      </ButtonLink>
    );
  }
  const google = user.authProvider === "google";
  return (
    <>
      <IconButton label="계정" icon={<UserRound />} onClick={() => setOpen(true)} />
      <BottomSheet
        open={open}
        onClose={() => setOpen(false)}
        title="계정"
        footer={
          <Button
            block
            size="lg"
            variant="secondary"
            iconStart={<LogOut />}
            loading={logout.isPending}
            onClick={() =>
              logout.mutate(undefined, {
                onSettled: () => {
                  setOpen(false);
                  // 로그아웃하면 앱의 처음(로그인)으로 — 보던 곳으로 돌아오지 않는다
                  navigate("/login", { replace: true });
                },
              })
            }
          >
            로그아웃
          </Button>
        }
      >
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <p className="m-0 text-md font-bold text-fg">{user.displayName}</p>
            <p className="m-0 text-sm text-fg-body">
              {google && user.email ? user.email : `공개 데모 계정 · ${user.username}`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {google ? (
              <FlagBadge kind="virtual" label="Google 로그인 · 데모 투자자" />
            ) : (
              <FlagBadge kind="virtual" label="데모 투자자(공개 계정)" />
            )}
            {user.kycStatus !== "n/a" && <KycBadge status={toKycStatus(user.kycStatus)} />}
          </div>
          <p className="m-0 text-xs text-fg-body">
            KYC · 지갑 상태는 내 지갑에서 최신 값으로 볼 수 있습니다.
          </p>
          <ButtonLink href="/wallet" variant="secondary" block onClick={() => setOpen(false)}>
            내 지갑 보기
          </ButtonLink>
        </div>
      </BottomSheet>
    </>
  );
}
