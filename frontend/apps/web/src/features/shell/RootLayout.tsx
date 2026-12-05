import { Alert, AppHeader, Button, Spinner, Toast, ToastViewport, UIProvider } from "@bustar/ui";
import { Outlet, ScrollRestoration, useRouteError } from "react-router";
import { RouterLink } from "../../lib/RouterLink";
import { useToasts } from "../../stores/toast";
import { NoticeFooter } from "./NoticeFooter";

function ToastHost() {
  const items = useToasts((s) => s.items);
  const dismiss = useToasts((s) => s.dismiss);
  return (
    <ToastViewport>
      {items.map((t) => (
        <Toast key={t.id} tone={t.tone} onDismiss={() => dismiss(t.id)}>
          {t.message}
        </Toast>
      ))}
    </ToastViewport>
  );
}

/** 모든 화면의 뿌리: 라우터 링크 주입(라이브러리 링크도 SPA 이동) · 스크롤 복원 · 토스트 자리 */
export function RootLayout() {
  return (
    <UIProvider linkComponent={RouterLink}>
      <Outlet />
      <ScrollRestoration />
      <ToastHost />
    </UIProvider>
  );
}

/** 첫 화면의 코드 조각을 받는 동안 */
export function PageFallback() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-app flex-col bg-bg">
      <AppHeader brand />
      <main className="flex flex-1 items-center justify-center p-6">
        <Spinner label="화면을 불러오는 중" />
      </main>
      <NoticeFooter />
    </div>
  );
}

/** 화면 코드 조각을 못 받았거나(새 배포 뒤) 그리다 오류가 났을 때 */
export function RouteError() {
  const error = useRouteError();
  if (import.meta.env.DEV) console.error(error);
  return (
    <div className="mx-auto flex min-h-dvh max-w-app flex-col bg-bg">
      <AppHeader brand />
      <main className="flex flex-1 flex-col gap-4 p-4">
        <Alert variant="danger" title="화면을 열지 못했습니다" live>
          <p>잠시 뒤 다시 시도해 주세요. 계속되면 앱을 닫았다가 다시 열어 주세요.</p>
        </Alert>
        <Button variant="secondary" onClick={() => window.location.reload()}>
          다시 시도
        </Button>
      </main>
      <NoticeFooter />
    </div>
  );
}
