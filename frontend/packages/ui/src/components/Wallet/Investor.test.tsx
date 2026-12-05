import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DemoAccountList, GoogleSignInSlot } from "../Auth/Auth";
import { KycStatus, toKycStatus } from "../Kyc/Kyc";
import { SHARE_REWARD_TEXT, ShareLinkCard } from "../Share/ShareLinkCard";
import { StepList } from "../StepList/StepList";
import {
  checkSubscriptionUnits,
  SubscriptionCard,
  SubscriptionForm,
  toSubscriptionStatus,
} from "../Subscription/Subscription";
import { checkTransfer, isSolanaAddress } from "../Transfer/TransferSheet";
import {
  CUSTODIAL_WALLET_TEXT,
  DEMO_WALLET_TEXT,
  HoldingRow,
  toWalletState,
  VkrwBalance,
  WalletCard,
} from "./Wallet";

afterEach(cleanup);

const KEY = "6oMQ6S35NtNLfeYhTt6hXUY8dhwKGV6yB5wsuU8RsPKN";
const SIG =
  "3qKFW6BVhX2vCUBFjqsXDtMrzFiNZFiJAwuuhU8321tX59XTEkZS1aqMeHSXDsqiwD2dWj9dVQttURmZB3oW75o7";

describe("WalletCard — 수탁형 지갑", () => {
  it("공개키는 줄이고 전체는 낭독기로, 수탁형 고지와 devnet 표식을 늘 보인다", () => {
    render(<WalletCard publicKey={KEY} explorerUrl="https://explorer.solana.com/address/x" />);
    expect(screen.getByText("6oMQ…sPKN")).toBeTruthy();
    expect(screen.getByText(KEY)).toBeTruthy();
    expect(screen.getByText(CUSTODIAL_WALLET_TEXT)).toBeTruthy();
    expect(screen.getByText("Solana devnet")).toBeTruthy();
    expect(screen.getByRole("button", { name: "지갑 주소 복사" })).toBeTruthy();
  });

  it("만드는 중 · 실패 · 상한 초과를 글자로, 실패는 다시 시도", () => {
    const retry = vi.fn();
    const { rerender } = render(<WalletCard state="creating" />);
    expect(screen.getByRole("status").textContent).toContain("지갑을 만들고 있습니다");
    rerender(<WalletCard state="failed" onRetry={retry} />);
    expect(screen.getByText("지갑을 만들지 못했습니다")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "다시 시도" }));
    expect(retry).toHaveBeenCalledOnce();
    rerender(<WalletCard state="limited" error="오늘 만들 수 있는 데모 지갑 수를 넘었습니다." />);
    expect(screen.getByText("지금은 지갑을 더 만들 수 없습니다")).toBeTruthy();
    expect(screen.queryByText(KEY)).toBeNull();
  });
});

describe("HoldingRow — 체인 계정 상태 두 겹", () => {
  it("토큰 계정 · 허가 목록을 글자로, replay 근거는 사전 실행 배지", () => {
    render(
      <HoldingRow
        name="광안리 썸머 웨이브 페스티벌 2027"
        code="WAVE-27"
        units="40"
        amount={400_000}
        frozen={false}
        whitelisted
        evidence={{ signature: SIG, source: "replay" }}
        basis="chain"
        readAt="2026.12.06 01:20"
      />,
    );
    expect(screen.getByText("40주")).toBeTruthy();
    expect(screen.getByText("· 40만 원")).toBeTruthy();
    expect(screen.getByText("풀림")).toBeTruthy();
    expect(screen.getByText("등록")).toBeTruthy();
    expect(screen.getByText("사전 실행")).toBeTruthy();
    expect(screen.getByText("체인에서 읽은 값")).toBeTruthy();
  });

  it("잠김 · 허가 목록 없음", () => {
    render(<HoldingRow name="X" units={0} frozen whitelisted={false} />);
    expect(screen.getByText("잠김(동결)")).toBeTruthy();
    expect(screen.getByText("없음")).toBeTruthy();
  });
});

