import { defineConfig } from "vitest/config";

// @bustar/ui 시험 — 값과 이벤트만 받는 컴포넌트의 계약(문구 · 상태 · 링크 주입)을 확인한다
export default defineConfig({
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.{ts,tsx}"],
  },
});
