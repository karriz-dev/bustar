// BUSTAR 빌드본 화면 시험 — smoke.sh 가 Playwright 컨테이너 안에서 부른다(직접 부르지 않음).
// 투자자 앱(iPhone 13 · Pixel 7): 앱을 열면 스플래시(D-32) → 로그인 안 됐으면 /login?next=<원래 주소>. 판정은 스플래시 층이
//   사라진 뒤에 한다. 공개 주소(/events/:code)는 그대로. 로그인 뒤 경로 하나(데모 투자자 A → /wallet 새로고침 → /wallet 유지).
// 백오피스: 깊은 주소(로그인 전) → 로그인(미리 채운 데모 계정) → 깊은 주소 새로고침.
// 그 밖: /manifest.webmanifest · 아이콘, /api 호출 상태, 실패 요청 · 콘솔 오류.
// 상태를 바꾸는 호출은 POST /api/v1/auth/login(투자자 데모 1번 · 백오피스 데모 1번)뿐 — 다른 쓰기가 보이면 실패.
// 결과: 마지막 줄 "전부 통과 (통과/전체)" 또는 "실패 n건 (통과/전체)". 실패면 종료 코드 1.
import { chromium, devices } from "playwright-core";
import fs from "node:fs";

const WEB = process.env.WEB ?? "http://127.0.0.1:3071";
const ADM = process.env.ADM ?? "http://127.0.0.1:3072";
const OUT = process.env.OUT ?? "/out";
// manifest Content-Type: strict(기본) = application/manifest+json 이 아니면 실패, warn = 주의로만 적는다(README 6절 참고)
const MANIFEST_MIME = process.env.MANIFEST_MIME === "warn" ? "warn" : "strict";

// Google 클라이언트 ID 에 등록된 원본 — 여기 밖(http://127.0.0.1:… 등)에서는 공식 단추가 403 + GSI 콘솔 오류를 내는 게 정상
const GOOGLE_REGISTERED = ["https://bustar.carl-lee.dev"];
const GOOGLE_HOST = /^(accounts\.google\.com|play\.google\.com|fonts\.gstatic\.com)$/;
// 스플래시 층(SplashScreen — 클래스에 z-(--bx-z-splash))
const SPLASH = '[class*="bx-z-splash"]';
const LOGIN_TITLE = "BUSTAR 투자자 로그인";
// 상태를 바꿔도 되는 호출(데모 로그인)
const ALLOWED_WRITE = "POST /api/v1/auth/login";

const results = [];
let total = 0;
let passed = 0;
const failures = [];
const warnings = [];
const log = (k, v) => { results.push([k, v]); console.log(k.padEnd(48), typeof v === "string" ? v : JSON.stringify(v)); };
const check = (name, ok, detail = "") => {
  total++;
  if (ok) passed++;
  else { failures.push(`${name} ${detail}`); console.log(`  ✗ ${name} — ${typeof detail === "string" ? detail : JSON.stringify(detail)}`); }
  results.push(["check", name, ok ? "ok" : "FAIL", detail]);
};
const warn = (name, detail) => { warnings.push(`${name} ${detail}`); console.log(`  ! 주의 ${name} — ${detail}`); results.push(["warn", name, detail]); };

// 페이지에서 일어나는 일 모으기. 알려진 Google 항목(위 규칙)은 known 으로 따로 적고 실패로 세지 않는다.
function watch(page, base) {
  const origin = new URL(base).origin;
  const unregistered = !GOOGLE_REGISTERED.includes(origin);
  const api = [], writes = [], bad = [], cons = [], known = [];
  page.on("request", (q) => {
    const u = new URL(q.url());
    if (u.origin === origin && u.pathname.startsWith("/api/") && !["GET", "HEAD", "OPTIONS"].includes(q.method()))
      writes.push(`${q.method()} ${u.pathname}`);
  });
  page.on("response", (r) => {
    const u = new URL(r.url());
    if (u.origin === origin && u.pathname.startsWith("/api/")) { api.push(`${r.request().method()} ${u.pathname} ${r.status()}`); return; }
    if (r.status() < 400) return;
    const s = `${r.status()} ${u.host}${u.pathname}`;
    if (unregistered && r.status() === 403 && u.host === "accounts.google.com" && u.pathname === "/gsi/button") known.push(s);
    else bad.push(s);
  });
  page.on("requestfailed", (r) => {
    const u = new URL(r.url());
    const s = `FAILED ${u.host}${u.pathname} ${r.failure()?.errorText}`;
    // 화면을 떠날 때 끊기는 Google 요청(모든 원본)
    if (GOOGLE_HOST.test(u.host) && r.failure()?.errorText === "net::ERR_ABORTED") known.push(s);
    else bad.push(s);
  });
  page.on("console", (m) => {
    if (m.type() !== "error") return;
    const t = m.text().slice(0, 200);
    let at = "";
    try { const lu = new URL(m.location()?.url ?? ""); at = lu.host + lu.pathname; } catch { /* 위치 없음 */ }
    // 미등록 원본: GSI 가 적는 오류 한 줄 + 그 403(gsi/button)을 Chrome 이 적는 "Failed to load resource" 한 줄
    if (unregistered && t.startsWith("[GSI_LOGGER]: The given origin is not allowed for the given client ID.")) known.push("console " + t);
    else if (unregistered && at === "accounts.google.com/gsi/button" && t.startsWith("Failed to load resource: the server responded with a status of 403")) known.push(`console 403 @${at}`);
    else cons.push(at ? `${t} @${at}` : t);
  });
  page.on("pageerror", (e) => cons.push("pageerror " + String(e).slice(0, 200)));
  return { api, writes, bad, cons, known };
}

