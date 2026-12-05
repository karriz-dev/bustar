import { ButtonLink, EmptyState } from "@bustar/ui";
import { LogIn } from "lucide-react";
import type { ReactNode } from "react";
import { useLocation } from "react-router";
import { loginHref } from "../../stores/session";

/** 로그인이 필요한 탭 화면의 빈 상태(design.md 12.1) — 로그인 뒤 지금 화면으로 돌아온다 */
export function LoginRequired({ icon, title }: { icon: ReactNode; title: string }) {
  const { pathname, search } = useLocation();
  return (
    <EmptyState
      icon={icon}
      title={title}
      description="데모 투자자로 바로 들어가거나 Google 계정으로 로그인할 수 있습니다."
      action={
        <ButtonLink href={loginHref(pathname + search)} iconStart={<LogIn />}>
          로그인
        </ButtonLink>
      }
    />
  );
}
