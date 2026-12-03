import { AppHeader, ButtonLink, EmptyState } from "@bustar/ui";
import { MapPinOff, PieChart, Ticket, Wallet } from "lucide-react";
import { useSearchParams } from "react-router";

/*
 * 아직 만들지 않은 탭 화면. 무엇이 · 언제 생기는지를 적어 둔다(design.md 8.4 빈 상태).
 * 범위 · 일정은 pmo/plan.md(T14 · T15 · T21).
 */

export function PortfolioPage() {
  return (
    <>
      <AppHeader title="내 투자" />
      <main className="flex flex-1 flex-col justify-center">
        <EmptyState
          icon={<PieChart />}
          title="아직 보유한 종목이 없습니다"
          description="청약 · 배정이 끝나면 보유 수량과 공시 · 정산 내역이 여기에 모입니다."
          action={<ButtonLink href="/">종목 보러 가기</ButtonLink>}
        />
      </main>
    </>
  );
}

export function BookingPage() {
  const [params] = useSearchParams();
  const event = params.get("event");
  return (
    <>
      <AppHeader title="예매" />
      <main className="flex flex-1 flex-col justify-center">
        <EmptyState
          icon={<Ticket />}
          title={event ? `${event} 예매를 준비하고 있습니다` : "아직 예매 내역이 없습니다"}
          description="가상 예매처(모의 연동)는 공유 링크 · 예매 전환 작업과 함께 열립니다."
          action={<ButtonLink href="/">홈으로</ButtonLink>}
        />
      </main>
    </>
  );
}

export function WalletPage() {
  return (
    <>
      <AppHeader title="내 지갑" />
      <main className="flex flex-1 flex-col justify-center">
        <EmptyState
          icon={<Wallet />}
          title="데모 지갑을 준비하고 있습니다"
          description="보유 수량 · Solana 주소 · 탐색기 링크는 체인 연동 뒤 서버가 준 값으로 보입니다. 지갑은 앱 안의 데모 지갑이고, 서명은 서버가 합니다."
        />
      </main>
    </>
  );
}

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
