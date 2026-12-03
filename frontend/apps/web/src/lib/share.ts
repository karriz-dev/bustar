/**
 * 공유 — 앱 안 웹뷰를 가정한다. 팝업 창(window.open)을 쓰지 않는다.
 * Web Share API → 안 되면 링크 복사. 결과를 돌려주고, 알림은 부르는 쪽이 띄운다.
 */
export type ShareResult = "shared" | "copied" | "cancelled" | "failed";

export interface ShareData {
  title: string;
  text?: string;
  url: string;
}

export async function shareLink(data: ShareData, nav: Navigator = navigator): Promise<ShareResult> {
  if (typeof nav.share === "function") {
    try {
      await nav.share(data);
      return "shared";
    } catch (e) {
      // 사용자가 공유 시트를 닫음 — 실패가 아니다
      if (e instanceof DOMException && e.name === "AbortError") return "cancelled";
      // 그 밖의 거절(권한 · 지원 안 됨)은 복사로 넘어간다
    }
  }
  try {
    if (!nav.clipboard) return "failed";
    await nav.clipboard.writeText(data.url);
    return "copied";
  } catch {
    return "failed";
  }
}
