import { act, cleanup, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, describe, expect, it } from "vitest";
import { useArrivals } from "../../stores/arrivals";
import { ArrivalHost } from "./ArrivalHost";
import { browserCanToast } from "./realtime";

const arrival = {
  id: "1",
  type: "kyc.verified",
  title: "KYC 승인",
  body: "이제 청약하고 토큰을 받을 수 있습니다.",
  href: "/wallet",
};

function renderAt(path: string) {
  const router = createMemoryRouter(
    [
      { path: "/wallet", Component: ArrivalHost },
      { path: "/notifications", Component: ArrivalHost },
    ],
    { initialEntries: [path] },
  );
  render(<RouterProvider router={router} />);
  return router;
}

describe("도착 토스트 자리 — 알림 화면에서는 걷힌다(design.md 12.16)", () => {
  afterEach(() => {
    cleanup();
    useArrivals.getState().clear();
    window.history.replaceState(null, "", "/");
  });

  it("다른 화면에서는 보이고, /notifications 로 가는 그 그림에서 사라지며 가게도 빈다", async () => {
    useArrivals.getState().push(arrival);
    const router = renderAt("/wallet");
    expect(screen.getByText("KYC 승인")).toBeTruthy();
    await act(() => router.navigate("/notifications"));
    expect(screen.queryByText("KYC 승인")).toBeNull();
    expect(useArrivals.getState().items).toEqual([]);
  });

  it("알림 화면에 있는 동안 온 것도 그리지 않는다", () => {
    renderAt("/notifications");
    act(() => useArrivals.getState().push(arrival));
    expect(screen.queryByText("KYC 승인")).toBeNull();
  });

  it("알림 화면 주소에서는 도착 토스트를 띄우지 않는다(realtime 의 판단)", () => {
    window.history.replaceState(null, "", "/notifications");
    expect(browserCanToast()).toBe(false);
    window.history.replaceState(null, "", "/wallet");
    expect(browserCanToast()).toBe(true);
  });
});
