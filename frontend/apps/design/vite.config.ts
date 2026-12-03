import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// 터널(bustar-design.carl-lee.dev) 뒤에서 열 때: VITE_ALLOWED_HOSTS · VITE_HMR_CLIENT_PORT (실행 명령은 design.md 참고)
const allowedHosts = (process.env.VITE_ALLOWED_HOSTS ?? "")
  .split(",")
  .map((h) => h.trim())
  .filter(Boolean);
const hmrClientPort = Number(process.env.VITE_HMR_CLIENT_PORT) || undefined;

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    allowedHosts: allowedHosts.length > 0 ? allowedHosts : undefined,
    hmr: hmrClientPort ? { clientPort: hmrClientPort } : undefined,
  },
  preview: {
    allowedHosts: allowedHosts.length > 0 ? allowedHosts : undefined,
  },
});
