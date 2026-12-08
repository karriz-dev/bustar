// BUSTAR 시연 영상 v7 본 녹화 — D-49(신탁 · SPC) 테이크 T1 ~ T12 를 하나씩 찍는다(SHOTLIST-v7.md §3).
//
// 방식(NOTES.md 그대로): CDP 화면 방송(JPEG) 프레임 + 조작 기록(events.json) → 30fps H.264.
// 헤드리스에는 커서가 안 찍히므로 구성(HyperFrames)이 조작 기록으로 커서 · 클릭 고리 · 역할 칩을 그린다.
// 쓰기는 테이크마다 승인된 주소만 통과시키고(본문 검사 포함), 나머지 쓰기는 막아 기록한다.
// 계정 비밀번호는 환경변수 BUSTAR_DEMO_PW 로만 받는다(파일 · 로그 · 화면에 남기지 않음). 로그인 화면은 찍지 않는다.
//
// 사용: BUSTAR_DEMO_PW=… [주소 환경변수] node tools/rec-v7.mjs <t1|…|t12> [--check]
//   --check : 녹화 없이 시작 상태만 본다(읽기만)
//   주소: BUSTAR_ADMIN_URL · BUSTAR_WEB_URL(기본은 운영 주소). 운영 주소는 메인 세션 신호 뒤 BUSTAR_LIVE_GO=1 일 때만 연다.
//         운영 주소가 아니면 리허설로 보고 rec/v7-rehearsal/ 에 쓴다.
// 결과: rec/v7/<take>/{<shot>/(frames|<shot>.mp4|events.json), api/*.json, chain/*.json, snaps/*.jpg, take.json}
//
// 테이크 ↔ 장면(SCRIPT-v7.md):
//   t1 #0 · #1 등록 · STAR Score(발행인 SPC)        t2 #2 구조 · 신고서 · 누락 점검(발행인 SPC)
//   t3 #3 광고 심사(SPC) → 승인 · 청약 열기(증권사 A)  t4 #4 · #5 투자자 B 청약 65주(휴대폰)
//   t5 #6 배정 요청(증권사 A) → 승인(신탁사 A) → 신탁 계좌
//   t6 #7 · #8 발행 · 배정분 전송(운영자) + 지갑 50주   t7 #9 Transfer Hook 거부(운영자)
//   t8 #10 사업비 인출 M1~M4(SPC 요청 ↔ 신탁 승인)       t9 #11 가상 판매 배치(운영자) → 신탁 계좌(신탁사 A)
//   t10 #12 정산 요청(SPC) → 정산 확정(신탁사 A) → 1주당 지급액
//   t11 #13 ~ #15 분배 · 신탁 원장 끝전 · 지갑 · 소각(운영자 + 휴대폰)   t12 #16 Solana Explorer(읽기만)
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";

const require = createRequire("/workspace/stp/mint/admin/package.json"); // 이 PC 의 Playwright 1.64(설치 안 함)
const { chromium } = require("playwright");

const P = new URL("..", import.meta.url).pathname;
const LIVE_ADMIN = "https://bustar-admin.carl-lee.dev";
const LIVE_WEB = "https://bustar.carl-lee.dev";
const ADMIN = (process.env.BUSTAR_ADMIN_URL || LIVE_ADMIN).replace(/\/$/, "");
const WEB = (process.env.BUSTAR_WEB_URL || LIVE_WEB).replace(/\/$/, "");
const IS_LIVE = new URL(ADMIN).host === new URL(LIVE_ADMIN).host || new URL(WEB).host === new URL(LIVE_WEB).host;
const EVENT = "e0000000-0000-4000-8000-000000000027"; // BRF-27
const AUTHORITY = "3FPa6eidnYAjtFc3um6MK1aBiFYBX1isudtg3Jc2UjL8"; // 운영 지갑(공개키)
const RPC = "https://api.devnet.solana.com";
const CONSOLE = { width: 1440, height: 810 };
const PHONE = { width: 390, height: 844 };
const DSF = 2;

// 화면 왼쪽 위 역할 칩(SCRIPT-v7 표기 규칙). 계정 = 역할(D-49 §1)
const ROLE = {
  issuer: "발행인(SPC)",
  broker: "증권사 A",
  trustee: "신탁사 A",
  operator: "플랫폼 운영자(BUSTAR)",
  "investor-b": "투자자 B",
  explorer: null,
};

const TAKE = process.argv[2];
const CHECK_ONLY = process.argv.includes("--check");
if (!/^t([1-9]|1[0-3]|12b|11b)$/.test(TAKE || "")) throw new Error("테이크 이름: t1 ~ t13, t11b, t12b");
if (IS_LIVE && process.env.BUSTAR_LIVE_GO !== "1") throw new Error("운영 주소는 메인 세션 신호 뒤 BUSTAR_LIVE_GO=1 로만 연다(읽기 --check 포함)");
const pw = process.env.BUSTAR_DEMO_PW;
if (!pw) throw new Error("BUSTAR_DEMO_PW 가 없습니다");

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const W = () => Date.now() / 1000;
const T0 = W();
const rel = (t) => +(t - T0).toFixed(3);
const strip = (u) => u.replace(/^https?:\/\/[^/]+/, "");

// ---- 결과 자리(다시 찍으면 지난 것을 -prevN 으로 옮긴다) ----
const OUT = path.join(P, IS_LIVE ? "rec/v7" : "rec/v7-rehearsal", TAKE);
if (!CHECK_ONLY && fs.existsSync(OUT)) {
  let n = 1;
  while (fs.existsSync(`${OUT}-prev${n}`)) n++;
  fs.renameSync(OUT, `${OUT}-prev${n}`);
}
for (const d of ["api", "chain", "snaps"]) fs.mkdirSync(path.join(OUT, d), { recursive: true });
const takeLog = { take: TAKE, live: IS_LIVE, admin: ADMIN, web: WEB, startedAt: new Date().toISOString(), writes: [], blocked: [], warns: [], marks: [] };
const warn = (msg) => { takeLog.warns.push({ t: rel(W()), msg }); console.log("WARN", msg); };
const mark = (msg, data = {}) => { takeLog.marks.push({ t: rel(W()), msg, ...data }); console.log(`[${rel(W())}] ${msg}`); };

// ---- 로그인(메모리 토큰) ----
const sessions = {};
async function login(username) {
  if (sessions[username]) return sessions[username];
  const base = username.startsWith("investor") ? WEB : ADMIN;
  const r = await fetch(`${base}/api/v1/auth/login`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password: pw }),
  });
  const s = await r.json();
  if (!s.accessToken) throw new Error(`로그인 실패 ${username} ${r.status}`);
  sessions[username] = s;
  return s;
}
async function apiGet(p, username = "operator") {
  const s = await login(username);
  const base = username.startsWith("investor") ? WEB : ADMIN;
  const r = await fetch(`${base}/api/v1${p}`, { headers: { Authorization: `Bearer ${s.accessToken}` } });
  return r.json();
}
async function rpc(method, params) {
  for (let i = 0; i < 6; i++) {
    const r = await fetch(RPC, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) });
    if (r.status === 429) { await sleep(2500 * (i + 1)); continue; }
    const j = await r.json();
    if (j.error) throw new Error(`${method} ${JSON.stringify(j.error)}`);
    return j.result;
  }
  throw new Error(`${method} 429 가 계속됨`);
}
const saveJson = (rp, obj) => fs.writeFileSync(path.join(OUT, rp), JSON.stringify(obj, null, 1));

// ---- 시작 때 읽은 신탁 응답(인출 근거 키 · 이름은 여기서만 — 지어내지 않는다) ----
let TRUST0 = null;
const evidenceKeys = (m) => (TRUST0?.drawdowns?.find((d) => d.milestone === m)?.evidence ?? []).map((e) => e.key);
const sameSet = (a, b) => Array.isArray(a) && a.length === b.length && b.every((k) => a.includes(k));

// ---- 테이크별 허용 쓰기(메인 세션 승인 · SHOTLIST §3). check(body) 가 false 면 막는다 ----
const ev = (p) => new RegExp(`/api/v1/events/${EVENT}${p}$`);
const noBody = (b) => b == null || b === "" || (typeof b === "object" && Object.keys(b).length === 0);
const ALLOW = {
  t1: [{ re: ev("/score") }],
  t2: [{ re: ev("/structure"), check: (b) => b?.preset === "base" }, { re: ev("/filing/draft") }],
  t3: [{ re: ev("/promos/review") }, { re: ev("/ads/submit") }, { re: ev("/approve") }, { re: ev("/subscription/open") }],
  t4: [{ re: /\/api\/v1\/me\/subscriptions$/, check: (b) => b?.units === 65 && b?.eventCode === "BRF-27" }],
  t5: [{ re: ev("/allocation/request") }, { re: ev("/allocation/approve") }],
  t6: [{ re: ev("/issue"), check: (b) => !JSON.stringify(b ?? {}).includes("replay") }, { re: ev("/allocation/deliver") }],
  t7: [{ re: ev("/chain/transfers"), check: (b) => b?.from === "issuer" && b?.to === "investor-x" && b?.amount === 10 && !b?.replay && !b?.scene }],
  // D-49 §0.15.3: 인출 요청(발행인 SPC, 근거 키 모두) · 인출 승인(신탁, 본문 없음)
  t8: [
    { re: ev("/drawdowns"), check: (b) => /^m[1-4]$/.test(b?.milestone ?? "") && sameSet(b?.evidence, evidenceKeys(b.milestone)) },
    { re: ev("/drawdowns/m[1-4]/approve"), check: noBody },
  ],
  t9: [{ re: ev("/sales/batch") }],
  // D-49 §0.15.4: 정산 요청(발행인 SPC) → 정산 확정(신탁). 둘 다 본문 없음
  t10: [{ re: ev("/settlement/request"), check: noBody }, { re: ev("/settle"), check: noBody }],
  t11: [{ re: ev("/distribute") }, { re: ev("/close") }],
  t11b: [],
  t12: [],
  t12b: [],
  t13: [], // v1.3 승인본 내려받기(Word · PDF) — 읽기만(GET). Word 는 브라우저 안에서 만든다
}[TAKE];