function report(tag, w, { writesAllowed = 0 } = {}) {
  log(`${tag} /api 호출`, [...new Set(w.api)]);
  const apiBad = w.api.filter((a) => !/ 2\d\d$/.test(a));
  check(`${tag} /api 모두 2xx`, apiBad.length === 0, apiBad);
  const extra = w.writes.filter((x) => x !== ALLOWED_WRITE);
  check(`${tag} 쓰기 호출 = 데모 로그인 ${writesAllowed}번뿐`, extra.length === 0 && w.writes.length === writesAllowed, w.writes);
  check(`${tag} 실패 요청 0`, w.bad.length === 0, w.bad);
  check(`${tag} 콘솔 오류 0`, w.cons.length === 0, w.cons);
  log(`${tag} 알려진 Google 항목(실패 아님)`, [...new Set(w.known)]);
}

async function overflow(page) {
  return page.evaluate(() => ({ scrollW: document.documentElement.scrollWidth, innerW: window.innerWidth }));
}

// 투자자 앱 열기: 이동 → 스플래시가 붙었다가 떨어질 때까지 → networkidle. 스플래시가 20초 안에 안 걷히면 gone=null.
async function openApp(page, nav) {
  const t0 = Date.now();
  const res = await nav();
  let seen = true;
  try { await page.waitForSelector(SPLASH, { state: "attached", timeout: 5000 }); } catch { seen = false; }
  let gone = null;
  try { await page.waitForSelector(SPLASH, { state: "detached", timeout: 20000 }); gone = Date.now() - t0; } catch { /* 아래 check 가 잡는다 */ }
  // 로그인 화면은 Google 스크립트가 계속 통신해 networkidle 이 안 올 수 있다 — 8초까지만 기다린다
  await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
  return { status: res?.status() ?? 0, seen, gone };
}

const here = (page) => { const u = new URL(page.url()); return u.pathname + u.search; };
const bodyText = async (page) => (await page.locator("body").innerText()).replace(/\s+/g, " ");
const shot = (name) => `${OUT}/${name.replace(/[^\w.-]+/g, "_")}.png`;

