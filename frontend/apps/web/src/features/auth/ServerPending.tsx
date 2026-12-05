import { EmptyState } from "@bustar/ui";
import { ServerCog } from "lucide-react";

/**
 * 계약(docs/api.md §5.3)에는 있지만 백엔드에 아직 주소가 없을 때(404 NOT_FOUND). 값을 지어내지 않고 그대로 알린다.
 * 백엔드가 올리면 같은 화면이 그대로 붙는다.
 */
export function ServerPending({ what }: { what: string }) {
  return (
    <EmptyState
      icon={<ServerCog />}
      title={`서버 준비 중 — ${what}`}
      description="이 기능의 서버 주소가 아직 열리지 않았습니다. 잠시 뒤 다시 열어 주세요."
    />
  );
}
