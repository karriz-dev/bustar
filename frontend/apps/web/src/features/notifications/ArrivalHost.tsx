import { NOTIFICATION_TOAST_MS, notificationTone, Toast, ToastViewport } from "@bustar/ui";
import { useLayoutEffect } from "react";
import { useLocation } from "react-router";
import { useArrivals } from "../../stores/arrivals";
import { isNotificationsPath } from "./realtime";

/**
 * 도착 토스트(실시간 알림) 자리 — 머리말 바로 아래, 새것이 위, 6초(design.md 12.16). 자리(aria-live)는 처음부터 둔다.
 * 알림 화면(/notifications)에서는 그리지 않는다: 주소가 바뀌는 그 그림에서 바로 사라지고(움직임 없이), 가게도 비운다 —
 * 같은 알림이 목록 맨 위에 있고, 토스트가 날짜 머리("오늘")를 가린다. 거기 있는 동안 새로 오는 것도 띄우지 않는다(realtime.ts).
 */
export function ArrivalHost() {
  const { pathname } = useLocation();
  const items = useArrivals((s) => s.items);
  const dismiss = useArrivals((s) => s.dismiss);
  const hidden = isNotificationsPath(pathname);

  useLayoutEffect(() => {
    if (hidden) useArrivals.getState().clear();
  }, [hidden]);

  return (
    <ToastViewport placement="app-top">
      {hidden
        ? null
        : items.map((t) => {
            const { tone, icon } = notificationTone(t.type);
            return (
              <Toast
                key={t.id}
                tone={tone}
                icon={icon}
                title={t.title}
                duration={NOTIFICATION_TOAST_MS}
                onDismiss={() => dismiss(t.id)}
                {...(t.href ? { href: t.href, onClick: () => dismiss(t.id) } : {})}
              >
                {t.body}
              </Toast>
            );
          })}
    </ToastViewport>
  );
}