// ---- 브라우저 · 컨텍스트 ----
const browser = await chromium.launch({ args: ["--hide-scrollbars"] });
let apiSeq = 0;
async function openAs(username, route, { phone = false } = {}) {
  const s = await login(username);
  const base = phone ? WEB : ADMIN;
  const ctx = await browser.newContext({
    viewport: phone ? PHONE : CONSOLE, deviceScaleFactor: DSF, locale: "ko-KR", timezoneId: "Asia/Seoul",
    ...(phone ? { isMobile: true, hasTouch: true } : {}),
  });
  await ctx.route("**/*", (route) => {
    const q = route.request();
    if (["GET", "HEAD", "OPTIONS"].includes(q.method())) return route.continue();
    const u = q.url().split("?")[0];
    let body = null;
    try { body = q.postDataJSON(); } catch { body = q.postData(); }
    const rule = ALLOW.find((a) => a.re.test(u));
    if (rule && (!rule.check || rule.check(body))) {
      takeLog.writes.push({ t: rel(W()), who: username, m: q.method(), u: strip(u), body });
      return route.continue();
    }
    if (!u.includes("/cdn-cgi/")) takeLog.blocked.push({ t: rel(W()), who: username, m: q.method(), u: strip(u), body: rule ? body : undefined });
    return route.abort();
  });
  // API 응답 저장: 쓰기는 전부(순번), 읽기는 주소마다 마지막 것(끝 상태). 로그인 · 스트림은 저장하지 않는다.
  ctx.on("response", async (r) => {
    const u = r.url().split("?")[0];
    if (!u.includes("/api/v1/") || u.includes("/auth/") || u.endsWith("/stream")) return;
    const ct = r.headers()["content-type"] || "";
    if (!ct.includes("json")) return;
    let body;
    try { body = await r.json(); } catch { return; }
    const m = r.request().method();
    const slug = u.replace(/^.*\/api\/v1\//, "").replace(EVENT, "BRF27").replace(/[^a-zA-Z0-9]+/g, "_");
    const rec = { t: rel(W()), who: username, method: m, url: strip(u), status: r.status(), body };
    if (m === "GET") fs.writeFileSync(path.join(OUT, "api", `get-${username}-${slug}.json`), JSON.stringify(rec, null, 1));
    else fs.writeFileSync(path.join(OUT, "api", `${String(++apiSeq).padStart(2, "0")}-${m}-${slug}.json`), JSON.stringify(rec, null, 1));
  });
  const key = phone ? "bustar-web-session" : "bustar-admin-session";
  const version = phone ? 1 : 2; // 2026-12-07 소스 확인(stores/session.ts): admin v2 · web v1, 꼴 { token, user, expiresAt }
  await ctx.addInitScript(([k, v, ver]) => sessionStorage.setItem(k, JSON.stringify({ state: v, version: ver })),
    [key, { token: s.accessToken, user: s.user, expiresAt: s.expiresAt }, version]);
  const page = await ctx.newPage();
  page.on("crash", () => warn(`${username} 페이지 충돌`));
  page.on("pageerror", (e) => warn(`${username} pageerror ${String(e).slice(0, 160)}`));
  await page.goto(base + route, { waitUntil: "domcontentloaded" });
  if (/\/login/.test(page.url())) throw new Error(`${username} 가 로그인 화면으로 감(세션 주입 꼴 확인): ${strip(page.url())}`);
  return { ctx, page, username, phone };
}

// ---- 한 화면의 녹화(샷) ----
const shots = [];
class Shot {
  constructor(name, tab) {
    this.name = name; this.tab = tab; this.page = tab.page; this.phone = tab.phone;
    this.view = tab.phone ? PHONE : CONSOLE;
    this.dir = path.join(OUT, name);
    fs.mkdirSync(path.join(this.dir, "frames"), { recursive: true });
    this.frames = []; this.events = []; this.reloads = 0;
    this.mouse = { x: Math.round(this.view.width * 0.62), y: Math.round(this.view.height * 0.62) };
    shots.push(this);
  }
  ev(type, data = {}) { this.events.push({ t: rel(W()), type, ...data }); }
  async start() {
    this.page.on("framenavigated", (f) => { if (f === this.page.mainFrame() && this.live) { this.reloads++; this.ev("navigated", { url: strip(f.url()) }); } });
    this.cdp = await this.page.context().newCDPSession(this.page);
    this.cdp.on("Page.screencastFrame", async (f) => {
      const name = `f${String(this.frames.length).padStart(5, "0")}.jpg`;
      fs.writeFileSync(path.join(this.dir, "frames", name), Buffer.from(f.data, "base64"));
      this.frames.push({ name, t: f.metadata.timestamp });
      await this.cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {});
    });
    await this.page.mouse.move(this.mouse.x, this.mouse.y);
    this.live = true;
    await this.cdp.send("Page.startScreencast", { format: "jpeg", quality: 90, maxWidth: this.view.width * DSF, maxHeight: this.view.height * DSF, everyNthFrame: 1 });
    this.ev("start", { url: strip(this.page.url()) });
    // 역할 칩: 이 샷의 계정(구성이 같은 프레임에 칩을 바꾼다)
    const label = ROLE[this.tab.username];
    if (label) this.ev("role", { who: this.tab.username, label });
    this.ev("cursor", { x: this.mouse.x, y: this.mouse.y });
  }
  async stop() {
    if (!this.live) return;
    this.ev("end");
    await this.cdp.send("Page.stopScreencast").catch(() => {});
    this.tEnd = W();
    this.live = false;
    await sleep(300);
  }
  snap(label) { // 마지막 방송 프레임을 그대로 복사(녹화에 끼어들지 않게 스크린숏을 찍지 않는다)
    const f = this.frames.at(-1);
    if (f) fs.copyFileSync(path.join(this.dir, "frames", f.name), path.join(OUT, "snaps", `${this.name}-${label}.jpg`));
    this.ev("snap", { label });
  }
  async hold(ms, note) { if (note) this.ev("hold", { ms, note }); await sleep(ms); }
  // 증거 값의 자리(CSS 픽셀) — 구성이 강조 상자를 그린다. 다음 scroll-start 전까지만 맞다. 실패해도 녹화는 계속
  async box(loc, label) {
    try {
      const b = await loc.boundingBox({ timeout: 1500 });
      if (b) this.ev("box", { label, x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) });
    } catch { warn(`${this.name}: 상자 못 잼 ${label}`); }
  }
  async moveTo(x, y, label) {
    x = Math.round(x); y = Math.round(y);
    this.ev("move-start", { from: this.mouse, x, y, label });
    await this.page.mouse.move(x, y, { steps: 24 });
    this.mouse = { x, y };
    this.ev("move-end", { x, y });
  }
  async visible(loc, timeout = 20000) {
    await loc.waitFor({ state: "visible", timeout });
    return loc;
  }
  // 요소가 화면 안(위 64px · 아래 24px 여백) 그리고 자기 스크롤 칸(예: 사이드바 메뉴 — 아래 API 칸에 가려짐) 안에
  // 다 보이지 않으면 그 칸을 부드럽게 스크롤해 칸 높이의 at 자리에 둔다
  async reveal(loc, at = 0.4, force = false) {
    await this.visible(loc);
    const top = this.phone ? 70 : 64;
    const bottom = this.view.height - (this.phone ? 140 : 24);
    const r = await loc.evaluate((el, [at, force, top, bottom]) => {
      let s = el.parentElement;
      while (s && !(s.scrollHeight > s.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(s).overflowY))) s = s.parentElement;
      const sc = s || document.scrollingElement;
      const er = el.getBoundingClientRect();
      const cr = s ? s.getBoundingClientRect() : { top: 0, bottom: innerHeight, height: innerHeight };
      const vTop = Math.max(top, cr.top + 4), vBot = Math.min(bottom, cr.bottom - 4);
      if (!force && er.top >= vTop && er.bottom <= vBot) return null;
      const to = Math.max(0, Math.min(sc.scrollHeight - sc.clientHeight, Math.round(sc.scrollTop + (er.top - cr.top) - cr.height * at)));
      const from = sc.scrollTop;
      if (to === from) return null;
      sc.scrollTo({ top: to, behavior: "smooth" });
      return { from, to, box: s ? (s.tagName.toLowerCase() + (s.id ? "#" + s.id : "")) : "page" };
    }, [at, force, top, bottom]);
    if (!r) return;
    this.ev("scroll-start", r);
    await sleep(Math.min(1500, 700 + Math.abs(r.to - r.from) * 0.5));
    this.ev("scroll-end");
    await sleep(250);
  }
  async scrollTop() {
    const r = await this.page.evaluate(() => {
      const m = document.querySelector("main");
      const sc = m && m.scrollHeight > m.clientHeight + 2 ? m : document.scrollingElement;
      const from = sc.scrollTop;
      sc.scrollTo({ top: 0, behavior: "smooth" });
      return { from, to: 0 };
    });
    this.ev("scroll-start", r);
    await sleep(Math.min(1500, 700 + r.from * 0.5));
    this.ev("scroll-end");
    await sleep(250);
  }
  async point(loc, label, at = 0.4) {
    await this.reveal(loc, at);
    const b = await loc.boundingBox();
    await this.moveTo(b.x + b.width / 2, b.y + b.height / 2, label);
  }
  async click(loc, label, { at = 0.45, pre = 250 } = {}) {
    await this.reveal(loc, at);
    const b = await loc.boundingBox();
    const x = Math.round(b.x + b.width / 2), y = Math.round(b.y + b.height / 2);
    await this.moveTo(x, y, label);
    await sleep(pre);
    this.ev("click", { x, y, label });
    await this.page.mouse.click(x, y);
  }
  async confirm(label) { // 브라우저 <dialog>(@bustar/ui ConfirmDialog = showModal) 안의 확인 단추
    const b = this.page.locator("dialog[open]").getByRole("button", { name: label, exact: true });
    await this.visible(b, 8000);
    await sleep(600); // 확인 창을 읽을 틈
    await this.click(b, `확인 창 · ${label}`);
  }
  async typeSlow(text) {
    this.ev("type-start", { text });
    await this.page.keyboard.type(text, { delay: 120 });
    this.ev("type-end");
  }
  // 다른 계정의 쓰기 뒤 이 화면이 저절로 바뀌는지 ms 동안 보고, 아니면 새로 고침(영상에서는 잘라 낸다)
  async waitOrReload(loc, what, ms = 5000) {
    const live = await loc.waitFor({ state: "visible", timeout: ms }).then(() => true).catch(() => false);
    this.ev("live-update", { what, ok: live });
    if (live) return true;
    this.ev("reload", { what });
    await this.page.reload({ waitUntil: "domcontentloaded" });
    await loc.waitFor({ state: "visible", timeout: 30000 });
    await sleep(800);
    return false;
  }
  build() {
    if (this.frames.length === 0) { warn(`${this.name}: 방송 프레임 없음`); return null; }
    const seq = path.join(this.dir, "seq");
    fs.rmSync(seq, { recursive: true, force: true });
    fs.mkdirSync(seq);
    const t0 = this.frames[0].t;
    const N = Math.round((this.tEnd - t0) * 30);
    let j = 0;
    for (let k = 0; k < N; k++) {
      const at = t0 + k / 30;
      while (j + 1 < this.frames.length && this.frames[j + 1].t <= at) j++;
      fs.symlinkSync(path.join(this.dir, "frames", this.frames[j].name), path.join(seq, `${String(k).padStart(6, "0")}.jpg`));
    }
    const w = this.view.width * DSF, h = this.view.height * DSF;
    const mp4 = path.join(this.dir, `${this.name}.mp4`);
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", "30", "-i", path.join(seq, "%06d.jpg"),
      "-vf", `scale=${w}:${h}:flags=lanczos,format=yuv420p`, "-c:v", "libx264", "-crf", "16", "-preset", "fast",
      "-g", "30", "-movflags", "+faststart", mp4]);
    fs.rmSync(seq, { recursive: true, force: true });
    const meta = {
      shot: this.name, who: this.tab.username, role: ROLE[this.tab.username] ?? null, phone: this.phone, view: this.view, dsf: DSF, encoded: { width: w, height: h },
      frames: this.frames.length, videoStartT: rel(t0), duration: +(this.tEnd - t0).toFixed(3), outputFrames: N, reloads: this.reloads,
      note: "events[].t 와 videoStartT 는 테이크 시작 기준 초. 영상 안 시각 = t - videoStartT. 좌표는 CSS 픽셀(뷰포트). role 이벤트 = 역할 칩",
      events: this.events,
    };
    fs.writeFileSync(path.join(this.dir, "events.json"), JSON.stringify(meta, null, 1));
    return mp4;
  }
}

