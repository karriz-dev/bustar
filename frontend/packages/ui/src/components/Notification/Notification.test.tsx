import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Toast, ToastViewport } from "../Feedback/Feedback";
import { type LinkComponentProps, UIProvider } from "../Link/Link";
import {
  NOTIFICATION_TOAST_MS,
  NotificationBell,
  NotificationGroup,
  NotificationItem,
  notificationTone,
} from "./Notification";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const go = vi.fn();
function RouterLink({ href, ref, onClick, ...rest }: LinkComponentProps) {
  return (
    <a
      ref={ref}
      href={href}
      data-router="yes"
      {...rest}
      onClick={(e) => {
        onClick?.(e);
        e.preventDefault();
        go(href);
      }}
    />
  );
}

describe("notificationTone — design.md 8.6", () => {
  it("투자자 알림 type → tone", () => {
    const tones = Object.fromEntries(
      [
        "kyc.verified",
        "kyc.rejected",
        "kyc.revoked",
        "subscription.allocated",
        "allocation.delivered",
        "distribution.paid",
        "transfer.received",
        "holding.burned",
        "wallet.ready",
      ].map((t) => [t, notificationTone(t).tone]),
    );
    expect(tones).toEqual({
      "kyc.verified": "success",
      "kyc.rejected": "warning",
      "kyc.revoked": "warning",
      "subscription.allocated": "info",
      "allocation.delivered": "success",
      "distribution.paid": "info",
      "transfer.received": "info",
      "holding.burned": "info",
      "wallet.ready": "success",
    });
  });

  it("콘솔 topic 셋, 모르는 type 은 info(Object 원형 이름도)", () => {
    expect(notificationTone("kyc").tone).toBe("info");
    expect(notificationTone("approval").tone).toBe("warning");
    expect(notificationTone("subscription").tone).toBe("info");
    for (const t of ["", "unknown.type", "constructor", "toString", "__proto__"]) {
      expect(notificationTone(t).tone).toBe("info");
    }
    expect(notificationTone("kyc.verified").icon).toBeTruthy();
  });
});

