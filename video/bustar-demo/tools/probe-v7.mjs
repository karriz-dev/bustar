// T0 사전 점검(읽기만) — 운영 콘솔 · 투자자 앱의 화면을 쓰기를 막은 채 열어 단추 · 제목 · 스크린숏을 남긴다.
// 비밀번호는 환경변수 BUSTAR_DEMO_PW 로만. 결과: rec/v7/t0/<이름>.{png,json}
// 사용: BUSTAR_DEMO_PW=… node tools/probe-v7.mjs [console|phone|all]
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire("/workspace/stp/mint/admin/package.json");
const { chromium } = require("playwright");

const P = new URL("..", import.meta.url).pathname;
const OUT = path.join(P, "rec/v7/t0");
fs.mkdirSync(OUT, { recursive: true });
const ADMIN = "https://bustar-admin.carl-lee.dev";
const WEB = "https://bustar.carl-lee.dev";
const pw = process.env.BUSTAR_DEMO_PW;
if (!pw) throw new Error("BUSTAR_DEMO_PW 가 없습니다");
const which = process.argv[2] || "all";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function login(base, username) {
  const r = await fetch(`${base}/api/v1/auth/login`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password: pw }),
  });
  const s = await r.json();
  if (!s.accessToken) throw new Error(`로그인 실패 ${username} ${r.status}`);
  return s;
}

const browser = await chromium.launch({ args: ["--hide-scrollbars"] });
const blocked = [];
async function newCtx({ base, key, version, username, mobile }) {
  const s = await login(base, username);
  const ctx = await browser.newContext(mobile
    ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: "ko-KR", timezoneId: "Asia/Seoul" }
    : { viewport: { width: 1440, height: 810 }, deviceScaleFactor: 1, locale: "ko-KR", timezoneId: "Asia/Seoul" });
  await ctx.route("**/*", (route) => {
    const q = route.request();
    if (["GET", "HEAD", "OPTIONS"].includes(q.method())) return route.continue();
    blocked.push({ who: username, m: q.method(), u: q.url().split("?")[0] });
    return route.abort();
  });
  await ctx.addInitScript(([k, v, ver]) => sessionStorage.setItem(k, JSON.stringify({ state: v, version: ver })),
    [key, { token: s.accessToken, user: s.user, expiresAt: s.expiresAt }, version]);
  return ctx;
}

async function dump(page, name) {
  await sleep(4000);
  const info = await page.evaluate(() => {
    const vis = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
    const txt = (el) => (el.getAttribute("aria-label") || el.innerText || "").replace(/\s+/g, " ").trim().slice(0, 90);
    return {
      url: location.pathname,
      headings: [...document.querySelectorAll("h1,h2,h3")].filter(vis).map(txt).slice(0, 40),
      buttons: [...document.querySelectorAll("button,a[role=button],[role=switch],input[type=checkbox]")].filter(vis).map((b) => ({ t: txt(b) || b.id || b.name, dis: b.disabled || b.getAttribute("aria-disabled") === "true" })).slice(0, 80),
      scrollMain: (() => { const m = document.querySelector("main"); return m ? { sh: m.scrollHeight, ch: m.clientHeight } : null; })(),
      bodyHead: document.body.innerText.replace(/\s+/g, " ").slice(0, 1500),
    };
  });
  fs.writeFileSync(path.join(OUT, `${name}.json`), JSON.stringify(info, null, 1));
  await page.screenshot({ path: path.join(OUT, `${name}.png`), fullPage: false });
  console.log(`== ${name} ${info.url}\n  H: ${info.headings.join(" | ")}\n  B: ${info.buttons.map((b) => b.t + (b.dis ? "(x)" : "")).join(" | ")}`);
}

if (which === "all" || which === "console") {
  const ctx = await newCtx({ base: ADMIN, key: "bustar-admin-session", version: 2, username: "operator" });
  const page = await ctx.newPage(); page.on("crash", () => console.log("PAGE CRASH")); page.on("close", () => console.log("PAGE CLOSE")); page.on("console", (m) => m.type() === "error" && console.log("console.error", m.text().slice(0, 200)));
  for (const [n, u] of [["c-register", "/issue/register"], ["c-score", "/issue/score"], ["c-filing", "/issue/filing"], ["c-adreview", "/issue/ad-review"],
    ["c-approval", "/issue/approval"], ["c-launch", "/issue/launch"], ["c-subscription", "/operate/subscription"], ["c-sales", "/operate/sales"], ["c-settlement", "/operate/settlement"]]) {
    await page.goto(ADMIN + u, { waitUntil: "domcontentloaded" }).catch((e) => console.log("goto", u, e.message));
    await dump(page, n);
  }
  await ctx.close();
}
if (which === "all" || which === "phone") {
  const ctx = await newCtx({ base: WEB, key: "bustar-web-session", version: 1, username: "investor-b", mobile: true });
  const page = await ctx.newPage(); page.on("crash", () => console.log("PAGE CRASH")); page.on("close", () => console.log("PAGE CLOSE")); page.on("console", (m) => m.type() === "error" && console.log("console.error", m.text().slice(0, 200)));
  for (const [n, u] of [["p-home", "/"], ["p-event", "/events/BRF-27"], ["p-wallet", "/wallet"], ["p-portfolio", "/portfolio"]]) {
    await page.goto(WEB + u, { waitUntil: "domcontentloaded" }).catch((e) => console.log("goto", u, e.message));
    await dump(page, n);
  }
  await ctx.close();
}
await browser.close();
fs.writeFileSync(path.join(OUT, "blocked.json"), JSON.stringify(blocked, null, 1));
console.log("blocked writes:", blocked.length, JSON.stringify(blocked.slice(0, 10)));