// 쓰기 응답 기다리기(클릭 전에 건다)
function expectWrite(page, p, { timeout = 120000 } = {}) {
  const re = p instanceof RegExp ? p : ev(p);
  const match = (q) => q.method() !== "GET" && re.test(q.url().split("?")[0]);
  const ok = page.waitForResponse((r) => match(r.request()), { timeout });
  const bad = page.waitForEvent("requestfailed", { predicate: match, timeout: timeout + 1000 })
    .then((q) => { throw new Error(`쓰기가 막히거나 실패함(허용 목록 · 본문 검사 확인): ${q.method()} ${q.url()} ${q.failure()?.errorText}`); });
  bad.catch(() => {});
  return Promise.race([ok, bad]);
}
async function writeDone(promise, label, { allowFail = false } = {}) {
  const r = await promise;
  let body = null;
  try { body = await r.json(); } catch {}
  mark(`쓰기 ${label} → ${r.status()}`);
  if (!allowFail && r.status() >= 300) throw new Error(`${label} 실패 ${r.status()} ${JSON.stringify(body).slice(0, 400)}`);
  return { status: r.status(), body };
}

// ---- 상태 · 잔액 ----
async function eventState(tag) {
  const e = await apiGet(`/events/${EVENT}`);
  saveJson(`api/state-${tag}.json`, e);
  let trust = null;
  try { trust = await apiGet(`/events/${EVENT}/trust`); saveJson(`api/trust-${tag}.json`, trust); } catch (err) { warn(`신탁 응답 못 읽음 ${err}`); }
  return {
    status: e.status?.code, label: e.status?.label, allowed: e.allowedActions, inputVersion: e.inputVersion, score: e.latestScore?.total ?? null,
    trust: trust?.stage ? { stage: trust.stage.code, balance: trust.balance, drawdowns: trust.drawdowns?.map((d) => `${d.milestone}:${d.status?.code}`), settlementRequested: Boolean(trust.settlementRequest) } : null,
    _trust: trust,
  };
}
async function authorityBalance() {
  const r = await rpc("getBalance", [AUTHORITY, { commitment: "confirmed" }]);
  return r.value / 1e9;
}

const stage = (s) => s.trust?.stage;
const dd = (s, m) => s._trust?.drawdowns?.find((d) => d.milestone === m)?.status?.code;
// 시작 상태 조건(맞지 않으면 찍지 않는다 — 방문자가 상태를 바꿨을 수 있음). allowedActions 는 상태 단위로 굵어서
// (배정 승인 뒤에도 allocation_request 가 남음) 신탁 단계(stage)로 가른다.
const PRE = {
  t1: (s) => s.status === "registered" && s.allowed.includes("score"),
  t2: (s) => s.status === "scored" && s.allowed.includes("structure"),
  t3: (s) => s.status === "filing_draft",
  t4: (s) => s.status === "subscription" && stage(s) === "subscribing",
  t5: (s) => s.status === "subscription" && stage(s) === "subscribing",
  t6: (s) => s.status === "subscription" && stage(s) === "funded" && s.allowed.includes("issue"),
  t7: (s) => s.status === "issued",
  t8: (s) => (s.status === "issued" || s.status === "operating") && dd(s, "m1") === "ready",
  t9: (s) => (s.status === "issued" || s.status === "operating") && stage(s) === "drawn",
  t10: (s) => s.status === "operating" && stage(s) === "collecting" && !s.trust?.settlementRequested,
  t11: (s) => s.status === "settled" && stage(s) === "settled",
  t11b: (s) => s.status === "closed",
  t12: () => true,
  t12b: () => true,
  t13: (s) => !["registered", "scored", "structured", "filing_draft", "filing_review", "ad_review"].includes(s.status), // 승인 뒤
};

// =====================================================================
// 테이크
// =====================================================================
const nav = (page, name) => page.locator("aside, nav").getByRole("link", { name }).first();
const btn = (page, name, exact = true) => page.getByRole("button", { name, exact });

// 신탁 계좌(모의) 화면: 요약 → (원장 줄) → 대사 줄. 증거 값은 서버 값 그대로(TrustLedgerPage)
async function showLedger(s, pg, { row, rowNote, check, checkNote, summaryMs = 2500 }) {
  await pg.getByRole("heading", { name: "신탁 원장" }).waitFor({ timeout: 30000 });
  await s.scrollTop();
  await s.box(pg.getByText("지금 잔액", { exact: true }).locator(".."), "지금 잔액");
  await s.hold(summaryMs, "신탁 계좌 요약 · 지금 잔액");
  s.snap("ledger-summary");
  if (row) {
    const r = pg.getByText(row, { exact: true }).last();
    if (await r.count()) { await s.reveal(r, 0.45, true); await s.box(pg.locator("tr", { has: r }).last(), rowNote ?? row); await s.hold(2000, rowNote ?? row); s.snap("ledger-row"); }
    else warn(`원장 줄 '${row}' 없음`);
  }
  if (check) {
    const c = pg.getByText(check, { exact: true }).first();
    if (await c.count()) { await s.reveal(c, 0.4, true); await s.box(pg.locator("li", { has: c }).first(), checkNote ?? check); await s.hold(2500, checkNote ?? check); s.snap("ledger-check"); }
    else warn(`대사 줄 '${check}' 없음`);
  }
}

