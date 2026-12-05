// BUSTAR 빌드본 화면 시험 — smoke.sh 가 Playwright 컨테이너 안에서 부른다(직접 부르지 않음).
// 깊은 주소 첫 로드 · 새로고침, 투자자 앱 모바일(iPhone 13 · Pixel 7) 가로넘침, 백오피스 로그인(미리 채운 데모 계정) 뒤 깊은 주소 새로고침,
// /api 호출 상태, 실패 요청 · 콘솔 오류. 상태를 바꾸는 호출은 POST /api/v1/auth/login 하나뿐. 실패가 있으면 종료 코드 1.
import { chromium, devices } from "playwright-core";
import fs from "node:fs";

const WEB = process.env.WEB ?? "http://127.0.0.1:3071";
const ADM = process.env.ADM ?? "http://127.0.0.1:3072";
const OUT = process.env.OUT ?? "/out";
const results = [];
let failed = 0;
const fail = (why) => { failed++; console.log("  ✗ " + why); };
const log = (k, v) => { results.push([k, v]); console.log(k.padEnd(44), typeof v === "string" ? v : JSON.stringify(v)); };

function watch(page, tag) {
  const api = [], bad = [], cons = [];
  page.on("response", (r) => {
    const u = new URL(r.url());
    if (u.pathname.startsWith("/api/")) api.push(`${r.request().method()} ${u.pathname} ${r.status()}`);
    else if (r.status() >= 400) bad.push(`${r.status()} ${u.pathname}`);
  });
  page.on("requestfailed", (r) => bad.push(`FAILED ${new URL(r.url()).pathname} ${r.failure()?.errorText}`));
  page.on("console", (m) => { if (m.type() === "error") cons.push(m.text().slice(0, 200)); });
  page.on("pageerror", (e) => cons.push("pageerror " + String(e).slice(0, 200)));
  return { api, bad, cons, tag };
}

async function overflow(page) {
  return page.evaluate(() => ({ scrollW: document.documentElement.scrollWidth, innerW: window.innerWidth }));
}

const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined });
try {
  // ── 1. 투자자 앱 — 모바일(iPhone 13 · Pixel 7)
  for (const dev of ["iPhone 13", "Pixel 7"]) {
    const ctx = await browser.newContext({ ...devices[dev] });
    const page = await ctx.newPage();
    const w = watch(page, dev);
    for (const path of ["/events/WAVE-27", "/", "/wallet", "/portfolio"]) {
      const r = await page.goto(WEB + path, { waitUntil: "networkidle" });
      const r2 = await page.reload({ waitUntil: "networkidle" });
      const ov = await overflow(page);
      const txt = (await page.locator("body").innerText()).replace(/\s+/g, " ");
      log(`web[${dev}] ${path} 첫 로드/새로고침`, `${r.status()}/${r2.status()} url=${new URL(page.url()).pathname} 가로넘침=${ov.scrollW > ov.innerW ? "있음 " + ov.scrollW + ">" + ov.innerW : "없음(" + ov.innerW + ")"} 글자=${txt.length}`);
      if (r.status() !== 200 || r2.status() !== 200 || new URL(page.url()).pathname !== path) fail(`web[${dev}] ${path} 상태 ${r.status()}/${r2.status()} ${page.url()}`);
      if (ov.scrollW > ov.innerW) fail(`web[${dev}] ${path} 가로넘침 ${ov.scrollW}>${ov.innerW}`);
      if (path === "/events/WAVE-27") log(`web[${dev}] WAVE-27 화면 일부`, txt.slice(0, 160));
      await page.screenshot({ path: `${OUT}/web-${dev.replace(/\s/g, "")}${path.replace(/\//g, "_") || "_root"}.png`, fullPage: false });
    }
    log(`web[${dev}] /api 호출`, [...new Set(w.api)]);
    if (w.api.some((a) => !/ 2\d\d$/.test(a))) fail(`web[${dev}] /api 실패 ${w.api.filter((a) => !/ 2\d\d$/.test(a))}`);
    if (w.bad.length) fail(`web[${dev}] 실패 요청 ${w.bad}`);
    if (w.cons.length) fail(`web[${dev}] 콘솔 오류 ${w.cons.length}건`);
    log(`web[${dev}] 실패 요청`, w.bad);
    log(`web[${dev}] 콘솔 오류`, w.cons);
    await ctx.close();
  }

  // ── 2. 백오피스 — 깊은 주소(로그인 전) → 로그인(미리 채운 데모 계정) → 같은 화면 → 새로고침
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    const w = watch(page, "admin");
    let r = await page.goto(ADM + "/issue/score", { waitUntil: "networkidle" });
    log("admin /issue/score (로그인 전)", `${r.status()} → ${new URL(page.url()).pathname}`);
    await page.screenshot({ path: `${OUT}/admin-login.png` });
    const btn = page.getByRole("button", { name: "로그인" });
    await btn.click();
    await page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 20000 });
    await page.waitForLoadState("networkidle");
    log("admin 로그인 뒤", new URL(page.url()).pathname);
    await page.screenshot({ path: `${OUT}/admin-after-login.png` });
    for (const path of ["/issue/score", "/operate/settlement", "/issue/launch"]) {
      r = await page.goto(ADM + path, { waitUntil: "networkidle" });
      const r2 = await page.reload({ waitUntil: "networkidle" });
      const txt = (await page.locator("main, body").first().innerText()).replace(/\s+/g, " ");
      if (r.status() !== 200 || r2.status() !== 200 || new URL(page.url()).pathname !== path || /백오피스 로그인/.test(txt)) fail(`admin ${path} 상태 ${r.status()}/${r2.status()} ${page.url()}`);
      log(`admin ${path} 이동/새로고침`, `${r.status()}/${r2.status()} url=${new URL(page.url()).pathname} 로그인화면=${/백오피스 로그인/.test(txt)} 글자=${txt.length}`);
      await page.screenshot({ path: `${OUT}/admin${path.replace(/\//g, "_")}.png` });
    }
    log("admin /api 호출", [...new Set(w.api)]);
    if (w.api.some((a) => !/ 2\d\d$/.test(a))) fail(`admin /api 실패 ${w.api.filter((a) => !/ 2\d\d$/.test(a))}`);
    if (w.bad.length) fail(`admin 실패 요청 ${w.bad}`);
    if (w.cons.length) fail(`admin 콘솔 오류 ${w.cons.length}건`);
    log("admin 실패 요청", w.bad);
    log("admin 콘솔 오류", w.cons);
    // 백오피스 모바일 폭도 한 번(가로넘침 — 기록만. 2026-12-06 기준 개발 서버도 665px 로 같음, 실패로 세지 않음)
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(ADM + "/issue/score", { waitUntil: "networkidle" });
    const ov = await overflow(page);
    log("admin 390px /issue/score 가로넘침", ov.scrollW > ov.innerW ? `있음 ${ov.scrollW}>${ov.innerW}` : "없음");
    await page.screenshot({ path: `${OUT}/admin-390-score.png` });
    await ctx.close();
  }
} finally {
  await browser.close();
  fs.writeFileSync(`${OUT}/results.json`, JSON.stringify(results, null, 1));
}
console.log(failed ? `실패 ${failed}건` : "전부 통과");
process.exitCode = failed ? 1 : 0;
