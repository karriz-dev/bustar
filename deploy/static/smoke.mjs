// BUSTAR 빌드본 화면 시험 — smoke.sh 가 Playwright 컨테이너 안에서 부른다(직접 부르지 않음).
// 투자자 앱(iPhone 13 · Pixel 7): 앱을 열면 스플래시(D-32) → 로그인 안 됐으면 /login?next=<원래 주소>. 판정은 스플래시 층이
//   사라진 뒤에 한다. 공개 주소(/events/:code)는 그대로. 로그인 뒤(데모 투자자 A): /wallet 새로고침 유지 → /portfolio(GET /me/portfolio)
//   → /notifications(안 읽은 알림이 있으면 "열면 모두 읽음" 쓰기가 생기므로 건너뛰고 주의).
// 백오피스: 깊은 주소(로그인 전) → 로그인(미리 채운 데모 계정) → 깊은 주소 새로고침 → 신고서 인쇄 화면(/issue/filing/print, 콘솔 셸 밖).
// 그 밖: /manifest.webmanifest · 아이콘 · 파비콘 · og-image(두 앱), U+2212 Pretendard woff2(/assets), /api 호출 상태, 실패 요청 · 콘솔 오류.
// 실시간 스트림(GET /api/v1/me/stream · /api/v1/admin/stream, D-33): 로그인 뒤에는 늘 열려 있어 networkidle 이 오지 않는다 →
//   로그인 뒤 단계는 domcontentloaded + 화면 요소 + "같은 출처 요청이 스트림 말고 0개인 채 0.5초"(settle)로 기다린다.
//   화면 이동 · 새로고침으로 끊기는 스트림(ERR_ABORTED)은 실패로 세지 않는다. 스트림 응답 200 · text/event-stream 은 구간마다 한 번 확인.
//   429 STREAM_LIMIT(계정당 동시 연결 한도 — 끊긴 연결을 서버가 다음 ping 쓰기 때 알아차려 잦은 새로고침에서 날 수 있음)는 주의로 적는다.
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
// Google 로그인 iframe(accounts.google.com)이 제 report-only CSP(frame-ancestors 'self')를 어겼다고 콘솔에 적고 Google 수집처로
// 보고를 보내는 일(모든 원본, 가끔 — 2026-12-07 외부 smoke 에서 처음 봄). report-only 라 막는 것은 없음 → 알려진 항목.
const GOOGLE_CSP_REPORT_HOST = "csp.withgoogle.com";
const GOOGLE_CSP_FRAMING = "Framing 'https://accounts.google.com/' violates the following report-only Content Security Policy directive";
// 스플래시 층(SplashScreen — 클래스에 z-(--bx-z-splash))
const SPLASH = '[class*="bx-z-splash"]';
const LOGIN_TITLE = "BUSTAR 투자자 로그인";
// 상태를 바꿔도 되는 호출(데모 로그인)
const ALLOWED_WRITE = "POST /api/v1/auth/login";
// 실시간 스트림(로그인 뒤 계속 열림)
const STREAM = /^\/api\/v1\/(me|admin)\/stream$/;
// 콘솔 셸(로그인 뒤 화면)의 사이드바 — Sidebar label
const ADMIN_NAV = { name: "백오피스 메뉴" };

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
// w.expect: 이 구간에서 예상한 /api 실패 응답(예: 신고서 판이 없는 종목의 GET …/filing 404) — 맞으면 expected 로 따로 적는다.
function watch(page, base) {
  const origin = new URL(base).origin;
  const unregistered = !GOOGLE_REGISTERED.includes(origin);
  const w = { api: [], writes: [], bad: [], cons: [], known: [], expected: [], expect: [],
    streams: [], streamAborts: 0, stream429: [], inflight: new Set(), unread: null };
  const expectHit = (line) => w.expect.find((e) => e.api.test(line));
  page.on("request", (q) => {
    const u = new URL(q.url());
    if (u.origin !== origin) return;
    if (u.pathname.startsWith("/api/") && !["GET", "HEAD", "OPTIONS"].includes(q.method()))
      w.writes.push(`${q.method()} ${u.pathname}`);
    if (!STREAM.test(u.pathname)) w.inflight.add(q);
  });
  page.on("requestfinished", (q) => w.inflight.delete(q));
  page.on("response", (r) => {
    const u = new URL(r.url());
    if (u.origin === origin && STREAM.test(u.pathname)) {
      const ct = r.headers()["content-type"] ?? "";
      w.streams.push(`${r.request().method()} ${u.pathname} ${r.status()} ${ct}`);
      if (r.status() === 429) w.stream429.push(`${u.pathname} 429`);
      return;
    }
    if (u.origin === origin && u.pathname.startsWith("/api/")) {
      const line = `${r.request().method()} ${u.pathname} ${r.status()}`;
      const e = r.status() >= 300 ? expectHit(line) : null;
      if (e) w.expected.push(`${line} (${e.why})`);
      else w.api.push(line);
      // 종의 안 읽은 수(GET /me/notifications?limit=1 → { unread }) — /notifications 를 열기 전에 본다
      if (u.pathname === "/api/v1/me/notifications" && r.status() === 200)
        r.json().then((j) => { if (typeof j?.unread === "number") w.unread = j.unread; }).catch(() => {});
      return;
    }
    if (r.status() < 400) return;
    const s = `${r.status()} ${u.host}${u.pathname}`;
    if (unregistered && r.status() === 403 && u.host === "accounts.google.com" && u.pathname === "/gsi/button") w.known.push(s);
    else if (u.host === GOOGLE_CSP_REPORT_HOST) w.known.push(s);
    else w.bad.push(s);
  });
  page.on("requestfailed", (r) => {
    w.inflight.delete(r);
    const u = new URL(r.url());
    const err = r.failure()?.errorText;
    const s = `FAILED ${u.host}${u.pathname} ${err}`;
    // 화면 이동 · 새로고침 때 끊기는 실시간 스트림
    if (u.origin === origin && STREAM.test(u.pathname) && err === "net::ERR_ABORTED") w.streamAborts++;
    // 화면을 떠날 때 끊기는 Google 요청(모든 원본)
    else if (GOOGLE_HOST.test(u.host) && err === "net::ERR_ABORTED") w.known.push(s);
    // Google CSP 위반 보고 전송(위 GOOGLE_CSP_FRAMING) — Chrome 이 ORB 로 막기도 함
    else if (u.host === GOOGLE_CSP_REPORT_HOST) w.known.push(s);
    else w.bad.push(s);
  });
  page.on("console", (m) => {
    if (m.type() !== "error") return;
    const t = m.text().slice(0, 200);
    let at = "";
    let atPath = "";
    try { const lu = new URL(m.location()?.url ?? ""); at = lu.host + lu.pathname; atPath = lu.pathname; } catch { /* 위치 없음 */ }
    const failedLoad = /^Failed to load resource: the server responded with a status of (\d+)/.exec(t);
    // 미등록 원본: GSI 가 적는 오류 한 줄 + 그 403(gsi/button)을 Chrome 이 적는 "Failed to load resource" 한 줄
    if (unregistered && t.startsWith("[GSI_LOGGER]: The given origin is not allowed for the given client ID.")) w.known.push("console " + t);
    else if (unregistered && at === "accounts.google.com/gsi/button" && failedLoad?.[1] === "403") w.known.push(`console 403 @${at}`);
    else if (t.startsWith(GOOGLE_CSP_FRAMING)) w.known.push("console " + t.slice(0, 120));
    // 스트림 429(한도)를 Chrome 이 적는 줄 — 응답 쪽에서 주의로 센다
    else if (STREAM.test(atPath) && failedLoad?.[1] === "429") w.stream429.push(`console 429 @${atPath}`);
    // 예상한 /api 실패를 Chrome 이 적는 줄
    else if (failedLoad && w.expect.some((e) => e.at.test(atPath) && e.status === Number(failedLoad[1]))) w.expected.push(`console ${failedLoad[1]} @${atPath}`);
    else w.cons.push(at ? `${t} @${at}` : t);
  });
  page.on("pageerror", (e) => w.cons.push("pageerror " + String(e).slice(0, 200)));
  return w;
}

