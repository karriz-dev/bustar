import { describe, expect, it, vi } from "vitest";
import { shareLink } from "./share";

const data = { title: "WAVE-27", url: "https://bustar.carl-lee.dev/events/WAVE-27" };

function nav(partial: Partial<Navigator>): Navigator {
  return partial as Navigator;
}

describe("shareLink", () => {
  it("Web Share API 가 있으면 그것을 쓴다", async () => {
    const share = vi.fn(async () => undefined);
    await expect(shareLink(data, nav({ share }))).resolves.toBe("shared");
    expect(share).toHaveBeenCalledWith(data);
  });

  it("공유 시트를 닫으면 cancelled(실패로 보이지 않는다)", async () => {
    const share = vi.fn(async () => {
      throw new DOMException("closed", "AbortError");
    });
    const writeText = vi.fn(async () => undefined);
    await expect(
      shareLink(data, nav({ share, clipboard: { writeText } as unknown as Clipboard })),
    ).resolves.toBe("cancelled");
    expect(writeText).not.toHaveBeenCalled();
  });

  it("Web Share 가 없으면 링크를 복사한다", async () => {
    const writeText = vi.fn(async () => undefined);
    await expect(
      shareLink(data, nav({ clipboard: { writeText } as unknown as Clipboard })),
    ).resolves.toBe("copied");
    expect(writeText).toHaveBeenCalledWith(data.url);
  });

  it("복사도 안 되면 failed", async () => {
    const writeText = vi.fn(async () => {
      throw new Error("denied");
    });
    await expect(
      shareLink(data, nav({ clipboard: { writeText } as unknown as Clipboard })),
    ).resolves.toBe("failed");
  });
});