const TAKES = {
  // T1 → #0 · #1 행사 등록 · STAR Score (발행인 SPC)
  async t1() {
    const is = await openAs("issuer", "/issue/register");
    const pg = is.page;
    await pg.getByRole("heading", { name: /종목 구조/ }).waitFor({ timeout: 30000 });
    await sleep(2500);
    const s = new Shot("t1-console", is);
    await s.start();
    await s.hold(2500, "등록 화면 개요");
    await s.reveal(pg.getByRole("heading", { name: /종목 구조/ }), 0.1, true);
    await s.hold(3000, "Upside · Baseline 구조");
    s.snap("register");
    await s.click(nav(pg, /STAR Score/), "① STAR Score");
    await pg.getByRole("heading", { name: "이 라인업이면 증권이 되는가" }).waitFor({ timeout: 20000 });
    await s.hold(2500, "발행 게이트 카드 셋");
    const w = expectWrite(pg, "/score");
    await s.click(btn(pg, "채점하기"), "채점하기", { at: 0.6 });
    await writeDone(w, "채점");
    await s.hold(900);
    await s.reveal(pg.getByRole("heading", { name: "STAR Score", exact: true }), 0.08, true);
    await s.hold(3500, "10지표 · 총점");
    s.snap("scored");
    await s.scrollTop();
    await s.hold(800);
    await s.click(pg.getByRole("button", { name: /^보수 .*시나리오 보기/ }), "보수 시나리오 카드");
    await s.hold(3200, "보수 · 발행하지 않음");
    s.snap("conservative");
    await s.click(pg.getByRole("button", { name: /^기본 .*시나리오 보기/ }), "기본 시나리오 카드");
    await s.hold(2200, "기본으로 돌아옴");
    await s.stop();
  },

  // T2 → #2 구조 설계 확정 · 신고서 초안 · 누락 점검 · 보완 (발행인 SPC)
  async t2() {
    const is = await openAs("issuer", "/issue/score");
    const pg = is.page;
    await pg.getByRole("heading", { name: "이 라인업이면 증권이 되는가" }).waitFor({ timeout: 30000 });
    await sleep(2500);
    // 기본 프리셋이 골라져 있어야 한다(구조 확정 본문 preset: base — 허용 목록이 다시 검사)
    const s = new Shot("t2-console", is);
    await s.start();
    await s.hold(1500);
    await s.click(btn(pg, "구조 설계 확정").first(), "구조 설계 확정", { at: 0.5 });
    const w1 = expectWrite(pg, "/structure");
    await s.confirm("구조 설계 확정");
    await writeDone(w1, "구조 설계 확정");
    await s.hold(2200, "확정 표시");
    s.snap("structured");
    await s.click(nav(pg, /증권신고서/), "③ 증권신고서");
    await pg.getByRole("heading", { name: "③ 증권신고서" }).waitFor({ timeout: 20000 });
    await s.hold(1800);
    const w2 = expectWrite(pg, "/filing/draft", { timeout: 240000 });
    await s.click(btn(pg, "신고서 초안 만들기"), "신고서 초안 만들기");
    s.ev("wait-start", { what: "STAR Agent 초안" });
    const d1 = await writeDone(w2, "신고서 초안");
    s.ev("wait-end", { what: "STAR Agent 초안", source: d1.body?.agent?.source ?? null });
    mark(`초안 agent.source=${d1.body?.agent?.source} model=${d1.body?.agent?.model ?? ""}`);
    await s.hold(2500, "목차 8개");
    s.snap("draft1");
    await s.reveal(pg.getByRole("heading", { name: "필수 기재 누락 점검" }), 0.08, true);
    await s.hold(3200, "누락 점검");
    s.snap("missing");
    const fixBox = pg.getByText("기재 사항 보완", { exact: true }).locator("..");
    if (await fixBox.count() === 0) {
      warn("보완 칸 없음(누락 0건일 수 있음) — 보완 단계를 건너뜀");
    } else {
      const labels = await fixBox.locator("label").allInnerTexts();
      mark(`보완 칸: ${labels.join(" / ")}`);
      if (labels.some((l) => /발행인 후순위/.test(l))) throw new Error(`보완 칸에 예전 표현 '발행인 후순위' — 찍지 않고 보고: ${labels.join(" / ")}`);
      const boxes = fixBox.getByRole("checkbox");
      const n = await boxes.count();
      for (let i = 0; i < n; i++) {
        await s.click(boxes.nth(i), `보완 체크 ${i + 1}`, { pre: 200 });
        await s.hold(700);
      }
      const w3 = expectWrite(pg, "/filing/draft", { timeout: 240000 });
      await s.click(btn(pg, "기재 사항 반영해 새 판 만들기"), "기재 사항 반영해 새 판 만들기");
      s.ev("wait-start", { what: "STAR Agent 새 판" });
      const d2 = await writeDone(w3, "보완 새 판");
      s.ev("wait-end", { what: "STAR Agent 새 판", source: d2.body?.agent?.source ?? null });
      mark(`새 판 agent.source=${d2.body?.agent?.source}`);
      await s.hold(1200);
      await s.reveal(pg.getByText("필수 기재 누락이 없습니다"), 0.3, true).catch(() => warn("'필수 기재 누락이 없습니다' 가 안 보임"));
      await s.hold(3500, "누락 0");
      s.snap("fixed");
    }
    await s.stop();
  },

  // T3 → #3 홍보 문구 분류 · 광고 심사로 보내기(발행인 SPC) → 승인 · 청약 열기(증권사 A)
  async t3() {
    const is = await openAs("issuer", "/issue/ad-review");
    const pg = is.page;
    await pg.getByRole("heading", { name: "홍보 문구 분류" }).waitFor({ timeout: 30000 });
    await sleep(2500);
    const s = new Shot("t3-issuer", is);
    await s.start();
    await s.hold(1500);
    const review = pg.getByRole("button", { name: /^분류하기/ });
    if (await review.count()) {
      const w = expectWrite(pg, "/promos/review", { timeout: 240000 });
      await s.click(review, "홍보 문구 분류하기");
      s.ev("wait-start", { what: "STAR Agent 홍보 문구 분류" });
      const r = await writeDone(w, "홍보 문구 분류");
      s.ev("wait-end", { what: "STAR Agent 홍보 문구 분류" });
      mark(`분류 agent.source=${JSON.stringify(r.body?.agent?.source ?? r.body?.items?.map((x) => x.review?.agent?.source))}`);
      await s.hold(2500, "분류 결과");
      s.snap("classified");
    } else warn("분류하기 단추 없음(이미 심사됨)");
    const w2 = expectWrite(pg, "/ads/submit");
    await s.click(btn(pg, "광고 심사로 보내기"), "광고 심사로 보내기");
    await writeDone(w2, "광고 심사로 보내기");
    await s.hold(1500, "광고 심사 중");
    await s.click(pg.getByRole("link", { name: "⑤ 승인 · 제출로" }).first(), "⑤ 승인 · 제출로");
    await pg.getByRole("heading", { name: "⑤ 승인 · 제출" }).waitFor({ timeout: 20000 });
    await sleep(800);
    // D-49 글: "광고 심사로 보낸 발행인(SPC · Maker)은 승인할 수 없습니다. 승인은 증권사(Checker) 계정으로 합니다."
    const note = pg.getByText(/Maker\)은 승인할 수 없습니다/).first();
    await s.point(note, "Maker 는 승인 못 함", 0.45).catch(() => warn("Maker 안내 문구 없음"));
    await s.hold(3000, "Maker 는 승인 못 함");
    s.snap("maker-cannot");
    await s.stop();

    const br = await openAs("broker", "/issue/approval");
    const pb = br.page;
    await pb.getByRole("heading", { name: "⑤ 승인 · 제출" }).waitFor({ timeout: 30000 });
    await btn(pb, "승인").waitFor({ timeout: 30000 });
    await sleep(2000);
    const s2 = new Shot("t3-broker", br);
    await s2.start();
    await s2.hold(1500);
    await s2.click(btn(pb, "승인"), "승인");
    const w3 = expectWrite(pb, "/approve");
    await s2.confirm("승인");
    await writeDone(w3, "승인");
    await s2.hold(2500, "승인했습니다");
    s2.snap("approved");
    await s2.click(nav(pb, /청약 · 배정/), "청약 · 배정");
    await pb.getByRole("heading", { name: "청약 · 배정" }).first().waitFor({ timeout: 20000 });
    await btn(pb, "청약 열기").waitFor({ timeout: 20000 });
    await s2.hold(1200);
    const w4 = expectWrite(pb, "/subscription/open");
    await s2.click(btn(pb, "청약 열기"), "청약 열기");
    await writeDone(w4, "청약 열기");
    await s2.hold(2800, "모집 중");
    s2.snap("open");
    await s2.stop();
  },

  // T4 → #4 · #5 투자자 앱: 종목 페이지(위험 먼저) → 65주 청약 · 신탁 보관 (투자자 B)
  async t4() {
    const ph = await openAs("investor-b", "/", { phone: true });
    const pg = ph.page;
    const card = pg.getByRole("link", { name: /부산국제록페스티벌 2027/ }).first();
    await card.waitFor({ timeout: 30000 });
    await sleep(2500);
    const s = new Shot("t4-phone", ph);
    await s.start();
    await s.hold(1500, "홈");
    await s.click(card, "BRF-27 카드");
    await pg.getByRole("heading", { name: "부산국제록페스티벌 2027" }).first().waitFor({ timeout: 20000 });
    await s.hold(2500, "종목 첫 화면");
    s.snap("event-top");
    await s.reveal(pg.getByText("원금이 보장되지 않습니다").first(), 0.18, true);
    await s.box(pg.getByText("원금이 보장되지 않습니다").first(), "원금 비보장");
    await s.hold(4000, "원금 비보장 · 손실 시작");
    s.snap("risk");
    const sub = pg.getByText(/금융사 후순위/).first();
    if (await sub.count()) { await s.reveal(sub, 0.3, true); await s.box(sub, "금융사 후순위"); await s.hold(2200, "금융사 후순위"); s.snap("subordinate"); }
    else warn("'금융사 후순위' 글 없음");
    await s.click(pg.getByRole("button", { name: /^청약하기/ }).first(), "청약하기");
    const sheet = pg.locator("dialog[open]");
    await sheet.waitFor({ timeout: 10000 });
    await s.hold(1500, "청약 시트 · 청약금은 신탁 보관(모의)");
    const input = sheet.locator('input[inputmode="numeric"]').first();
    await s.click(input, "청약 수량 칸", { pre: 150 });
    await pg.keyboard.press("Control+A");
    await s.typeSlow("65");
    await s.hold(900, "650,000원");
    // D-49: 시트의 신탁 보관 줄(보관처 "신탁사 A (가상)" · 모의 연동 배지, @bustar/ui Subscription)
    const custody = sheet.getByText("신탁사 A (가상)").first();
    if (await custody.count()) { await s.point(custody, "신탁 보관 · 신탁사 A (가상)", 0.5); await s.box(custody, "신탁사 A (가상)"); await s.hold(1500, "신탁 보관"); s.snap("custody"); }
    else warn("청약 시트에 '신탁사 A (가상)' 없음");
    await s.click(sheet.getByRole("checkbox").first(), "위험 확인", { pre: 200 });
    await s.hold(700);
    const submit = sheet.getByRole("button", { name: /청약하기$/ }).last();
    const w = expectWrite(pg, /\/api\/v1\/me\/subscriptions$/);
    await s.click(submit, "650,000원 청약하기");
    const r = await writeDone(w, "청약 65주");
    mark(`청약 custody=${JSON.stringify(r.body?.subscription?.custody ?? r.body?.custody ?? null)}`);
    await s.hold(3200, "접수");
    s.snap("applied");
    await s.stop();
  },

  // T5 → #6 배정: 증권사 A 요청(Maker) → 신탁사 A 승인(Checker) — 65 → 50주 → 신탁 계좌 2,432,000,000
  async t5() {
    const br = await openAs("broker", "/operate/subscription");
    const pb = br.page;
    await btn(pb, "배정 확정 요청").waitFor({ timeout: 30000 });
    await sleep(2500);
    const s = new Shot("t5-broker", br);
    await s.start();
    await s.hold(2500, "청약자 표 · 배정 비율");
    s.snap("book");
    const w = expectWrite(pb, "/allocation/request");
    await s.click(btn(pb, "배정 확정 요청"), "배정 확정 요청");
    await writeDone(w, "배정 확정 요청");
    await s.hold(2500, "Checker 대기 · 신탁사로 바꿔 승인");
    s.snap("requested");
    await s.stop();

    const tr = await openAs("trustee", "/operate/subscription");
    const pt = tr.page;
    await btn(pt, "승인").waitFor({ timeout: 30000 });
    await sleep(2000);
    const s2 = new Shot("t5-trustee", tr);
    await s2.start();
    await s2.hold(1500);
    await s2.click(btn(pt, "승인"), "배정 승인");
    const w2 = expectWrite(pt, "/allocation/approve");
    await s2.confirm("배정 확정");
    await writeDone(w2, "배정 확정");
    await s2.hold(1500);
    const rowB = pt.getByText(/투자자 B/).first();
    if (await rowB.count()) { await s2.reveal(rowB, 0.5); await s2.box(pt.locator("tr", { has: rowB }).first(), "B 65 → 50 · 환급"); }
    await s2.hold(3500, "65 → 50주 · 환급");
    s2.snap("confirmed");
    // 신탁 계좌(모의): 금융사 후순위 출자금 832,000,000 · 잔액 2,432,000,000 · 대사 "… = 사업비"
    await s2.click(nav(pt, /^신탁 계좌/), "신탁 계좌");
    await showLedger(s2, pt, {
      row: "금융사 후순위 출자금 입금", rowNote: "금융사 후순위 출자금 입금 832,000,000 · 배정 확정 = M1",
      check: "관객 선순위 청약 확정액 + 금융사 후순위 출자 = 사업비", checkNote: "대사 일치 · 잔액 = 사업비",
    });
    await s2.stop();
  },

  // T6 → #7 · #8 devnet 발행 · 배정분 전송(콘솔) + 내 지갑 50주(휴대폰) — 나란히 (플랫폼 운영자)
  async t6() {
    const op = await openAs("operator", "/issue/launch");
    const ph = await openAs("investor-b", "/wallet", { phone: true });
    const pc = op.page, pp = ph.page;
    await btn(pc, "발행하기").waitFor({ timeout: 30000 });
    await pp.getByRole("heading", { name: "보유 종목" }).waitFor({ timeout: 30000 });
    await sleep(2500);
    const sc = new Shot("t6-console", op);
    const sp = new Shot("t6-phone", ph);
    await sp.start();
    await sc.start();
    await sp.reveal(pp.getByRole("heading", { name: "보유 종목" }), 0.25, true);
    await sc.hold(1500);
    const w = expectWrite(pc, "/issue", { timeout: 240000 });
    await sc.click(btn(pc, "발행하기"), "발행하기");
    sc.ev("wait-start", { what: "devnet 발행" });
    const r = await writeDone(w, "발행(mint)");
    sc.ev("wait-end", { what: "devnet 발행" });
    mark(`발행 source=${r.body?.chain?.source} mint=${r.body?.chain?.detail?.mint ?? r.body?.security?.mint ?? ""}`);
    await sc.hold(3500, "발행 결과");
    sc.snap("issued");
    await sc.click(pc.getByRole("link", { name: "청약 · 배정으로" }).first(), "청약 · 배정으로");
    await pc.getByRole("heading", { name: "배정분 전송" }).waitFor({ timeout: 20000 });
    await sc.hold(1000);
    await sc.click(btn(pc, "배정분 전송"), "배정분 전송");
    const w2 = expectWrite(pc, "/allocation/deliver", { timeout: 300000 });
    await sc.confirm("배정분 전송");
    sc.ev("wait-start", { what: "배정분 전송" });
    const r2 = await writeDone(w2, "배정분 전송");
    sc.ev("wait-end", { what: "배정분 전송" });
    mark(`배정분 전송 응답 ${JSON.stringify(r2.body).slice(0, 300)}`);
    await sc.hold(2500, "전송 줄 성공");
    sc.snap("delivered");
    // 휴대폰: 실시간으로 바뀌는지 5초 보고, 아니면 "새로 읽기"
    const empty = pp.getByText("아직 보유한 종목 토큰이 없습니다");
    const held = pp.getByText(/50주/).first();
    const live = await empty.waitFor({ state: "hidden", timeout: 5000 }).then(() => true).catch(() => false);
    sp.ev("live-update", { what: "지갑 50주", ok: live });
    if (!live) {
      await sp.scrollTop();
      await sp.click(pp.getByRole("button", { name: "새로 읽기" }).first(), "새로 읽기");
      await empty.waitFor({ state: "hidden", timeout: 15000 }).catch(() => warn("휴대폰에 BRF-27 보유가 안 보임"));
    }
    await sp.reveal(held, 0.4).catch(() => {});
    await sp.box(held, "50주");
    await sp.hold(3500, "50주");
    sp.snap("wallet-50");
    await sc.stop();
    await sp.stop();
  },

  // T7 → #9 Transfer Hook 거부: issuer → investor-x 10주 (플랫폼 운영자)
  async t7() {
    const op = await openAs("operator", "/issue/launch");
    const pg = op.page;
    const row = pg.locator("li", { has: pg.getByRole("heading", { name: /비인가 지갑 전송/ }) }).first();
    await row.waitFor({ timeout: 30000 });
    await sleep(2500);
    const s = new Shot("t7-console", op);
    await s.start();
    await s.hold(1200);
    await s.reveal(row, 0.12, true);
    await s.hold(1500, "비인가 지갑 전송 · 10주");
    const w = expectWrite(pg, "/chain/transfers", { timeout: 240000 });
    await s.click(row.getByRole("button", { name: /^전송하기/ }), "전송하기");
    s.ev("wait-start", { what: "devnet 전송" });
    const r = await writeDone(w, "비인가 전송", { allowFail: true });
    s.ev("wait-end", { what: "devnet 전송" });
    const err = r.body?.chain?.error ?? r.body?.error ?? null;
    mark(`거부 응답 status=${r.status} source=${r.body?.chain?.source} error=${JSON.stringify(err).slice(0, 300)}`);
    await s.hold(1200);
    await s.reveal(row, 0.12, true).catch(() => {});
    await s.box(row, "거부 카드");
    await s.hold(5000, "거부 카드 · 6001");
    s.snap("rejected");
    await s.stop();
    if (err && err.layer && err.layer !== "hook") throw new Error(`거부 층이 hook 이 아님: ${JSON.stringify(err)}`);
  },

  // T8 → #10 사업비 인출 M1~M4: 발행인(SPC) 근거 체크 · "인출 요청" ↔ 신탁사 A "인출 승인"(확인 창 "인출 승인")
  //   두 화면을 함께 찍는다(영상은 M1 만 누름을 보이고 M2~M4 는 잘라 낸다. 녹화 · API 는 남김)
  async t8() {
    const is = await openAs("issuer", "/trust/drawdown");
    const tr = await openAs("trustee", "/trust/drawdown");
    const pi = is.page, pt = tr.page;
    await pi.getByRole("heading", { name: /사업비 인출 — 마일스톤/ }).waitFor({ timeout: 30000 });
    await pt.getByRole("heading", { name: /사업비 인출 — 마일스톤/ }).waitFor({ timeout: 30000 });
    await sleep(2500);
    const si = new Shot("t8-issuer", is);
    const st = new Shot("t8-trustee", tr);
    await st.start();
    await si.start();
    await si.point(pi.getByText("신탁 잔액(모의)").first(), "신탁 잔액 2,432,000,000", 0.3);
    await si.box(pi.getByText("신탁 잔액(모의)").first().locator(".."), "신탁 잔액 2,432,000,000");
    await si.hold(1800, "신탁 잔액 24.32억 · 사업비 인출 대기");
    si.snap("balance-before");
    const ms = TRUST0.drawdowns.map((d) => ({ m: d.milestone, no: d.no, evidence: d.evidence, amount: d.amount }));
    for (const [i, d] of ms.entries()) {
      const slow = i === 0; // M1 만 영상에 누름이 나온다
      // 발행인(SPC): 근거 모두 체크 → 인출 요청
      const form = pi.locator("fieldset").filter({ hasText: "근거 확인" }).first();
      if (i > 0) await si.waitOrReload(form, `M${d.no} 요청 칸`);
      await si.reveal(form, 0.35, true);
      await si.hold(slow ? 1200 : 400, `M${d.no} 근거 확인`);
      for (const e of d.evidence) {
        await si.click(form.getByRole("checkbox", { name: e.label, exact: true }), `근거 · ${e.label}`, { pre: slow ? 220 : 120 });
        await si.hold(slow ? 450 : 200);
      }
      const w = expectWrite(pi, "/drawdowns");
      await si.click(btn(pi, "인출 요청"), `M${d.no} 인출 요청`);
      await writeDone(w, `M${d.no} 인출 요청`);
      await si.hold(slow ? 2000 : 800, "요청됨 · 신탁 승인 대기");
      si.snap(`m${d.no}-requested`);
      // 신탁사 A: 인출 승인 → 확인 창 "인출 승인"
      const approve = btn(pt, "인출 승인").first();
      await st.waitOrReload(approve, `M${d.no} 인출 승인 단추`);
      await st.hold(slow ? 1200 : 400, `M${d.no} 신탁 승인 대기`);
      await st.click(approve, `M${d.no} 인출 승인`);
      const w2 = expectWrite(pt, new RegExp(`/api/v1/events/${EVENT}/drawdowns/${d.m}/approve$`));
      await st.confirm("인출 승인");
      await writeDone(w2, `M${d.no} 인출 승인`);
      if (slow) await st.box(pt.getByText("승인됨 · 인출").first(), "M1 승인됨 · 인출");
      await st.hold(slow ? 2000 : 800, `M${d.no} 승인됨 · 인출 · 금융사 A 확인(모의)`);
      st.snap(`m${d.no}-approved`);
    }
    // 끝 표: 사업비 24.32억 원 중 인출 24.32억 원 · 신탁 잔액 0원 · M4 누적 2,432,000,000원
    await st.scrollTop();
    await st.box(pt.getByText("신탁 잔액(모의)").first().locator(".."), "신탁 잔액 0");
    await st.hold(2500, "인출 합계 = 사업비 · 신탁 잔액 0");
    st.snap("all-top");
    const done = pt.getByRole("heading", { name: "인출 M1~M4 완료" });
    if (await done.count()) { await st.point(done, "인출 M1~M4 완료", 0.4); await st.hold(1500); }
    const cum = pt.getByText("2,432,000,000원").last();
    if (await cum.count()) { await st.reveal(cum, 0.45, true); await st.hold(2000, "M4 누적 2,432,000,000"); st.snap("m4-cumulative"); }
    await si.stop();
    await st.stop();
  },

  // T9 → #11 가상 판매 배치 4번 → 85%(플랫폼 운영자) → 신탁 계좌 매출금 집계 3,279,647,727(신탁사 A)
  async t9() {
    const op = await openAs("operator", "/operate/sales");
    const pg = op.page;
    await pg.getByRole("heading", { name: "가상 판매 배치" }).waitFor({ timeout: 30000 });
    await sleep(2500);
    const s = new Shot("t9-console", op);
    await s.start();
    await s.hold(2000, "매출 연동");
    for (let i = 0; i < 4; i++) {
      const b = pg.getByRole("button", { name: /^가상 판매 배치/ });
      if (!(await b.count())) { warn(`배치 단추가 없음(${i}회 뒤)`); break; }
      const w = expectWrite(pg, "/sales/batch");
      await s.click(b, `가상 판매 배치 ${i + 1}`);
      await writeDone(w, `판매 배치 ${i + 1}`);
      await s.hold(2200, `배치 ${i + 1}`);
    }
    await s.hold(1500, "85% · 두 기준선");
    s.snap("sold85");
    await s.stop();

    const tr = await openAs("trustee", "/trust/ledger");
    const pt = tr.page;
    await pt.getByRole("heading", { name: "신탁 원장" }).waitFor({ timeout: 30000 });
    await sleep(2000);
    const s2 = new Shot("t9-trustee", tr);
    await s2.start();
    await showLedger(s2, pt, {
      row: "매출금 집계", rowNote: "매출금 집계 4차 · 누적 판매율 85%",
      check: "매출금 집계 = 판매 원장(회수재원 + 로열티)", checkNote: "대사 일치 · 잔액 3,279,647,727",
    });
    await s2.stop();
  },

  // T10 → #12 정산 요청(발행인 SPC: "판매 마감을 확인했습니다" 체크 → "정산 요청")
  //        → 정산 확정(신탁사 A: "정산 확정" → 확인 창 "정산 확정") → 워터폴 · 정산 지급 원장 → 1주당 지급액(정산 · 분배 화면)
  async t10() {
    const is = await openAs("issuer", "/trust/settlement");
    const pi = is.page;
    const closed = pi.getByRole("checkbox", { name: "판매 마감을 확인했습니다" });
    await closed.waitFor({ timeout: 30000 });
    await sleep(2500);
    const s = new Shot("t10-issuer", is);
    await s.start();
    await s.hold(2000, "정산 근거 — 판매 마감 · 85% · 회수재원 · 사업비 · 신탁 매출금 집계");
    s.snap("basis");
    await s.click(closed, "판매 마감을 확인했습니다", { pre: 200 });
    await s.hold(600);
    const w = expectWrite(pi, "/settlement/request");
    await s.click(btn(pi, "정산 요청"), "정산 요청");
    const r = await writeDone(w, "정산 요청");
    mark(`정산 요청 근거 ${JSON.stringify(r.body?.settlementRequest?.evidence ?? r.body?.request?.evidence ?? null).slice(0, 300)}`);
    await s.hold(1500, "Checker 대기");
    const evid = pi.getByText("서버가 확인한 근거(요청 때)");
    if (await evid.count()) { await s.reveal(evid, 0.3, true); await s.box(evid.locator(".."), "서버가 확인한 근거 셋"); await s.hold(2200, "서버가 확인한 근거 셋"); s.snap("evidence"); }
    else warn("'서버가 확인한 근거' 칸 없음");
    const wf0 = pi.getByText(/서버가 계산한 미리보기입니다/).first();
    if (await wf0.count()) { await s.reveal(wf0, 0.7, true); await s.hold(2000, "워터폴 미리보기(저장 안 함)"); s.snap("preview"); }
    await s.stop();

    const tr = await openAs("trustee", "/trust/settlement");
    const pt = tr.page;
    await btn(pt, "정산 확정").waitFor({ timeout: 30000 });
    await sleep(2000);
    const s2 = new Shot("t10-trustee", tr);
    await s2.start();
    await s2.hold(1500, "정산 요청됨 · Checker 대기");
    // 백엔드가 확정 전 신탁 화면에도 워터폴 미리보기를 더하면(2026-12-07 진행 중) 여기서 보인다
    const pre = pt.getByText("회수재원 배분 순서(워터폴)").first();
    if (await pre.count()) {
      await s2.reveal(pre, 0.3, true); await s2.hold(2500, "확정 전 워터폴(미리보기)"); s2.snap("pre-waterfall");
      const pu = pt.getByText(/1주당 [0-9,]+원/).first();
      if (await pu.count()) { await s2.point(pu, "관객 선순위 · 1주당 11,848원(미리보기)", 0.6); await s2.box(pu, "1주당 11,848원(미리보기)"); await s2.hold(2000); s2.snap("pre-per-unit"); }
      await s2.scrollTop();
    }
    else mark("확정 전 신탁 화면에 워터폴 없음(백엔드 더하기 전)");
    await s2.click(btn(pt, "정산 확정"), "정산 확정");
    const w2 = expectWrite(pt, "/settle");
    await s2.confirm("정산 확정");
    const r2 = await writeDone(w2, "정산 확정");
    mark(`정산 확정 confirmedBy=${JSON.stringify(r2.body?.settlement?.confirmedBy ?? null)} perUnit=${r2.body?.settlement?.investor?.perUnit ?? ""}`);
    await s2.hold(2000, "정산이 확정됐습니다");
    s2.snap("confirmed");
    const wf = pt.getByText("회수재원 배분 순서(워터폴)").first();
    if (await wf.count()) { await s2.reveal(wf, 0.25, true); await s2.hold(2500, "워터폴 · 확정된 정산"); s2.snap("waterfall"); }
    else warn("확정 뒤 워터폴 없음");
    const pay = pt.getByRole("heading", { name: "정산 지급 — 신탁 원장" });
    if (await pay.count()) { await s2.reveal(pay, 0.15, true); await s2.box(pt.locator("tr").filter({ hasText: "부산 축제기금 지급" }).last(), "정산 뒤 신탁 잔액 1,895,770,739"); await s2.hold(3000, "신탁 지급 넷 · 잔액 1,895,770,739"); s2.snap("payouts"); }
    else warn("'정산 지급 — 신탁 원장' 없음");
    // 1주당 지급액은 정산 · 분배 화면(② 투자자 배분)에 있다 — 신탁사 계정으로 읽기만
    await s2.click(nav(pt, /^정산 · 분배/), "정산 · 분배");
    const per = pt.getByText("1주당 지급액", { exact: true }).first();
    await per.waitFor({ timeout: 30000 }).catch(() => warn("'1주당 지급액' 없음"));
    if (await per.count()) {
      await s2.reveal(per, 0.55, true);
      await s2.box(pt.locator("tr", { has: per }).first(), "1주당 지급액 11,848");
      await s2.hold(3000, "관객 선순위 지급 합계 1,895,770,739 · 1주당 11,848");
      s2.snap("per-unit");
    }
    await s2.stop();
  },

  // T11 → #13 · #14 · #15 분배(vKRW) · 신탁 원장 끝전 → 휴대폰 지갑 → 소각(공급량 0) — 나란히 (플랫폼 운영자)
  async t11() {
    const op = await openAs("operator", "/operate/settlement");
    const ph = await openAs("investor-b", "/wallet", { phone: true });
    const pc = op.page, pp = ph.page;
    await btn(pc, "분배 실행").waitFor({ timeout: 30000 });
    await pp.getByRole("heading", { name: "보유 종목" }).waitFor({ timeout: 30000 });
    await sleep(2500);
    const sc = new Shot("t11-console", op);
    const sp = new Shot("t11-phone", ph);
    await sp.start();
    await sc.start();
    // #12 끝을 운영자 화면으로 바꿔 쓸 때를 위한 1주당 지급액(대체)
    const per = pc.getByText("1주당 지급액", { exact: true }).first();
    if (await per.count()) { await sc.reveal(per, 0.55, true); await sc.hold(2000, "1주당 지급액 11,848"); sc.snap("per-unit"); await sc.scrollTop(); }
    await sc.hold(1000);
    await sc.click(btn(pc, "분배 실행"), "분배 실행");
    const w = expectWrite(pc, "/distribute", { timeout: 300000 });
    await sc.confirm("분배 실행");
    sc.ev("wait-start", { what: "devnet 분배" });
    const r = await writeDone(w, "분배");
    sc.ev("wait-end", { what: "devnet 분배" });
    mark(`분배 응답 ${JSON.stringify(r.body).slice(0, 400)}`);
    mark(`신탁 지급 ${JSON.stringify((r.body?.ledgerPayments ?? r.body?.settlement?.ledgerPayments ?? []).map((x) => [x.label ?? x.to, x.amount, x.status?.label]))}`);
    await sc.hold(1500);
    const dist = pc.getByText("분배 — 보유자별 서명").first();
    if (await dist.count()) { await sc.reveal(dist, 0.12, true); await sc.hold(3000, "부분 소각 · 1주당 11,848 vKRW · 보유자 서명"); sc.snap("distributed"); }
    const rowB = pc.getByText("investor-b", { exact: true }).first();
    if (await rowB.count()) { await sc.reveal(rowB, 0.5); await sc.box(pc.locator("tr", { has: rowB }).first(), "B 50주 · 592,400"); await sc.hold(1500, "B 50주 · 592,400"); }
    // 오른쪽 "워터폴 결과 — 누가 받나": 금융사 후순위 · 운영사 성과보수 · 부산시 환원 = 신탁 지급(모의)
    const off = pc.getByRole("heading", { name: "워터폴 결과 — 누가 받나" });
    if (await off.count()) { await sc.reveal(off, 0.1, true); await sc.hold(3000, "신탁 지급(모의) 셋"); sc.snap("offchain"); }
    else warn("'워터폴 결과 — 누가 받나' 없음");
    // 신탁 원장 끝: 관객 선순위 분배 줄 · 잔액 90,739(끝전) · 대사 "청산 뒤 잔액 = 끝전(dust)"
    await sc.click(nav(pc, /^신탁 계좌/), "신탁 계좌");
    await pc.getByRole("heading", { name: "신탁 원장" }).waitFor({ timeout: 30000 });
    await sleep(800);
    const last = pc.getByText("관객 선순위 분배", { exact: true }).last();
    if (await last.count()) { await sc.reveal(last, 0.5, true); await sc.box(pc.locator("tr", { has: last }).last(), "관객 선순위 분배 · 잔액 90,739"); await sc.hold(3000, "관객 선순위 분배 · 잔액 90,739"); sc.snap("ledger-dust"); }
    else warn("원장 '관객 선순위 분배' 줄 없음");
    const close = pc.getByText("청산 뒤 잔액 = 끝전(dust)", { exact: true }).first();
    if (await close.count()) { await sc.reveal(close, 0.4, true); await sc.hold(2000, "대사 일치 · 끝전"); sc.snap("ledger-closing"); }
    // 휴대폰 지갑
    const card = pp.getByText(/정산 분배 · 1주당/).first();
    const live = await card.waitFor({ timeout: 5000 }).then(() => true).catch(() => false);
    sp.ev("live-update", { what: "분배 카드", ok: live });
    if (!live) {
      await sp.scrollTop();
      await sp.click(pp.getByRole("button", { name: "새로 읽기" }).first(), "새로 읽기");
      await card.waitFor({ timeout: 15000 }).catch(() => warn("휴대폰 분배 카드가 안 보임"));
    }
    await sp.reveal(card, 0.3, true).catch(() => {});
    await sp.box(card, "분배 카드 592,400");
    await sp.hold(3500, "분배 카드 592,400");
    sp.snap("wallet-dist");
    await sp.click(pp.getByRole("link", { name: "내 투자" }).first(), "내 투자");
    await sp.hold(3000, "내 투자");
    sp.snap("portfolio-before-burn");
    // 소각(정산 · 분배 화면으로 돌아가서)
    await sc.click(nav(pc, /^정산 · 분배/), "정산 · 분배");
    const burnBtn = btn(pc, "소각 실행");
    await burnBtn.waitFor({ timeout: 30000 });
    await sleep(600);
    await sc.click(burnBtn, "소각 실행");
    const w2 = expectWrite(pc, "/close", { timeout: 300000 });
    await sc.confirm("소각 실행");
    sc.ev("wait-start", { what: "devnet 소각" });
    const r2 = await writeDone(w2, "소각");
    sc.ev("wait-end", { what: "devnet 소각" });
    mark(`소각 응답 ${JSON.stringify(r2.body).slice(0, 400)}`);
    await sc.hold(1000);
    const supply = pc.getByRole("heading", { name: "공급량", exact: true });
    if (await supply.count()) await sc.reveal(supply, 0.25, true);
    await sc.box(supply.locator(".."), "공급량 0주");
    await sc.hold(4000, "공급량 0");
    sc.snap("burned");
    await sp.page.reload({ waitUntil: "domcontentloaded" });
    await sp.hold(3000, "끝난 종목");
    sp.snap("portfolio-closed");
    await sc.stop();
    await sp.stop();
  },

  // T12 → #16 Solana Explorer 운영 지갑 기록(읽기만)
  async t12() {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 810 }, deviceScaleFactor: DSF, locale: "en-US" });
    const page = await ctx.newPage();
    const tab = { ctx, page, username: "explorer", phone: false };
    await page.goto(`https://explorer.solana.com/address/${AUTHORITY}?cluster=devnet`, { waitUntil: "domcontentloaded" });
    await page.getByText(/Transaction History|History/).first().waitFor({ timeout: 60000 });
    await sleep(8000);
    const sigs = await rpc("getSignaturesForAddress", [AUTHORITY, { limit: 20, commitment: "finalized" }]);
    saveJson("chain/authority-signatures.json", sigs);
    const s = new Shot("t12-explorer", tab);
    await s.start();
    await s.hold(1500);
    const refresh = page.getByRole("button", { name: /Refresh/ }).first();
    if (await refresh.count()) { await s.click(refresh, "Refresh"); await s.hold(4000, "새로 읽음"); }
    else warn("Refresh 단추 없음");
    const top = sigs[0]?.signature;
    if (top) {
      const link = page.getByRole("link", { name: new RegExp(`^${top.slice(0, 8)}`) }).first();
      if (await link.count()) { await s.point(link, "맨 위 서명", 0.4); await s.hold(3000, "맨 위 = 소각"); s.snap("top"); }
      else warn(`맨 위 서명 ${top.slice(0, 8)} 링크가 화면에 없음`);
    }
    const failed = sigs.find((x) => x.err);
    if (failed) {
      const fl = page.getByRole("link", { name: new RegExp(`^${failed.signature.slice(0, 8)}`) }).first();
      if (await fl.count()) { await s.point(fl, "Failed 줄", 0.5); await s.hold(3000, "Failed = Hook 거부"); s.snap("failed"); }
      else warn(`Failed 서명 ${failed.signature.slice(0, 8)} 링크가 화면에 없음`);
    } else warn("최근 20개에 Failed 없음");
    if (top) {
      const link = page.getByRole("link", { name: new RegExp(`^${top.slice(0, 8)}`) }).first();
      if (await link.count()) {
        await s.click(link, "맨 위 서명 열기");
        await page.waitForURL(/\/tx\//, { timeout: 30000 }).catch(() => warn("거래 화면으로 안 넘어감"));
        await sleep(6000);
        await s.hold(3500, "거래 화면");
        s.snap("tx");
      }
    }
    await s.stop();
  },

  // T11b → #14 뒤쪽: 투자자 B 내 투자 "끝난 종목" BRF-27 카드(분배금 · 투자원금). 읽기만
  async t11b() {
    const ph = await openAs("investor-b", "/portfolio", { phone: true });
    const sp = new Shot("t11b-phone", ph);
    await sp.start();
    await sp.hold(1500, "내 투자");
    const head = ph.page.getByText(/^끝난 종목/).first();
    await sp.reveal(head, 0.12, true);
    await sp.hold(1200, "끝난 종목");
    const card = ph.page.getByText("부산국제록페스티벌 2027").last();
    if (await card.count()) {
      const box = card.locator("xpath=ancestor::*[self::a or self::article or self::li or self::section][1]");
      await sp.box((await box.count()) ? box.first() : card, "끝난 종목 BRF-27");
    }
    await sp.hold(4000, "분배금 · 투자원금");
    sp.snap("closed-card");
    await sp.stop();
  },

  // T12b → #16 뒤쪽: Hook 거부 거래(실패) 화면(읽기만). 서명은 이 런의 T7 응답에서
  // T13 → #3 끝 승인본 내려받기(v1.3, 사용자 12-08). 시험 스택(Vite 3082 → API 18401)에서만 찍는다 — 운영에 이 기능이 오르기 전이라.
  // 증권사 A 화면 /issue/filing 오른쪽 맨 위 "승인 완료 · 승인본 내려받기 · v3" 카드: Word 를 눌러 저장 → "…docx 을 내려받았습니다." 한 줄 →
  // PDF · 인쇄본(새 탭)을 누른다. 새 탭(인쇄본)은 따로 짧게 찍는다. 받은 docx 는 확인용으로 녹화 폴더 밖(DL_CHECK_DIR)에만 둔다.
  async t13() {
    const tab = await openAs("broker", "/issue/filing");
    const pg = tab.page;
    const word = pg.getByRole("button", { name: "Word (.docx) · 수정 가능", exact: true });
    await word.waitFor({ timeout: 30000 });
    await pg.waitForFunction(() => { const b = [...document.querySelectorAll("button")].find((x) => x.textContent.includes("Word (.docx)")); return b && !b.disabled && !b.getAttribute("aria-busy"); }, null, { timeout: 30000 }).catch(() => warn("Word 단추가 준비됐는지 못 봄"));
    await sleep(2500);
    const s = new Shot("t13-console", tab);
    await s.start();
    await s.hold(1500, "승인 완료 · 승인본 내려받기 카드");
    s.snap("card");
    const dl = pg.waitForEvent("download", { timeout: 20000 });
    await s.click(word, "Word (.docx) · 수정 가능", { pre: 250 });
    const d = await dl;
    mark(`내려받음 ${d.suggestedFilename()}`);
    if (process.env.DL_CHECK_DIR) await d.saveAs(path.join(process.env.DL_CHECK_DIR, d.suggestedFilename())).catch((e) => warn(`docx 저장 못 함 ${e}`));
    const done = pg.getByText(/을 내려받았습니다\./).first();
    await done.waitFor({ timeout: 10000 }).catch(() => warn("내려받음 한 줄이 안 보임"));
    await s.box(done, "docx 내려받음 한 줄");
    await s.hold(1800, "내려받음 한 줄");
    s.snap("word");
    const pdf = pg.getByRole("link", { name: /PDF · 인쇄본/ }).first();
    const pop = tab.ctx.waitForEvent("page", { timeout: 20000 });
    await s.click(pdf, "PDF · 인쇄본", { pre: 250 });
    const p2 = await pop;
    await s.hold(1500, "PDF 새 탭 열림");
    s.snap("pdf-click");
    await s.stop();
    await p2.waitForLoadState("domcontentloaded");
    await p2.getByRole("article", { name: "증권신고서 인쇄본" }).waitFor({ timeout: 30000 }).catch(() => warn("인쇄본 글이 안 보임"));
    await sleep(2500);
    const s2 = new Shot("t13-print", { ctx: tab.ctx, page: p2, username: "broker", phone: false });
    await s2.start();
    await s2.hold(3500, "인쇄본(새 탭)");
    s2.snap("print");
    await s2.stop();
  },
  async t12b() {
    const f = path.join(P, IS_LIVE ? "rec/v7" : "rec/v7-rehearsal", "t7/api/01-POST-events_BRF27_chain_transfers.json");
    const sig = JSON.parse(fs.readFileSync(f, "utf8")).body.chain.signature;
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 810 }, deviceScaleFactor: DSF, locale: "en-US" });
    const page = await ctx.newPage();
    const tab = { ctx, page, username: "explorer", phone: false };
    await page.goto(`https://explorer.solana.com/tx/${sig}?cluster=devnet`, { waitUntil: "domcontentloaded" });
    await page.getByText(/Program Error/).first().waitFor({ timeout: 60000 });
    await sleep(4000);
    const s = new Shot("t12b-explorer-tx", tab);
    await s.start();
    await s.hold(1200, "실패 거래 화면");
    const res = page.getByText(/Program Error/).first();
    await s.point(res, "Status · Error · Program Error", 0.35);
    await s.box(page.locator("tr").filter({ hasText: "Status" }).first(), "Status · Error");
    await s.hold(3000, "실패 거래");
    s.snap("result");
    const tabLogs = page.getByText("Programs & Logs", { exact: true }).first();
    if (await tabLogs.count()) { await s.click(tabLogs, "Programs & Logs"); await s.hold(2500); }
    else warn("Programs & Logs 탭 없음");
    const log = page.getByText(/BUSTAR_HOOK_REJECT/).first();
    if (await log.count()) { await s.reveal(log, 0.45, true); await s.box(log, "BUSTAR_HOOK_REJECT"); await s.hold(3000, "Hook 거부 로그"); s.snap("hook-log"); }
    else { warn("BUSTAR_HOOK_REJECT 로그 줄 없음"); s.snap("logs"); }
    const e6001 = page.getByText(/Error Number: 6001|RecipientNotWhitelisted/).first();
    if (await e6001.count()) { await s.reveal(e6001, 0.45); await s.box(e6001, "6001 RecipientNotWhitelisted"); await s.hold(2500, "6001"); s.snap("6001"); }
    await s.stop();
  },
};

