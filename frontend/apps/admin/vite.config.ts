/// <reference types="vitest/config" />
import { createReadStream, readdirSync, readFileSync, statSync } from "node:fs";
import { extname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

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

/*
 * 행사 이미지(덱 v7, D-37)는 투자자 앱 정적 폴더 한 곳(apps/web/public/media)에 둔다 — 콘솔은 복사하지 않고 같은 파일을
 * 같은 경로(/media/…)로 쓴다: 개발 서버는 그 폴더에서 읽어 주고, 빌드는 dist/media 로 내보낸다(bustar-busan-research 가
 * 넣는 파일이 두 앱에 똑같이 보인다).
 */
const SHARED_MEDIA = resolve(fileURLToPath(new URL(".", import.meta.url)), "../web/public/media");
const MEDIA_TYPES: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".svg": "image/svg+xml",
};

function listFiles(dir: string): string[] {
  let out: string[] = [];
  let names: string[] = [];
  try {
    names = readdirSync(dir);
  } catch {
    return out;
  }
  for (const n of names) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) out = out.concat(listFiles(p));
    else if (MEDIA_TYPES[extname(n).toLowerCase()]) out.push(p);
  }
  return out;
}

function sharedMedia(): Plugin {
  return {
    name: "bustar-shared-media",
    configureServer(server) {
      server.middlewares.use("/media", (req, res, next) => {
        const path = decodeURIComponent((req.url ?? "/").split("?")[0] ?? "/");
        const file = resolve(SHARED_MEDIA, `.${path}`);
        const type = MEDIA_TYPES[extname(file).toLowerCase()];
        if (!type || !file.startsWith(SHARED_MEDIA + sep)) return next();
        try {
          if (!statSync(file).isFile()) return next();
        } catch {
          return next();
        }
        res.setHeader("Content-Type", type);
        createReadStream(file).pipe(res);
      });
    },
    generateBundle() {
      for (const file of listFiles(SHARED_MEDIA)) {
        this.emitFile({
          type: "asset",
          fileName: `media/${relative(SHARED_MEDIA, file).split(sep).join("/")}`,
          source: readFileSync(file),
        });
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), sharedMedia()],
  // 승인본 Word 내려받기(docx)는 단추를 누를 때 불러온다. 개발 서버가 첫 클릭에 의존성을 새로 묶으며 페이지를 다시 읽지 않게 미리 묶는다(빌드와 무관)
  optimizeDeps: { include: ["docx"] },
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