const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined });
try {
  // ── 1. 투자자 앱 — 로그아웃 상태, 모바일(iPhone 13 · Pixel 7)
  const WEB_PATHS = [
    ["/events/WAVE-27", "/events/WAVE-27"],   // 공개(공유 유입)
    ["/", "/login"],
    ["/wallet", "/login?next=%2Fwallet"],
    ["/portfolio", "/login?next=%2Fportfolio"],
  ];
  for (const dev of ["iPhone 13", "Pixel 7"]) {
    const ctx = await browser.newContext({ ...devices[dev] });
    const page = await ctx.newPage();
    const w = watch(page, WEB);
    for (const [path, want] of WEB_PATHS) {
      const a = await openApp(page, () => page.goto(WEB + path, { waitUntil: "domcontentloaded" }));
      const at1 = here(page);
      const b = await openApp(page, () => page.reload({ waitUntil: "domcontentloaded" }));
      const at2 = here(page);
      const ov = await overflow(page);
      const txt = await bodyText(page);
      const tag = `web[${dev}] ${path}`;
      log(`${tag} 첫 로드/새로고침`, `${a.status}/${b.status} 스플래시 ${a.seen ? "보임" : "못 봄"}→${a.gone ?? "안 걷힘"}ms/${b.seen ? "보임" : "못 봄"}→${b.gone ?? "안 걷힘"}ms 주소 ${at1} · ${at2} 가로 ${ov.scrollW}/${ov.innerW} 글자 ${txt.length}`);
      check(`${tag} 문서 200`, a.status === 200 && b.status === 200, `${a.status}/${b.status}`);
      check(`${tag} 스플래시 보였다 걷힘`, a.seen && b.seen && a.gone !== null && b.gone !== null, `${a.seen}/${a.gone} ${b.seen}/${b.gone}`);
      check(`${tag} → ${want}`, at1 === want && at2 === want, `${at1} · ${at2}`);
      if (want.startsWith("/login")) check(`${tag} 로그인 화면`, txt.includes(LOGIN_TITLE), txt.slice(0, 80));
      else { check(`${tag} 화면 내용`, txt.length > 100 && !txt.includes(LOGIN_TITLE), `글자 ${txt.length}`); log(`${tag} 화면 일부`, txt.slice(0, 160)); }
      check(`${tag} 가로넘침 없음`, ov.scrollW <= ov.innerW, `${ov.scrollW}>${ov.innerW}`);
      await page.screenshot({ path: shot(`web-${dev}${path === "/" ? "_root" : path}`) });
    }
    report(`web[${dev}]`, w, { writesAllowed: 0 });
    await ctx.close();
  }

  // ── 2. 투자자 앱 — 로그인 뒤 깊은 주소: /wallet → /login?next=%2Fwallet → 데모 투자자 A → /wallet → 새로고침 → /wallet 유지
  {
    const ctx = await browser.newContext({ ...devices["iPhone 13"] });
    const page = await ctx.newPage();
    const w = watch(page, WEB);
    const tag = "web[iPhone 13] 로그인 뒤";
    const a = await openApp(page, () => page.goto(WEB + "/wallet", { waitUntil: "domcontentloaded" }));
    check(`${tag} 시작 /wallet → /login?next=%2Fwallet`, here(page) === "/login?next=%2Fwallet", `${a.status} ${here(page)}`);
    const card = page.getByRole("button", { name: /데모 투자자 A/ });
    let ok = false;
    try {
      await card.waitFor({ timeout: 15000 });
      await card.click();
      await page.waitForURL((u) => u.pathname === "/wallet", { timeout: 20000 });
      await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
      ok = true;
    } catch (e) { log(`${tag} 로그인 오류`, String(e).slice(0, 200)); }
    check(`${tag} 데모 투자자 A 로그인 → /wallet`, ok && here(page) === "/wallet", here(page));
    await page.screenshot({ path: shot("web-login-after") });
    const b = await openApp(page, () => page.reload({ waitUntil: "domcontentloaded" }));
    const txt = await bodyText(page);
    const ov = await overflow(page);
    log(`${tag} /wallet 새로고침`, `${b.status} 스플래시 ${b.seen ? "보임" : "못 봄"}→${b.gone ?? "안 걷힘"}ms 주소 ${here(page)} 글자 ${txt.length}`);
    check(`${tag} /wallet 새로고침 → 스플래시 뒤 /wallet 유지`, b.status === 200 && b.seen && b.gone !== null && here(page) === "/wallet" && !txt.includes(LOGIN_TITLE), `${b.status} ${here(page)}`);
    check(`${tag} /wallet 가로넘침 없음`, ov.scrollW <= ov.innerW, `${ov.scrollW}>${ov.innerW}`);
    log(`${tag} /wallet 화면 일부`, txt.slice(0, 160));
    await page.screenshot({ path: shot("web-login-wallet-reload") });
    report(tag, w, { writesAllowed: 1 });
    await ctx.close();
  }

  // ── 3. 투자자 앱 — manifest · 아이콘(이미지에 구운 nginx 가 내보내는 머리)
  {
    const ctx = await browser.newContext({ ...devices["Pixel 7"] });
    const page = await ctx.newPage();
    const res = await page.request.get(WEB + "/manifest.webmanifest");
    const ct = res.headers()["content-type"] ?? "";
    let m = null;
    try { m = await res.json(); } catch { /* 아래 check */ }
    log("web /manifest.webmanifest", `${res.status()} ${ct} name=${m?.name} icons=${m?.icons?.length}`);
    check("web /manifest.webmanifest 200 · JSON", res.status() === 200 && Boolean(m?.name), `${res.status()} ${ct}`);
    if (/^application\/manifest\+json\b/.test(ct)) check("web manifest Content-Type application/manifest+json", true);
    else if (MANIFEST_MIME === "warn") warn("web manifest Content-Type", `${ct} (application/manifest+json 아님 — MANIFEST_MIME=warn)`);
    else check("web manifest Content-Type application/manifest+json", false, ct);
    const icons = [...new Set([...(m?.icons ?? []).map((i) => i.src), "/icons/apple-touch-icon.png", "/icons/icon.svg"])];
    for (const src of icons) {
      const r = await page.request.get(new URL(src, WEB).href);
      const ict = r.headers()["content-type"] ?? "";
      check(`web ${src} 200 · image/*`, r.status() === 200 && ict.startsWith("image/"), `${r.status()} ${ict}`);
    }
    // Chrome 이 manifest 를 실제로 읽는가(CDP Page.getAppManifest)
    await openApp(page, () => page.goto(WEB + "/events/WAVE-27", { waitUntil: "domcontentloaded" }));
    try {
      const cdp = await ctx.newCDPSession(page);
      const am = await cdp.send("Page.getAppManifest");
      log("web Chrome manifest 해석", `url=${am.url ? new URL(am.url).pathname : "-"} 오류 ${JSON.stringify(am.errors)}`);
      check("web Chrome manifest 해석 오류 0", Boolean(am.url) && am.errors.length === 0, am.errors);
      const ie = await cdp.send("Page.getInstallabilityErrors").catch(() => null);
      if (ie) log("web Chrome 설치 가능성(기록만)", ie.installabilityErrors.map((x) => x.errorId));
    } catch (e) { check("web Chrome manifest 해석", false, String(e).slice(0, 200)); }
    await ctx.close();
  }

  // ── 4. 백오피스 — 깊은 주소(로그인 전) → 로그인(미리 채운 데모 계정) → 같은 화면 → 새로고침
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    const w = watch(page, ADM);
    let r = await page.goto(ADM + "/issue/score", { waitUntil: "networkidle" });
    log("admin /issue/score (로그인 전)", `${r.status()} → ${new URL(page.url()).pathname}`);
    check("admin /issue/score(로그인 전) → /login", r.status() === 200 && new URL(page.url()).pathname === "/login", `${r.status()} ${page.url()}`);
    await page.screenshot({ path: `${OUT}/admin-login.png` });
    let ok = false;
    try {
      await page.getByRole("button", { name: "로그인" }).click();
      await page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 20000 });
      await page.waitForLoadState("networkidle");
      ok = true;
    } catch (e) { log("admin 로그인 오류", String(e).slice(0, 200)); }
    log("admin 로그인 뒤", new URL(page.url()).pathname);
    check("admin 로그인 → /issue/score", ok && new URL(page.url()).pathname === "/issue/score", page.url());
    await page.screenshot({ path: `${OUT}/admin-after-login.png` });
    for (const path of ["/issue/score", "/operate/settlement", "/issue/launch"]) {
      r = await page.goto(ADM + path, { waitUntil: "networkidle" });
      const r2 = await page.reload({ waitUntil: "networkidle" });
      const txt = (await page.locator("main, body").first().innerText()).replace(/\s+/g, " ");
      const login = /백오피스 로그인/.test(txt);
      log(`admin ${path} 이동/새로고침`, `${r.status()}/${r2.status()} url=${new URL(page.url()).pathname} 로그인화면=${login} 글자=${txt.length}`);
      check(`admin ${path} 이동/새로고침 200 · 주소 유지 · 로그인 유지`, r.status() === 200 && r2.status() === 200 && new URL(page.url()).pathname === path && !login, `${r.status()}/${r2.status()} ${page.url()}`);
      await page.screenshot({ path: `${OUT}/admin${path.replace(/\//g, "_")}.png` });
    }
    report("admin", w, { writesAllowed: 1 });
    // 백오피스 모바일 폭도 한 번(가로넘침 — 기록만. 2026-12-06 기준 개발 서버도 665px 로 같음, 실패로 세지 않음)
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(ADM + "/issue/score", { waitUntil: "networkidle" });
    const ov = await overflow(page);
    log("admin 390px /issue/score 가로넘침(기록만)", ov.scrollW > ov.innerW ? `있음 ${ov.scrollW}>${ov.innerW}` : "없음");
    await page.screenshot({ path: `${OUT}/admin-390-score.png` });
    await ctx.close();
  }
} catch (e) {
  check("시험 진행", false, String(e).slice(0, 300));
} finally {
  await browser.close();
  fs.writeFileSync(`${OUT}/results.json`, JSON.stringify({ total, passed, failures, warnings, results }, null, 1));
}
const tail = warnings.length ? ` · 주의 ${warnings.length}건` : "";
console.log(failures.length ? `실패 ${failures.length}건 (${passed}/${total} 통과)${tail}` : `전부 통과 (${passed}/${total})${tail}`);
process.exitCode = failures.length ? 1 : 0;