describe("VkrwBalance — 가상 원화", () => {
  it("vKRW 단위 + 가상 원화 고지를 지울 수 없다", () => {
    render(<VkrwBalance amount="456800" />);
    expect(screen.getByText("456,800 vKRW")).toBeTruthy();
    expect(screen.getByText("실제 원화 아님")).toBeTruthy();
  });
  it("0 이면 빈 상태 글, 고지는 그대로", () => {
    render(<VkrwBalance amount={0} />);
    expect(screen.getByText(/아직 받은 분배가 없습니다/)).toBeTruthy();
    expect(screen.getByText("실제 원화 아님")).toBeTruthy();
  });
});

describe("VkrwBalance — 이번 분배와 지갑 잔고", () => {
  it("큰 숫자는 이번 분배, 지갑 잔고는 아래 작게(지난 회차 포함)", () => {
    render(
      <VkrwBalance
        amount={319760}
        source="WAVE-27 정산 분배 · 1주당 11,420 vKRW × 28주"
        walletBalance={1346560}
      />,
    );
    expect(screen.getByText("319,760 vKRW")).toBeTruthy();
    expect(screen.getByText("1,346,560 vKRW")).toBeTruthy();
    expect(screen.getByText(/지난 시연 회차 포함/)).toBeTruthy();
  });

  it("잔고가 이번 분배와 같으면 잔고 줄을 그리지 않는다", () => {
    render(<VkrwBalance amount={456800} walletBalance="456800" />);
    expect(screen.queryByText(/지갑 vKRW 잔고/)).toBeNull();
  });
});

describe("KYC", () => {
  it("코드 → 상태(모르는 값은 none)", () => {
    expect(toKycStatus("verified")).toBe("verified");
    expect(toKycStatus("requested")).toBe("pending");
    expect(toKycStatus("n/a")).toBe("none");
    expect(toKycStatus(undefined)).toBe("none");
  });
  it("반려와 철회는 글이 다르다 — 반려는 다시 신청, 철회만 보유 제한", () => {
    expect(toKycStatus("revoked")).toBe("revoked");
    expect(toKycStatus("revoked", { previous: "pending" })).toBe("rejected");
    const { unmount } = render(<KycStatus status="rejected" />);
    expect(screen.getByText(/신청이 반려되었습니다. 다시 신청할 수 있습니다/)).toBeTruthy();
    expect(screen.queryByText(/보내거나 받을 수 없습니다/)).toBeNull();
    unmount();
    render(<KycStatus status="revoked" />);
    expect(screen.getByText(/보내거나 받을 수 없습니다/)).toBeTruthy();
  });

  it("데모 KYC 표시와 지금 단계", () => {
    render(<KycStatus status="pending" />);
    expect(screen.getByText("데모 KYC · 실제 신원 확인 아님")).toBeTruthy();
    expect(screen.getAllByText("확인 대기").length).toBeGreaterThan(0);
    const current = document.querySelector('[aria-current="step"]');
    expect(current?.textContent).toContain("운영자 확인");
  });
});

describe("청약", () => {
  it("수량 검사 — 투자한도로 위 한도가 줄어든다", () => {
    expect(checkSubscriptionUnits("52", { unitPrice: 10_000, max: 40_000 }).valid).toBe(true);
    expect(checkSubscriptionUnits("0", { unitPrice: 10_000 }).error).toContain("1주 이상");
    const over = checkSubscriptionUnits("600", {
      unitPrice: 10_000,
      max: 40_000,
      limitWon: 5_000_000,
    });
    expect(over.valid).toBe(false);
    expect(over.max).toBe(500);
    expect(over.error).toContain("투자한도");
    expect(checkSubscriptionUnits("1.5", { unitPrice: 10_000 }).valid).toBe(false);
  });

  it("원금 비보장 확인은 미리 체크되지 않는다", () => {
    render(
      <SubscriptionForm
        eventName="WAVE"
        unitPrice={10_000}
        units="52"
        onUnitsChange={() => {}}
        acknowledged={false}
        onAcknowledgedChange={() => {}}
      />,
    );
    const box = screen.getByRole("checkbox") as HTMLInputElement;
    expect(box.checked).toBe(false);
    expect(screen.getByText("원금이 보장되지 않습니다")).toBeTruthy();
    expect(screen.getByText("520,000원")).toBeTruthy();
    expect(screen.getByText(/청약에는 보상이 없습니다/)).toBeTruthy();
  });

  it("배정 결과 — 안분 · 환급 · 토큰 서명, 상태 코드", () => {
    expect(toSubscriptionStatus("allocated")).toBe("allocated");
    expect(toSubscriptionStatus("weird")).toBe("applied");
    render(
      <SubscriptionCard
        eventName="WAVE"
        status="allocated"
        units={52}
        amount={520_000}
        allocation={{
          units: 40,
          amount: 400_000,
          refund: 120_000,
          ratioPct: 76.9,
          method: "pro_rata",
        }}
        token={{ signature: SIG, source: "live" }}
      />,
    );
    expect(screen.getByText("배정 완료")).toBeTruthy();
    expect(screen.getAllByText("120,000원").length).toBeGreaterThan(0);
    expect(screen.getByText("안분 배정(1주 단위 버림) · 76.9%")).toBeTruthy();
    expect(screen.getByText("배정분 토큰 받기")).toBeTruthy();
  });
});

