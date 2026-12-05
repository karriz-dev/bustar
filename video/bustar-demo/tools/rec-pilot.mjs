// 견본(파이프라인 시험) 녹화 — 백오피스 ① STAR Score 에서 보강 토글 두 개를 끄는 장면 하나.
// 보강 토글은 POST /events/{id}/score/reinforce 를 부르는데, 저장하지 않는 비교 계산이다(api.md §4.10,
// backend internal/api/events.go reinforce — 2026-12-05 코드로 확인). 그 밖의 쓰기 요청은 모두 막는다.
// "구조 설계 확정" · "AI 근거 만들기" · "다시 채점" 은 누르지 않는다.
//
// 방식: CDP 화면 방송(JPEG) 프레임 + 조작 기록(커서 · 클릭 · 스크롤, 방송 시작 기준 초) → ffmpeg 로 30fps H.264.
// 헤드리스에는 커서가 찍히지 않으므로 구성(HyperFrames)에서 조작 기록으로 커서와 클릭 고리를 그린다.
// 계정 비밀번호는 환경변수 BUSTAR_DEMO_PW 로만(파일 · 로그에 적지 않음), 토큰은 메모리에만.
// 사용: BUSTAR_DEMO_PW=… node tools/rec-pilot.mjs
// 결과: rec/pilot/{frames/,events.json,pilot-rec.mp4}, 견본 구성에 넣을 사본은 pilot/assets/rec/
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";

const require = createRequire("/workspace/stp/mint/admin/package.json"); // 이 PC 의 Playwright 1.64(설치 안 함)
const { chromium } = require("playwright");

const P = new URL("..", import.meta.url).pathname;
const OUT = path.join(P, "rec/pilot");
const ADMIN = "https://bustar-admin.carl-lee.dev";
const EVENT_ID = "e0000000-0000-4000-8000-000000000027"; // WAVE-27 시드 ID(api.md §7)
const VIEW = { width: 1920, height: 1080 };
const DSF = 2;
const ENC = { width: 2560, height: 1440 };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, "frames"), { recursive: true });

// ---- 세션(메모리) ----
const pw = process.env.BUSTAR_DEMO_PW;
if (!pw) throw new Error("BUSTAR_DEMO_PW 가 없습니다");
const lr = await fetch(`${ADMIN}/api/v1/auth/login`, {
  method: "POST", headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ username: "issuer", password: pw }),
});
const sess = await lr.json();
if (!sess.accessToken) throw new Error(`로그인 실패 ${lr.status}`);
const api = (p) => fetch(`${ADMIN}/api/v1${p}`, { headers: { Authorization: `Bearer ${sess.accessToken}` } }).then((r) => r.json());
const stateOf = async () => {
  const e = await api(`/events/${EVENT_ID}`);
  return { status: e.status?.code, inputVersion: e.inputVersion, latestScore: e.latestScore?.total, latestKind: e.latestScore?.kind, updatedAt: e.updatedAt };
};
const before = await stateOf();

// ---- 기록 ----
const events = [];
let t0 = null; // 방송 첫 프레임의 시각(초, CDP timestamp)
const frames = [];
const now = () => Date.now() / 1000;
let wall0 = null;
const ev = (type, data = {}) => events.push({ t: +(now() - wall0).toFixed(3), type, ...data });

const browser = await chromium.launch({ args: ["--hide-scrollbars"] });
const ctx = await browser.newContext({ viewport: VIEW, deviceScaleFactor: DSF, locale: "ko-KR", timezoneId: "Asia/Seoul" });
const ALLOW = [/\/api\/v1\/events\/[^/]+\/score\/reinforce$/];
const blocked = [];
await ctx.route("**/*", (route) => {
  const q = route.request();
  const u = q.url().split("?")[0];
  if (["GET", "HEAD", "OPTIONS"].includes(q.method())) return route.continue();
  if (ALLOW.some((re) => re.test(u))) { if (wall0) ev("api-write-allowed", { url: u.replace(ADMIN, "") }); return route.continue(); }
  blocked.push({ m: q.method(), u: u.replace(ADMIN, "") });
  return route.abort();
});
await ctx.addInitScript((v) => sessionStorage.setItem("bustar-admin-session", JSON.stringify({ state: v, version: 2 })),
  { token: sess.accessToken, user: sess.user, expiresAt: sess.expiresAt });
const page = await ctx.newPage();
let reloads = 0;
page.on("framenavigated", (f) => { if (f === page.mainFrame() && wall0) { reloads++; ev("navigated", { url: f.url() }); } });

await page.goto(`${ADMIN}/issue/score`, { waitUntil: "networkidle" });
await page.getByText("종합 점수").first().waitFor({ timeout: 20000 });
await sleep(1500);
await page.evaluate(() => document.querySelector("main")?.scrollTo(0, 0));
await sleep(300);

const ins = page.getByRole("switch", { name: /우천/ }).or(page.getByLabel(/우천/)).first();
const pre = page.getByRole("switch", { name: /협찬 선입금/ }).or(page.getByLabel(/협찬 선입금/)).first();
const panelHead = page.getByRole("heading", { name: "보강 시뮬레이션" });

