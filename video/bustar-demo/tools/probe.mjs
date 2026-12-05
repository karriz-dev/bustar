// 조사용 헤드리스 둘러보기 — 백오피스 · 투자자 앱 · Solana 탐색기를 열어 화면만 찍는다(읽기만).
// 쓰기 요청은 모두 막는다. 허용: POST /auth/login(세션), POST /score/reinforce(저장 안 하는 비교 — api.md §4.10).
// 계정 비밀번호는 환경변수 BUSTAR_DEMO_PW 로만 받는다(파일 · 로그에 적지 않음). 토큰은 메모리에만.
// 사용: BUSTAR_DEMO_PW=… node tools/probe.mjs [admin|web|explorer|all]
// 결과: rec/probe/*.png(저장소에 안 올라감), rec/probe/probe-log.json
import fs from "node:fs";
import { createRequire } from "node:module";

// 이 PC 에 이미 있는 Playwright(1.64, Chromium 1248)를 빌려 쓴다 — 새로 설치하지 않는다.
const require = createRequire("/workspace/stp/mint/admin/package.json");
const { chromium } = require("playwright");

const P = new URL("..", import.meta.url).pathname;
const OUT = `${P}rec/probe`;
fs.mkdirSync(OUT, { recursive: true });
const ADMIN = "https://bustar-admin.carl-lee.dev";
const WEB = "https://bustar.carl-lee.dev";
const EXPLORER = "https://explorer.solana.com/address/GjWbinJBLBW9WSASXidcEg2rEGpCgAGGV4XdDcG21Tpw?cluster=devnet";
const which = process.argv[2] || "all";
const log = [];
const note = (o) => { log.push({ t: new Date().toISOString(), ...o }); console.log(JSON.stringify(o)); };

const ALLOW_WRITE = [/\/api\/v1\/auth\/login$/, /\/api\/v1\/events\/[^/]+\/score\/reinforce$/];
async function guard(route) {
  const req = route.request();
  const m = req.method();
  const url = req.url().split("?")[0];
  if (["GET", "HEAD", "OPTIONS"].includes(m)) return route.continue();
  if (ALLOW_WRITE.some((re) => re.test(url))) { note({ kind: "write-allowed", m, url }); return route.continue(); }
  note({ kind: "blocked", m, url });
  return route.abort();
}

async function login(username) {
  const pw = process.env.BUSTAR_DEMO_PW;
  if (!pw) throw new Error("BUSTAR_DEMO_PW 가 없습니다");
  const r = await fetch(`${ADMIN}/api/v1/auth/login`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password: pw }),
  });
  const j = await r.json();
  if (!j.accessToken) throw new Error(`login ${username} ${r.status}`);
  return j; // { accessToken, user, expiresAt } — 메모리에만
}
async function logout(tok) {
  await fetch(`${ADMIN}/api/v1/auth/logout`, { method: "POST", headers: { Authorization: `Bearer ${tok}` } }).catch(() => {});
}

const browser = await chromium.launch();

// 개발 서버(Vite)는 다른 에이전트가 파일을 고치면 페이지를 다시 불러온다 — 그때는 잠시 기다렸다 다시 찍는다.
async function shot(page, name, opts = {}) {
  for (let i = 0; i < 3; i++) {
    try {
      await page.waitForTimeout(opts.wait ?? 1500);
      await page.waitForLoadState("networkidle");
      await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: opts.full ?? false });
      const text = (await page.evaluate(() => document.body.innerText)).replace(/\s+/g, " ").slice(0, 900);
      note({ kind: "shot", name, url: page.url(), text });
      return;
    } catch (e) {
      note({ kind: "retry", name, reason: String(e).split("\n")[0].slice(0, 160) });
    }
  }
}

if (which === "admin" || which === "all") {
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, locale: "ko-KR", timezoneId: "Asia/Seoul" });
  await ctx.route("**/*", guard);
  const page = await ctx.newPage();
  await page.goto(`${ADMIN}/login`, { waitUntil: "networkidle" });
  await shot(page, "admin-00-login");
  const s = await login(process.env.PROBE_ROLE || "issuer");
  await ctx.addInitScript((v) => {
    sessionStorage.setItem("bustar-admin-session", JSON.stringify({ state: v, version: 2 }));
  }, { token: s.accessToken, user: s.user, expiresAt: s.expiresAt });
  const routes = [
    ["01-register", "/issue/register"], ["02-score", "/issue/score"], ["03-structure", "/issue/structure"],
    ["04-filing", "/issue/filing"], ["05-ad-review", "/issue/ad-review"], ["06-approval", "/issue/approval"],
    ["07-subscription", "/operate/subscription"], ["08-sales", "/operate/sales"], ["09-settlement", "/operate/settlement"],
    ["10-disclosure", "/operate/disclosure"], ["11-stage", "/stage"], ["12-approvals", "/ops/approvals"], ["13-reconcile", "/ops/reconcile"],
  ];
  for (const [n, path] of routes) {
    await page.goto(`${ADMIN}${path}`, { waitUntil: "networkidle" });
    await shot(page, `admin-${n}`, { full: n === "02-score" });
  }
  await logout(s.accessToken);
  await ctx.close();
}

if (which === "web" || which === "all") {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
    locale: "ko-KR", timezoneId: "Asia/Seoul",
  });
  await ctx.route("**/*", guard);
  const page = await ctx.newPage();
  for (const [n, path, full] of [["00-home", "/", true], ["01-event", "/events/WAVE-27", true], ["02-yeongdo", "/events/YEONGDO-27", false],
    ["03-portfolio", "/portfolio", false], ["04-booking", "/booking?event=WAVE-27", false], ["05-wallet", "/wallet", false]]) {
    await page.goto(`${WEB}${path}`, { waitUntil: "networkidle" });
    await shot(page, `web-${n}`, { full });
  }
  await ctx.close();
}

if (which === "explorer" || which === "all") {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "en-US" });
  const page = await ctx.newPage();
  let status = null;
  page.on("response", (r) => { if (r.url().startsWith("https://explorer.solana.com/address")) status = r.status(); });
  try {
    await page.goto(EXPLORER, { waitUntil: "domcontentloaded", timeout: 45000 });
    await page.waitForTimeout(12000);
  } catch (e) { note({ kind: "explorer-error", message: String(e).slice(0, 300) }); }
  note({ kind: "explorer-status", status });
  await shot(page, "explorer-mint", { wait: 500 });
  await ctx.close();
}

await browser.close();
fs.writeFileSync(`${OUT}/probe-log.json`, JSON.stringify(log, null, 1));
