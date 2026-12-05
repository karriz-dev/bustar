import { AppHeader, ButtonLink, EmptyState } from "@bustar/ui";
import { MapPinOff } from "lucide-react";

/* 없는 주소(design.md 8.4 빈 상태) */

export function NotFoundPage() {
  return (
    <>
      <AppHeader title="찾을 수 없음" />
      <main className="flex flex-1 flex-col justify-center">
        <EmptyState
          icon={<MapPinOff />}
          title="없는 화면입니다"
          description="주소를 확인하거나 홈에서 다시 찾아 주세요."
          action={<ButtonLink href="/">홈으로</ButtonLink>}
        />
      </main>
    </>
  );
}