// networkidle 대신: 같은 출처 요청(스트림 빼고)이 0개인 채 quietMs 가 지나면 끝. timeout 안에 안 되면 null(기다린 뒤 판정은 화면 check 가).
async function settle(page, w, { quietMs = 500, timeout = 15000 } = {}) {
  const t0 = Date.now();
  let since = w.inflight.size === 0 ? Date.now() : null;
  while (Date.now() - t0 < timeout) {
    if (w.inflight.size === 0) {
      since ??= Date.now();
      if (Date.now() - since >= quietMs) return Date.now() - t0;
    } else since = null;
    await page.waitForTimeout(100);
  }
  log("  settle 시간 넘음 — 남은 요청", [...w.inflight].map((q) => new URL(q.url()).pathname).slice(0, 5));
  return null;
}

const count = (xs) => Object.entries(xs.reduce((m, x) => ((m[x] = (m[x] ?? 0) + 1), m), {})).map(([k, n]) => (n > 1 ? `${k} ×${n}` : k));

// stream: 이 구간에서 열려야 하는 스트림 경로(없으면 스트림 요청이 없어야 함 — 로그아웃 화면)
function report(tag, w, { writesAllowed = 0, stream = null } = {}) {
  log(`${tag} /api 호출`, [...new Set(w.api)]);
  const apiBad = w.api.filter((a) => !/ 2\d\d$/.test(a));
  check(`${tag} /api 모두 2xx`, apiBad.length === 0, apiBad);
  if (w.expected.length) log(`${tag} 예상한 응답(실패 아님)`, [...new Set(w.expected)]);
  const extra = w.writes.filter((x) => x !== ALLOWED_WRITE);
  check(`${tag} 쓰기 호출 = 데모 로그인 ${writesAllowed}번뿐`, extra.length === 0 && w.writes.length === writesAllowed, w.writes);
  check(`${tag} 실패 요청 0`, w.bad.length === 0, w.bad);
  check(`${tag} 콘솔 오류 0`, w.cons.length === 0, w.cons);
  log(`${tag} 알려진 Google 항목(실패 아님)`, [...new Set(w.known)]);
  if (!stream) {
    check(`${tag} 스트림 요청 없음(로그아웃)`, w.streams.length === 0, w.streams);
    return;
  }
  log(`${tag} 스트림 응답 · 화면 이동으로 끊김(실패 아님)`, { 응답: count(w.streams), 끊김: w.streamAborts });
  const ok = w.streams.filter((x) => x.startsWith(`GET ${stream} 200 text/event-stream`));
  check(`${tag} 스트림 ${stream} 200 · text/event-stream`, ok.length > 0, w.streams);
  const odd = w.streams.filter((x) => !/ (200|429) /.test(x) || !x.startsWith(`GET ${stream} `));
  check(`${tag} 스트림 응답 200(429 한도는 주의)`, odd.length === 0, odd);
  const n429 = w.stream429.filter((x) => !x.startsWith("console")).length;
  if (w.stream429.length) warn(`${tag} 스트림 429 STREAM_LIMIT`, `응답 ${n429}번 · 콘솔 ${w.stream429.length - n429}줄 — 계정당 동시 연결 한도(백엔드), 잦은 새로고침 때. 앱은 1분 뒤 다시 붙음`);
}