describe("NotificationBell — design.md 7.7", () => {
  it("0 이면 배지 없음 · 이름 '알림'", () => {
    const { container } = render(<NotificationBell unread={0} />);
    expect(screen.getByRole("button", { name: "알림" })).toBeTruthy();
    expect(container.querySelector("[data-badge]")).toBeNull();
  });

  it("1~99 는 숫자, 이름에 안 읽은 수", () => {
    const onClick = vi.fn();
    const { container } = render(<NotificationBell unread={3} onClick={onClick} />);
    const btn = screen.getByRole("button", { name: "알림, 안 읽은 알림 3개" });
    expect(container.querySelector("[data-badge]")?.textContent).toBe("3");
    expect(container.querySelector("[data-badge]")?.getAttribute("aria-hidden")).toBe("true");
    fireEvent.click(btn);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("100 이상은 '99+' · 이름 '99개 넘음', 음수 · NaN 은 0", () => {
    const { container, rerender } = render(<NotificationBell unread={150} />);
    expect(container.querySelector("[data-badge]")?.textContent).toBe("99+");
    expect(screen.getByRole("button", { name: "알림, 안 읽은 알림 99개 넘음" })).toBeTruthy();
    rerender(<NotificationBell unread={99} />);
    expect(container.querySelector("[data-badge]")?.textContent).toBe("99");
    rerender(<NotificationBell unread={-2} />);
    expect(container.querySelector("[data-badge]")).toBeNull();
    rerender(<NotificationBell unread={Number.NaN} />);
    expect(container.querySelector("[data-badge]")).toBeNull();
  });

  it("href 면 주입된 라우터 링크", () => {
    render(
      <UIProvider linkComponent={RouterLink}>
        <NotificationBell unread={2} href="/notifications" />
      </UIProvider>,
    );
    const link = screen.getByRole("link", { name: "알림, 안 읽은 알림 2개" });
    expect(link.getAttribute("data-router")).toBe("yes");
    fireEvent.click(link);
    expect(go).toHaveBeenLastCalledWith("/notifications");
  });
});

describe("NotificationItem — design.md 7.7", () => {
  it("안 읽음: 낭독기 '읽지 않음' · 점 · surface 바탕, 본문은 자르지 않는다", () => {
    const long = "사유: 데모 확인 항목이 비어 있습니다. 내 지갑에서 다시 신청할 수 있습니다.";
    const { container } = render(
      <NotificationItem tone="warning" title="KYC 반려" body={long} time="방금" unread />,
    );
    const row = container.firstElementChild as HTMLElement;
    expect(row.tagName).toBe("DIV");
    expect(row.dataset.unread).toBe("true");
    expect(row.dataset.tone).toBe("warning");
    expect(row.className).toContain("bg-surface");
    expect(screen.getByText("읽지 않음 ·", { exact: false }).className).toContain("sr-only");
    expect(container.querySelector("[data-dot]")?.className).toContain("bg-accent");
    const bodyEl = screen.getByText(long);
    expect(bodyEl.className).not.toContain("truncate");
    expect(bodyEl.className).not.toContain("line-clamp");
  });

  it("읽음: 점은 자리만(보이지 않음), 낭독기 글 없음", () => {
    const { container } = render(
      <NotificationItem
        tone="success"
        title="KYC 승인"
        body="이제 청약하고 토큰을 받을 수 있습니다."
        time="19:40"
      />,
    );
    expect(container.textContent).not.toContain("읽지 않음");
    expect(container.querySelector("[data-dot]")?.className).toContain("invisible");
    expect((container.firstElementChild as HTMLElement).dataset.unread).toBe("false");
  });

  it("href 면 줄 전체가 라우터 링크(이름 = 제목 · 본문 · 시각), onClick 도 불린다", () => {
    const onClick = vi.fn();
    render(
      <UIProvider linkComponent={RouterLink}>
        <NotificationItem
          tone="success"
          title="토큰 도착 · WAVE-27"
          body="40주가 내 지갑에 들어왔습니다."
          time="3분 전"
          unread
          href="/wallet"
          onClick={onClick}
        />
      </UIProvider>,
    );
    const link = screen.getByRole("link");
    const name = link.textContent ?? "";
    expect(name).toContain("읽지 않음");
    expect(name).toContain("토큰 도착 · WAVE-27");
    expect(name).toContain("40주가 내 지갑에 들어왔습니다.");
    expect(name).toContain("3분 전");
    fireEvent.click(link);
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(go).toHaveBeenLastCalledWith("/wallet");
  });

  it("onClick 만 주면 단추", () => {
    const onClick = vi.fn();
    render(
      <NotificationItem
        tone="info"
        title="토큰 받음"
        body="10주를 받았습니다."
        time="어제"
        onClick={onClick}
      />,
    );
    fireEvent.click(screen.getByRole("button"));
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});

describe("NotificationGroup", () => {
  it("머리 h2 + 줄마다 li", () => {
    render(
      <NotificationGroup label="오늘">
        <NotificationItem tone="info" title="가" body="가." time="방금" />
        {false}
        <NotificationItem tone="info" title="나" body="나." time="방금" />
      </NotificationGroup>,
    );
    expect(screen.getByRole("heading", { level: 2, name: "오늘" })).toBeTruthy();
    expect(screen.getByRole("region", { name: "오늘" })).toBeTruthy();
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
  });
});

describe("Toast — 도착 알림 꼴(design.md 7.1 · 12.16)", () => {
  it("기존 꼴 그대로: 아이콘 + 한 줄 + 닫기", () => {
    const onDismiss = vi.fn();
    render(<Toast onDismiss={onDismiss}>서명을 복사했습니다</Toast>);
    expect(screen.queryByRole("link")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "알림 닫기" }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it("href 면 제목 · 본문이 하나의 링크, 닫기는 따로", () => {
    const onClick = vi.fn();
    render(
      <UIProvider linkComponent={RouterLink}>
        <Toast
          tone="success"
          title="KYC 승인"
          href="/wallet"
          onClick={onClick}
          onDismiss={() => {}}
        >
          이제 청약하고 토큰을 받을 수 있습니다.
        </Toast>
      </UIProvider>,
    );
    const link = screen.getByRole("link");
    expect(link.textContent).toContain("KYC 승인");
    expect(link.textContent).toContain("이제 청약하고 토큰을 받을 수 있습니다.");
    fireEvent.click(link);
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(go).toHaveBeenLastCalledWith("/wallet");
    expect(screen.getByRole("button", { name: "알림 닫기" })).toBeTruthy();
  });

  it("warning tone", () => {
    const { container } = render(<Toast tone="warning">Checker 승인을 기다립니다.</Toast>);
    expect((container.firstElementChild as HTMLElement).dataset.tone).toBe("warning");
  });

  it("duration: 다 되면 onDismiss, 초점이 안에 있으면 멈춘다", () => {
    vi.useFakeTimers();
    const onDismiss = vi.fn();
    render(
      <Toast
        title="토큰 도착"
        onClick={() => {}}
        onDismiss={onDismiss}
        duration={NOTIFICATION_TOAST_MS}
      >
        40주가 내 지갑에 들어왔습니다.
      </Toast>,
    );
    act(() => {
      vi.advanceTimersByTime(NOTIFICATION_TOAST_MS - 1000);
    });
    const close = screen.getByRole("button", { name: "알림 닫기" });
    fireEvent.focus(close);
    act(() => {
      vi.advanceTimersByTime(NOTIFICATION_TOAST_MS * 2);
    });
    expect(onDismiss).not.toHaveBeenCalled();
    fireEvent.blur(close, { relatedTarget: document.body });
    act(() => {
      vi.advanceTimersByTime(NOTIFICATION_TOAST_MS - 1);
    });
    expect(onDismiss).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it("ToastViewport app-top: 머리말 아래 · aria-live polite", () => {
    const { container } = render(<ToastViewport placement="app-top" />);
    const vp = container.firstElementChild as HTMLElement;
    expect(vp.getAttribute("aria-live")).toBe("polite");
    expect(vp.className).toContain("top-below-header");
    expect(vp.className).not.toContain("bottom-0");
  });
});
