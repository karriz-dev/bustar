import { afterEach, describe, expect, it } from "vitest";
import { SIGNAL_TOAST_LIMIT, useToasts } from "./toast";

const make = (name: string) => (count: number) => ({
  tone: "info" as const,
  title: count > 1 ? `${name} ${count}건` : name,
  message: `${name} 본문`,
});

describe("실시간 신호 토스트(design.md 12.16)", () => {
  afterEach(() => {
    useToasts.setState({ items: [] });
  });

  it("같은 열쇠가 떠 있으면 새로 쌓지 않고 그 토스트를 바꾼다(횟수 +1 · 새 id)", () => {
    const { signal } = useToasts.getState();
    signal("새 청약 · WAVE-27", make("새 청약"));
    const first = useToasts.getState().items[0];
    signal("새 청약 · WAVE-27", make("새 청약"));
    const items = useToasts.getState().items;
    expect(items).toHaveLength(1);
    expect(items[0]?.title).toBe("새 청약 2건");
    expect(items[0]?.count).toBe(2);
    expect(items[0]?.id).not.toBe(first?.id);
  });

  it("최대 3개, 오래된 것부터 빠진다", () => {
    const { signal } = useToasts.getState();
    for (const n of ["a", "b", "c", "d"]) signal(n, make(n));
    const items = useToasts.getState().items;
    expect(items).toHaveLength(SIGNAL_TOAST_LIMIT);
    expect(items.map((t) => t.key)).toEqual(["b", "c", "d"]);
  });
});