async function overflow(page) {
  return page.evaluate(() => ({ scrollW: document.documentElement.scrollWidth, innerW: window.innerWidth }));
}

// 투자자 앱 열기: 이동 → 스플래시가 붙었다가 떨어질 때까지 → (로그아웃) networkidle 8초까지 · (로그인 뒤, w 를 주면) settle.
// 스플래시가 20초 안에 안 걷히면 gone=null.
async function openApp(page, nav, w = null) {
  const t0 = Date.now();
  const res = await nav();
  let seen = true;
  try { await page.waitForSelector(SPLASH, { state: "attached", timeout: 5000 }); } catch { seen = false; }
  let gone = null;
  try { await page.waitForSelector(SPLASH, { state: "detached", timeout: 20000 }); gone = Date.now() - t0; } catch { /* 아래 check 가 잡는다 */ }
  // 로그인 화면은 Google 스크립트가 계속 통신해 networkidle 이 안 올 수 있다 — 8초까지만 기다린다.
  // 로그인 뒤에는 실시간 스트림이 늘 열려 있어 networkidle 이 오지 않는다 → 스트림을 뺀 같은 출처 요청으로 판정(settle).
  if (w) await settle(page, w);
  else await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
  return { status: res?.status() ?? 0, seen, gone };
}

const here = (page) => { const u = new URL(page.url()); return u.pathname + u.search; };
const bodyText = async (page) => (await page.locator("body").innerText()).replace(/\s+/g, " ");
const shot = (name) => `${OUT}/${name.replace(/[^\w.-]+/g, "_")}.png`;

