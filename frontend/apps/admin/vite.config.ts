/// <reference types="vitest/config" />
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

/*
 * 백오피스 — https://bustar-admin.carl-lee.dev (터널 → 0.0.0.0:3062). 정본: docs/architecture.md §3.
 * 터널 뒤 기동:
 *   VITE_ALLOWED_HOSTS=bustar-admin.carl-lee.dev VITE_HMR_CLIENT_PORT=443 \
 *     npm run dev -w apps/admin -- --host 0.0.0.0 --port 3062 --strictPort
 * - allowedHosts: 이 앱의 호스트명은 늘 허용하고, VITE_ALLOWED_HOSTS(쉼표)를 더한다. 빠지면 터널에서 403.
 * - HMR: 터널이 TLS(443)를 끝내므로 브라우저는 443 으로 붙는다(VITE_HMR_CLIENT_PORT).
 * - /api → 백엔드(bustar-api). 브라우저는 같은 출처 /api/v1 만 부른다.
 */
const APP_HOST = "bustar-admin.carl-lee.dev";
const API_TARGET = process.env.BUSTAR_API_TARGET ?? "http://127.0.0.1:18400";

const allowedHosts = [
  APP_HOST,
  ...(process.env.VITE_ALLOWED_HOSTS ?? "")
    .split(",")
    .map((h) => h.trim())
    .filter(Boolean),
];
const hmrClientPort = Number(process.env.VITE_HMR_CLIENT_PORT) || undefined;
const proxy = { "/api": { target: API_TARGET } };

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 3062,
    strictPort: true,
    allowedHosts,
    hmr: hmrClientPort ? { clientPort: hmrClientPort } : undefined,
    proxy,
  },
  preview: {
    port: 3062,
    strictPort: true,
    allowedHosts,
    proxy,
  },
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.{ts,tsx}"],
  },
});