// ---- 방송 시작 ----
const cdp = await ctx.newCDPSession(page);
cdp.on("Page.screencastFrame", async (f) => {
  const name = `f${String(frames.length).padStart(5, "0")}.jpg`;
  fs.writeFileSync(path.join(OUT, "frames", name), Buffer.from(f.data, "base64"));
  frames.push({ name, t: f.metadata.timestamp });
  await cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {});
});
wall0 = now();
await cdp.send("Page.startScreencast", { format: "jpeg", quality: 92, maxWidth: VIEW.width * DSF, maxHeight: VIEW.height * DSF, everyNthFrame: 1 });
ev("start");

let mouse = { x: 1500, y: 620 };
await page.mouse.move(mouse.x, mouse.y);
ev("cursor", { x: mouse.x, y: mouse.y });
await sleep(2200); // 78점 점수판을 보여 주는 정지

// 보강 패널이 화면 가운데 오도록 본문을 부드럽게 내린다(실제 스크롤).
const headY = (await panelHead.boundingBox()).y;
const target = await page.evaluate((dy) => {
  const m = document.querySelector("main");
  return Math.max(0, Math.round(m.scrollTop + dy));
}, headY - 300);
ev("scroll-start", { to: target });
await page.evaluate((top) => document.querySelector("main").scrollTo({ top, behavior: "smooth" }), target);
await sleep(1100);
ev("scroll-end");
await sleep(400);

async function toggle(loc, label) {
  const b = await loc.boundingBox();
  const x = Math.round(b.x + b.width / 2), y = Math.round(b.y + b.height / 2);
  ev("move-start", { from: mouse, x, y, label });
  await page.mouse.move(x, y, { steps: 24 });
  mouse = { x, y };
  ev("move-end", { x, y });
  await sleep(250);
  ev("click", { x, y, label });
  await page.mouse.click(x, y);
}
await toggle(ins, "우천 · 취소 보험 가입");
await sleep(1500);
await toggle(pre, "협찬 선입금 확정");
await page.getByText(/합계 78 → 72/).waitFor({ timeout: 10000 }).catch(() => ev("warn", { msg: "합계 78 → 72 가 보이지 않음" }));
ev("result-visible");
await sleep(4200); // 결과(78 → 72)를 읽을 시간 — 내레이션이 끝날 때까지
ev("end");
await cdp.send("Page.stopScreencast");
const endWall = now();
await sleep(300);

// 화면 글 확인(가상 데이터 고지가 보이는가, 결과 문구)
const mainText = (await page.locator("main").innerText()).replace(/\s+/g, " ");
const after = await stateOf();
await fetch(`${ADMIN}/api/v1/auth/logout`, { method: "POST", headers: { Authorization: `Bearer ${sess.accessToken}` } }).catch(() => {});
await browser.close();

// ---- 30fps 로 굽기(화면 방송은 화면이 바뀔 때만 프레임을 준다 — 시각으로 길이를 매긴다) ----
// CDP 의 frame.metadata.timestamp 는 벽시계 초(Date.now()/1000 과 같은 기준).
// ffconcat 의 duration 방식은 프레임이 30fps 보다 촘촘하면 길이가 늘어났다(10.6초 → 14.6초, 2026-12-05).
// 그래서 출력 프레임 k(시각 k/30)마다 "그 시각까지 들어온 마지막 방송 프레임"을 골라 번호 붙은 목록을 만든다 → 길이 = N/30 정확.
const tEnd = endWall;
const seqDir = path.join(OUT, "seq");
fs.rmSync(seqDir, { recursive: true, force: true });
fs.mkdirSync(seqDir);
const N = Math.round((tEnd - frames[0].t) * 30);
let j = 0;
for (let k = 0; k < N; k++) {
  const at = frames[0].t + k / 30;
  while (j + 1 < frames.length && frames[j + 1].t <= at) j++;
  fs.symlinkSync(path.join(OUT, "frames", frames[j].name), path.join(seqDir, `${String(k).padStart(6, "0")}.jpg`));
}
const mp4 = path.join(OUT, "pilot-rec.mp4");
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", "30", "-i", path.join(seqDir, "%06d.jpg"),
  "-vf", `scale=${ENC.width}:${ENC.height}:flags=lanczos,format=yuv420p`, "-c:v", "libx264", "-crf", "16", "-preset", "medium",
  "-g", "30", "-movflags", "+faststart", mp4]);
// 첫 프레임 시각과 조작 기록의 기준(wall0)의 차이 — 구성에서 커서 시각을 맞출 때 쓴다(보통 0.0x 초).
const offset = +(frames[0].t - wall0).toFixed(3);
const log = {
  recordedAt: new Date().toISOString(), view: VIEW, dsf: DSF, encoded: ENC, frames: frames.length,
  firstFrameOffset: offset, duration: +(tEnd - frames[0].t).toFixed(3), reloads, blocked,
  dataBefore: before, dataAfter: after, dataUnchanged: JSON.stringify(before) === JSON.stringify(after),
  resultTextFound: /합계 78 → 72/.test(mainText), disclosureFound: /가상 데이터 · 모의 연동 · 원금 비보장/.test(mainText),
  events,
};
fs.writeFileSync(path.join(OUT, "events.json"), JSON.stringify(log, null, 1));
console.log(JSON.stringify({ ...log, events: events.length }, null, 1));