const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined });
try {
  // ── 1. 투자자 앱 — 로그아웃 상태, 모바일(iPhone 13 · Pixel 7)
  const WEB_PATHS = [
    ["/events/BRF-27", "/events/BRF-27"],   // 공개(공유 유입)
    ["/", "/login"],
    ["/wallet", "/login?next=%2Fwallet"],
    ["/portfolio", "/login?next=%2Fportfolio"],
    ["/notifications", "/login?next=%2Fnotifications"],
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
    report(`web[${dev}]`, w, { writesAllowed: 0, stream: null });
    await ctx.close();
  }

  // ── 2. 투자자 앱 — 로그인 뒤: /wallet → /login?next=%2Fwallet → 데모 투자자 A → /wallet → 새로고침 → /wallet 유지
  //       → /portfolio(GET /me/portfolio) → /notifications. 실시간 스트림 GET /me/stream 은 스플래시 뒤 열린다.
  {
    const ctx = await browser.newContext({ ...devices["iPhone 13"] });
    const page = await ctx.newPage();
    const w = watch(page, WEB);
    // 안전장치: 알림 "모두 읽음" 쓰기는 서버에 닿지 않게(데모 상태 그대로). 일어나면 쓰기 check 가 실패로 잡는다.
    await page.route("**/api/v1/me/notifications/read", (r) => r.abort());
    const tag = "web[iPhone 13] 로그인 뒤";
    const a = await openApp(page, () => page.goto(WEB + "/wallet", { waitUntil: "domcontentloaded" }));
    check(`${tag} 시작 /wallet → /login?next=%2Fwallet`, here(page) === "/login?next=%2Fwallet", `${a.status} ${here(page)}`);
    // 로그인 화면(12-07 다시 그림): "데모 계정으로 둘러보기" → 하단 시트 → 데모 투자자 A
    const sheetOpen = page.getByRole("button", { name: "데모 계정으로 둘러보기" });
    const card = page.getByRole("button", { name: /데모 투자자 A/ });
    let ok = false;
    try {
      await sheetOpen.waitFor({ timeout: 15000 });
      await sheetOpen.click();
      await card.waitFor({ timeout: 15000 });
      await card.click();
      await page.waitForURL((u) => u.pathname === "/wallet", { timeout: 20000 });
      await settle(page, w);
      ok = true;
    } catch (e) { log(`${tag} 로그인 오류`, String(e).slice(0, 200)); }
    check(`${tag} 데모 투자자 A 로그인 → /wallet`, ok && here(page) === "/wallet", here(page));
    await page.screenshot({ path: shot("web-login-after") });
    const b = await openApp(page, () => page.reload({ waitUntil: "domcontentloaded" }), w);
    const txt = await bodyText(page);
    const ov = await overflow(page);
    log(`${tag} /wallet 새로고침`, `${b.status} 스플래시 ${b.seen ? "보임" : "못 봄"}→${b.gone ?? "안 걷힘"}ms 주소 ${here(page)} 글자 ${txt.length}`);
    check(`${tag} /wallet 새로고침 → 스플래시 뒤 /wallet 유지`, b.status === 200 && b.seen && b.gone !== null && here(page) === "/wallet" && !txt.includes(LOGIN_TITLE), `${b.status} ${here(page)}`);
    check(`${tag} /wallet 가로넘침 없음`, ov.scrollW <= ov.innerW, `${ov.scrollW}>${ov.innerW}`);
    log(`${tag} /wallet 화면 일부`, txt.slice(0, 160));
    await page.screenshot({ path: shot("web-login-wallet-reload") });

    // 내 투자(D-35) — 깊은 주소로 열기: 스플래시 → 로그인 유지 → GET /me/portfolio
    {
      const c = await openApp(page, () => page.goto(WEB + "/portfolio", { waitUntil: "domcontentloaded" }), w);
      const t = await bodyText(page);
      const o = await overflow(page);
      const pf = w.api.filter((x) => x.startsWith("GET /api/v1/me/portfolio "));
      log(`${tag} /portfolio`, `${c.status} 스플래시 →${c.gone ?? "안 걷힘"}ms 주소 ${here(page)} 글자 ${t.length} ${[...new Set(pf)].join(" ")}`);
      check(`${tag} /portfolio 깊은 주소 → 로그인 유지`, c.status === 200 && c.gone !== null && here(page) === "/portfolio" && !t.includes(LOGIN_TITLE), `${c.status} ${here(page)}`);
      check(`${tag} /portfolio GET /me/portfolio 200 · 화면`, pf.some((x) => x.endsWith(" 200")) && t.includes("내 투자") && !t.includes("내 계좌를 불러오지 못했습니다"), `${pf.join(",") || "호출 없음"} 글자 ${t.length}`);
      check(`${tag} /portfolio 가로넘침 없음`, o.scrollW <= o.innerW, `${o.scrollW}>${o.innerW}`);
      log(`${tag} /portfolio 화면 일부`, t.slice(0, 160));
      await page.screenshot({ path: shot("web-login-portfolio") });
    }

    // 알림(D-33) — 열면 "모두 읽음"(POST /me/notifications/read)이 생길 수 있어 안 읽은 수가 0 일 때만 연다
    if (w.unread === null) await page.waitForTimeout(1000);
    if (w.unread === 0) {
      const c = await openApp(page, () => page.goto(WEB + "/notifications", { waitUntil: "domcontentloaded" }), w);
      const t = await bodyText(page);
      const o = await overflow(page);
      log(`${tag} /notifications`, `${c.status} 스플래시 →${c.gone ?? "안 걷힘"}ms 주소 ${here(page)} 글자 ${t.length} ${[...new Set(w.api.filter((x) => x.includes("/me/notifications")))].join(" ")}`);
      check(`${tag} /notifications 깊은 주소 → 로그인 유지 · 알림 화면`, c.status === 200 && c.gone !== null && here(page) === "/notifications" && !t.includes(LOGIN_TITLE) && t.includes("알림") && !t.includes("알림을 불러오지 못했습니다"), `${c.status} ${here(page)} ${t.slice(0, 60)}`);
      check(`${tag} /notifications 가로넘침 없음`, o.scrollW <= o.innerW, `${o.scrollW}>${o.innerW}`);
      log(`${tag} /notifications 화면 일부`, t.slice(0, 160));
      await page.screenshot({ path: shot("web-login-notifications") });
    } else {
      warn(`${tag} /notifications`, `건너뜀 — 안 읽은 알림 ${w.unread ?? "모름"}(열면 모두 읽음 쓰기가 생김)`);
    }
    report(tag, w, { writesAllowed: 1, stream: "/api/v1/me/stream" });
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
    // 정식 로고(design.md 7.5 · 11장) — 두 앱 public 의 같은 이름 파일. 예전 /icons/icon.svg 는 지웠다
    const BRAND = ["/favicon.ico", "/icons/favicon-32.png", "/icons/favicon-48.png", "/icons/apple-touch-icon.png", "/og-image.png"];
    const icons = [...new Set([...(m?.icons ?? []).map((i) => i.src), ...BRAND])];
    for (const src of icons) {
      const r = await page.request.get(new URL(src, WEB).href);
      const ict = r.headers()["content-type"] ?? "";
      check(`web ${src} 200 · image/*`, r.status() === 200 && ict.startsWith("image/"), `${r.status()} ${ict}`);
    }
    check("web manifest 아이콘 192 · 512 any maskable", ["192x192", "512x512"].every((sz) => (m?.icons ?? []).some((i) => i.sizes === sz && /\bmaskable\b/.test(i.purpose ?? "") && /\bany\b/.test(i.purpose ?? ""))), JSON.stringify(m?.icons ?? []));
    for (const src of BRAND) {
      const r = await page.request.get(new URL(src, ADM).href);
      const ict = r.headers()["content-type"] ?? "";
      check(`admin ${src} 200 · image/*`, r.status() === 200 && ict.startsWith("image/"), `${r.status()} ${ict}`);
    }
    // 행사 이미지(덱 v7 · D-37) — 웹은 public/media, 콘솔은 vite 공용 경로(sharedMedia)로 같은 파일을 dist 에 싣는다
    for (const [app, base] of [["web", WEB], ["admin", ADM]]) {
      const r = await page.request.get(base + "/media/events/brf-27/hero.jpg");
      const ict = r.headers()["content-type"] ?? "";
      check(`${app} /media/events/brf-27/hero.jpg 200 · image/*`, r.status() === 200 && ict.startsWith("image/"), `${r.status()} ${ict}`);
    }
    // Chrome 이 manifest 를 실제로 읽는가(CDP Page.getAppManifest)
    await openApp(page, () => page.goto(WEB + "/events/BRF-27", { waitUntil: "domcontentloaded" }));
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

  // ── 3-1. U+2212 Pretendard woff2(@bustar/ui fonts.css, 굵기 4개) — 두 앱의 CSS 가 가리키는 /assets 파일이 200 · font/woff2 · 긴 캐시
  {
    const ctx = await browser.newContext();
    for (const [app, base] of [["web", WEB], ["admin", ADM]]) {
      const html = await (await ctx.request.get(base + "/")).text();
      const css = [...html.matchAll(/<link[^>]+rel="stylesheet"[^>]+href="([^"]+\.css)"/g)].map((m) => new URL(m[1], base + "/").href);
      const fonts = new Set();
      for (const c of css) {
        const body = await (await ctx.request.get(c)).text();
        for (const m of body.matchAll(/url\(\s*["']?([^"')]*Pretendard-(?:Regular|Medium|SemiBold|Bold)\.subset[^"')]*\.woff2)["']?\s*\)/g)) fonts.add(new URL(m[1], c).href);
      }
      log(`${app} U+2212 Pretendard woff2`, [...fonts].map((f) => new URL(f).pathname));
      check(`${app} CSS 가 U+2212 Pretendard woff2 4개를 가리킴`, fonts.size === 4, `${fonts.size}개 (css ${css.length})`);
      for (const f of fonts) {
        const r = await ctx.request.get(f);
        const h = r.headers();
        check(`${app} ${new URL(f).pathname.replace(/-[\w-]{8}\.woff2$/, "-*.woff2")} 200 · font/woff2 · immutable`, r.status() === 200 && (h["content-type"] ?? "").startsWith("font/woff2") && /immutable/.test(h["cache-control"] ?? ""), `${r.status()} ${h["content-type"]} ${h["cache-control"]}`);
      }
    }
    await ctx.close();
  }

  // ── 4. 백오피스 — 깊은 주소(로그인 전) → 로그인(미리 채운 데모 계정) → 같은 화면 → 새로고침 → 신고서 인쇄 화면
  //       로그인 뒤에는 콘솔 셸이 GET /admin/stream 을 계속 열어 둔다 → domcontentloaded + 사이드바 + settle.
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    const w = watch(page, ADM);
    const nav = page.getByRole("navigation", ADMIN_NAV);
    // 로그인 뒤 콘솔 화면이 섰나: 사이드바 + 스트림 뺀 요청 끝
    const shell = async () => { await nav.waitFor({ timeout: 20000 }); await settle(page, w); };
    let r = await page.goto(ADM + "/issue/score", { waitUntil: "networkidle" });   // 로그인 전 — 스트림 없음
    log("admin /issue/score (로그인 전)", `${r.status()} → ${new URL(page.url()).pathname}`);
    check("admin /issue/score(로그인 전) → /login", r.status() === 200 && new URL(page.url()).pathname === "/login", `${r.status()} ${page.url()}`);
    await page.screenshot({ path: `${OUT}/admin-login.png` });
    let ok = false;
    try {
      await page.getByRole("button", { name: "로그인" }).click();
      await page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 20000 });
      await shell();
      ok = true;
    } catch (e) { log("admin 로그인 오류", String(e).slice(0, 200)); }
    log("admin 로그인 뒤", new URL(page.url()).pathname);
    check("admin 로그인 → /issue/score", ok && new URL(page.url()).pathname === "/issue/score", page.url());
    await page.screenshot({ path: `${OUT}/admin-after-login.png` });
    // /trust/ledger(D-49 신탁 원장 — GET /events/{id}/trust, 백엔드 §0.15 가 함께 배포돼 있어야 200)
    for (const path of ["/issue/score", "/operate/settlement", "/issue/launch", "/trust/ledger"]) {
      let r2 = null;
      let err = "";
      try {
        r = await page.goto(ADM + path, { waitUntil: "domcontentloaded" });
        await shell();
        r2 = await page.reload({ waitUntil: "domcontentloaded" });
        await shell();
      } catch (e) { err = String(e).slice(0, 160); }
      const txt = (await page.locator("main, body").first().innerText()).replace(/\s+/g, " ");
      const login = /백오피스 로그인/.test(txt);
      log(`admin ${path} 이동/새로고침`, `${r?.status()}/${r2?.status()} url=${new URL(page.url()).pathname} 로그인화면=${login} 글자=${txt.length}${err ? " 오류 " + err : ""}`);
      check(`admin ${path} 이동/새로고침 200 · 주소 유지 · 로그인 유지`, !err && r?.status() === 200 && r2?.status() === 200 && new URL(page.url()).pathname === path && !login, `${r?.status()}/${r2?.status()} ${page.url()} ${err}`);
      await page.screenshot({ path: `${OUT}/admin${path.replace(/\//g, "_")}.png` });
    }

    // 증권신고서 인쇄 화면(D-34) — 콘솔 셸 밖(사이드바 · 스트림 없음), 로그인 필요. 종목 id 는 공개 조회(GET)로.
    // 판이 아직 없는 종목이면 GET /events/{id}/filing 404(FILING_NOT_FOUND) + "아직 신고서 판이 없습니다"가 정상 — 예상한 응답으로 적는다.
    {
      const ev = await page.request.get(ADM + "/api/v1/public/events/BRF-27").then((x) => x.json()).catch(() => null);
      const id = ev?.id;
      check("admin 신고서 인쇄 — 종목 id(GET /public/events/BRF-27)", Boolean(id), JSON.stringify(ev)?.slice(0, 80));
      if (id) {
        w.expect.push({ api: /^GET \/api\/v1\/events\/[^/]+\/filing 404$/, at: /^\/api\/v1\/events\/[^/]+\/filing$/, status: 404, why: "신고서 판 없음" });
        const path = `/issue/filing/print?event=${id}`;
        const DONE = /아직 신고서 판이 없습니다|BRF-27 · v\d+|불러오지 못했/;
        const states = [];
        let err = "";
        let r1 = null, r2 = null;
        const ready = async () => {
          await page.getByText(DONE).first().waitFor({ timeout: 20000 });
          await settle(page, w);
          const t = (await page.locator("body").innerText()).replace(/\s+/g, " ");
          states.push({
            at: new URL(page.url()).pathname + new URL(page.url()).search,
            state: /BRF-27 · v\d+/.test(t) ? "문서" : /아직 신고서 판이 없습니다/.test(t) ? "판 없음" : /불러오지 못했/.test(t) ? "오류" : "?",
            login: /백오피스 로그인/.test(t),
            shell: await nav.count(),
            spinner: /신고서를 불러오는 중/.test(t),
          });
        };
        try {
          r1 = await page.goto(ADM + path, { waitUntil: "domcontentloaded" });
          await ready();
          r2 = await page.reload({ waitUntil: "domcontentloaded" });
          await ready();
        } catch (e) { err = String(e).slice(0, 160); }
        log("admin /issue/filing/print 이동/새로고침", `${r1?.status()}/${r2?.status()} ${JSON.stringify(states)}${err ? " 오류 " + err : ""}`);
        check("admin /issue/filing/print?event= 이동/새로고침 200 · 주소 유지 · 로그인 유지 · 셸 밖 · 화면(문서 또는 판 없음)",
          !err && r1?.status() === 200 && r2?.status() === 200 && states.length === 2 &&
          states.every((x) => x.at === path && !x.login && x.shell === 0 && !x.spinner && (x.state === "문서" || x.state === "판 없음")),
          `${r1?.status()}/${r2?.status()} ${JSON.stringify(states)} ${err}`);
        // 승인본 내려받기(12-08) — 승인 뒤 종목(공시 metrics.disclosed)이면 인쇄 머리 줄에 Word · PDF 단추. 누르지 않는다(파일 저장 — 쓰기 없음)
        if (ev?.metrics?.disclosed && states.at(-1)?.state === "문서") {
          const g = page.getByRole("group", { name: "승인본 내려받기" });
          const word = await g.getByRole("button", { name: "Word (.docx) · 수정 가능" }).count();
          const pdf = await g.getByRole("button", { name: "PDF · 인쇄본" }).count();
          check("admin 신고서 인쇄 — 승인본 내려받기(Word · PDF) 단추", word === 1 && pdf === 1, `word=${word} pdf=${pdf}`);
        }
        await page.screenshot({ path: `${OUT}/admin_issue_filing_print.png` });
        w.expect.length = 0;
      }
    }

    report("admin", w, { writesAllowed: 1, stream: "/api/v1/admin/stream" });
    // 백오피스 모바일 폭도 한 번(가로넘침 — 기록만. 2026-12-06 기준 개발 서버도 665px 로 같음, 실패로 세지 않음)
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(ADM + "/issue/score", { waitUntil: "domcontentloaded" });
    await shell().catch(() => {});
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