// =====================================================================
// 실행
// =====================================================================
let failed = null;
try {
  const before = await eventState("before");
  TRUST0 = before._trust;
  const bal0 = await authorityBalance();
  const { _trust, ...beforeLog } = before;
  takeLog.before = beforeLog; takeLog.balanceBefore = bal0;
  console.log(`[${TAKE}] ${IS_LIVE ? "운영" : "리허설"} ${ADMIN} · 시작 상태 ${before.status}(${before.label}) 신탁 ${JSON.stringify(before.trust)} allowed=${before.allowed?.join(",")} 운영 지갑 ${bal0} SOL`);
  if (!PRE[TAKE](before)) throw new Error(`시작 상태가 ${TAKE} 조건과 다름: ${JSON.stringify(beforeLog)}`);
  if (bal0 < 2.1 && TAKE !== "t13") throw new Error(`운영 지갑 ${bal0} SOL — 2 SOL 가까이라 멈춤`); // t13 은 체인 쓰기 없음
  if (CHECK_ONLY) { console.log("--check: 녹화하지 않음"); }
  else await TAKES[TAKE]();
} catch (e) {
  failed = String(e?.stack || e);
  console.log("FAIL", failed);
} finally {
  for (const s of shots) await s.stop().catch(() => {});
  await browser.close().catch(() => {});
}
if (!CHECK_ONLY) {
  for (const s of shots) {
    try { const f = s.build(); if (f) console.log("영상", path.relative(P, f), `${s.frames.length}프레임`); } catch (e) { warn(`${s.name} 굽기 실패 ${e}`); }
  }
  const after = await eventState("after").catch((e) => ({ error: String(e) }));
  const { _trust, ...afterLog } = after;
  takeLog.after = afterLog;
  takeLog.balanceAfter = await authorityBalance().catch(() => null);
  takeLog.failed = failed;
  takeLog.endedAt = new Date().toISOString();
  saveJson("take.json", takeLog);
  console.log(JSON.stringify({ take: TAKE, after: takeLog.after, balance: [takeLog.balanceBefore, takeLog.balanceAfter], writes: takeLog.writes.map((w) => `${w.who} ${w.m} ${w.u}`), blocked: takeLog.blocked.map((w) => `${w.who} ${w.m} ${w.u}`), warns: takeLog.warns.map((w) => w.msg), failed: failed?.split("\n")[0] ?? null }, null, 1));
}
process.exit(failed ? 1 : 0);