describe("보내기", () => {
  it("Solana 주소 모양 검사 · 자기에게 보내기 막기 · 보유 수량 위", () => {
    expect(isSolanaAddress(KEY)).toBe(true);
    expect(isSolanaAddress("0OIl")).toBe(false);
    expect(checkTransfer({ to: KEY, units: "10", max: 40 }).valid).toBe(true);
    expect(checkTransfer({ to: KEY, units: "10", fromAddress: KEY }).toError).toContain("내 지갑");
    expect(checkTransfer({ to: KEY, units: "41", max: 40 }).unitsError).toContain("40주");
    expect(checkTransfer({ to: "investor-x", units: "5" }).valid).toBe(false);
    expect(checkTransfer({ to: "investor-x", units: "5", allowed: ["investor-x"] }).valid).toBe(
      true,
    );
  });
});

describe("지갑 상태 코드", () => {
  it("ready · pending + 오류 코드 → 화면 상태", () => {
    expect(toWalletState("ready")).toBe("ready");
    expect(toWalletState("pending")).toBe("failed");
    expect(toWalletState("pending", { busy: true })).toBe("creating");
    expect(toWalletState("pending", { errorCode: "WALLET_LIMIT_REACHED" })).toBe("limited");
  });

  it("데모 계정 지갑은 데모 고지로", () => {
    render(<WalletCard custody="demo" publicKey={KEY} />);
    expect(screen.getByText(DEMO_WALLET_TEXT)).toBeTruthy();
  });
});

describe("공유 링크 · 로그인", () => {
  it("청약 권유 대가 없음 고지는 링크가 없어도 보인다", () => {
    render(<ShareLinkCard onCreate={() => {}} />);
    expect(screen.getByText(SHARE_REWARD_TEXT)).toBeTruthy();
    expect(screen.getByRole("button", { name: "내 공유 링크 만들기" })).toBeTruthy();
  });

  it("링크 집계는 예매 건 · 표 장(백엔드 stats 그대로)", () => {
    render(<ShareLinkCard url="https://example.test/s" bookings={3} tickets={5} />);
    expect(screen.getByText("예매 3건 · 5장")).toBeTruthy();
  });

  it("Google 자리는 단추를 그리지 않고 자리만(갤러리)", () => {
    render(<GoogleSignInSlot placeholder />);
    expect(screen.getByText(/Google Identity Services 가 그립니다/)).toBeTruthy();
  });

  it("데모 투자자 고르기", () => {
    const pick = vi.fn();
    render(
      <DemoAccountList
        accounts={[{ id: "investor-a", name: "데모 투자자 A", kyc: "verified" }]}
        onSelect={pick}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /데모 투자자 A/ }));
    expect(pick).toHaveBeenCalledWith("investor-a");
  });

  it("StepList 는 순서 목록 + 낭독기 단계 글자", () => {
    render(
      <StepList
        label="지갑 만들기"
        steps={[
          { id: "a", label: "Google 계정 확인", state: "done" },
          { id: "b", label: "지갑 만들기", state: "current", busy: true },
        ]}
      />,
    );
    expect(screen.getByRole("list", { name: "지갑 만들기" })).toBeTruthy();
    expect(screen.getByText(/2단계 진행 중/)).toBeTruthy();
  });
});
