// 데모 리셋(플랫폼 운영자) — 리허설 시작(`subscription`)과 끝(`default`)에만 쓴다. DB 만 되돌린다(체인 거래 없음, api.md §7).
// 사용: BUSTAR_DEMO_PW=… BUSTAR_ADMIN_URL=<시험 콘솔 주소> node tools/reset-v7.mjs <default|subscription>
// 운영 주소는 메인 세션 신호 뒤 BUSTAR_LIVE_GO=1 일 때만. 비밀번호는 환경변수로만 받고 출력하지 않는다.
const LIVE_ADMIN = "https://bustar-admin.carl-lee.dev";
const ADMIN = (process.env.BUSTAR_ADMIN_URL || LIVE_ADMIN).replace(/\/$/, "");
const IS_LIVE = new URL(ADMIN).host === new URL(LIVE_ADMIN).host;
const preset = process.argv[2];
if (!["default", "subscription"].includes(preset || "")) throw new Error("프리셋: default | subscription");
if (IS_LIVE && process.env.BUSTAR_LIVE_GO !== "1") throw new Error("운영 주소 리셋은 메인 세션 신호 뒤 BUSTAR_LIVE_GO=1 로만");
const pw = process.env.BUSTAR_DEMO_PW;
if (!pw) throw new Error("BUSTAR_DEMO_PW 가 없습니다");

const login = await fetch(`${ADMIN}/api/v1/auth/login`, {
  method: "POST", headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ username: "operator", password: pw }),
}).then((r) => r.json());
if (!login.accessToken) throw new Error("운영자 로그인 실패");
const r = await fetch(`${ADMIN}/api/v1/admin/demo/reset`, {
  method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${login.accessToken}` },
  body: JSON.stringify({ preset }),
});
const body = await r.json().catch(() => null);
console.log(JSON.stringify({ admin: ADMIN, live: IS_LIVE, status: r.status, preset: body?.preset, events: body?.events, statuses: body?.statuses, chainReset: body?.chainReset }, null, 1));
if (r.status >= 300) process.exit(1);
