// 모션그래픽 장면 만들기: v7/src/mg-*.html(원본) + v7/lib/mg-lib.{js,css} + 값 파일 → v7/compositions/mg-*.html
// 값은 장면 스크립트에 그대로 구워 넣는다(HyperFrames 는 렌더 중 네트워크 읽기를 허용하지 않는다).
// 사용: node tools/mg-sync.mjs [값 파일]   (기본: v7/assets/mg/values.json, 없으면 멈춤. 자리표시로 만들 때만 v7/mg-values.placeholder.json 을 준다)
import fs from "node:fs";
import path from "node:path";
import { MG_XFADE } from "./film-plan.mjs";

const P = new URL("../v7/", import.meta.url).pathname;
const valuesPath = process.argv[2] || path.join(P, "assets/mg/values.json");
if (!fs.existsSync(valuesPath)) throw new Error(`값 파일이 없습니다: ${valuesPath}`);
const V = JSON.parse(fs.readFileSync(valuesPath, "utf8"));

// 빠진 값이 하나라도 있으면 멈춘다(손으로 숫자를 적지 않는다)
const need = ["valuesSource", "steps", "supply", "mint6", "issuerRemain", "a.units", "a.pk6", "a.payout", "b.units", "b.pk6", "b.payout",
  "hook.amount", "hook.x6", "hook.customCode", "hook.code", "hook.sig6", "trust.account", "trust.trustee", "trust.payee", "trust.balanceBefore", "trust.balanceAfter", "drawdown", "waterfall.recoveryPool", "waterfall.capex", "waterfall.steps",
  "waterfall.seniorPayout", "waterfall.seniorUnits", "waterfall.perUnit", "ledger", "burn.preBurn", "burn.remain", "burn.supplyAfter", "burn.sig6",
  "rects.mg3Gate1", "rects.mg3Gate2", "rects.mgTTo", "rects.mg5To", "rects.mg6To", "end.title", "end.web", "end.admin", "end.repo", "end.disclaimer1", "end.disclaimer2"];
const get = (o, k) => k.split(".").reduce((a, x) => (a == null ? a : a[x]), o);
const missing = need.filter((k) => get(V, k) == null);
if (missing.length) throw new Error(`값이 빠졌습니다: ${missing.join(", ")}`);
if (V.steps.length !== 5 || V.waterfall.steps.length !== 8) throw new Error("steps 5개 · waterfall.steps 8개여야 합니다");
const wsum = V.waterfall.steps.reduce((a, b) => a + b, 0);
if (wsum !== V.waterfall.recoveryPool) throw new Error(`워터폴 합 ${wsum} ≠ 회수재원 ${V.waterfall.recoveryPool}`);
if (V.supply - V.a.units - V.b.units !== V.issuerRemain) throw new Error("공급량 − A − B ≠ 발행인 잔량");
if (V.drawdown.length !== 4 || V.drawdown.some((d) => !d.m || !d.when || !d.label || !(d.amount > 0))) throw new Error("drawdown 은 M1~M4 네 줄(m · when · label · amount)이어야 합니다");
const dsum = V.drawdown.reduce((a, d) => a + d.amount, 0);
if (dsum !== V.waterfall.capex) throw new Error(`인출 합 ${dsum} ≠ 사업비 ${V.waterfall.capex}`);
if (V.trust.balanceBefore - dsum !== V.trust.balanceAfter) throw new Error(`신탁 잔액 ${V.trust.balanceBefore} − 인출 합 ${dsum} ≠ 인출 뒤 잔액 ${V.trust.balanceAfter}`);
for (const l of V.ledger) if (l.parts && l.parts.reduce((a, x) => a + x.amount, 0) !== l.amount) throw new Error(`${l.name}: 나눈 금액 합 ≠ ${l.amount}`);
if (V.valuesSource !== "run") console.log(`주의: valuesSource=${V.valuesSource} — 장면에 "자리표시 값" 칩이 보입니다(녹화 런 값이 아님)`);

const lib = fs.readFileSync(path.join(P, "lib/mg-lib.js"), "utf8").trim();
const css = fs.readFileSync(path.join(P, "lib/mg-lib.css"), "utf8").trim();
const fill = (src, map) => {
  let s = src
    .replace(/\/\* MG-CSS:BEGIN \*\/[\s\S]*?\/\* MG-CSS:END \*\//, () => `/* MG-CSS:BEGIN */\n${css.replace("/* MG-CSS:END */", "").trim()}\n/* MG-CSS:END */`)
    .replace(/\/\* MG-LIB:BEGIN \*\/[\s\S]*?\/\* MG-LIB:END \*\//, () => `/* MG-LIB:BEGIN */\n${lib.replace(/\/\* MG-LIB:END \*\//, "").trim()}\n/* MG-LIB:END */`)
    .replace(/\/\* MG-VALUES \*\/[\s\S]*?\/\* MG-VALUES:END \*\//, () => `/* MG-VALUES */ ${JSON.stringify(V)} /* MG-VALUES:END */`);
  for (const [k, v] of Object.entries(map)) s = s.split(`{{${k}}}`).join(String(v));
  // 본편(film: true)에서는 틀 안 "녹화 자리" 글을 지운다(틀이 끝나면 실제 녹화가 같은 자리에 온다)
  if (V.film) s = s.replace(/<div class="mg-frame-label"[^>]*>[^<]*<\/div>/g, "");
  if (/\{\{[A-Z_]+\}\}/.test(s)) throw new Error(`채우지 않은 자리: ${s.match(/\{\{[A-Z_]+\}\}/)[0]}`);
  return `<!-- 만든 파일: tools/mg-sync.mjs (${path.basename(valuesPath)}, ${V.valuesSource}). 고치려면 v7/src · v7/lib 를 고치고 다시 만든다 -->\n${s}`;
};
const out = path.join(P, "compositions");
fs.mkdirSync(out, { recursive: true });
const plan = [
  ["mg-title.html", "mg0", {}],
  ["mg-pdf.html", "mgpdf", {}], // v1.2 증권신고서 PDF(쪽 그림은 v7/assets/pdf/)
  ["mg-chapter.html", "mgc2", { FROM: 1, TO: 2, FROM_LAYOUT: "C", TO_LAYOUT: "P" }],
  ["mg-token.html", "mg2", {}],
  ["mg-gates.html", "mg3", {}],
  ["mg-drawdown.html", "mgt", {}],
  ["mg-chapter.html", "mgc3", { FROM: 2, TO: 3, FROM_LAYOUT: "C", TO_LAYOUT: "C" }],
  ["mg-waterfall.html", "mg4", {}],
  ["mg-chapter.html", "mgc4", { FROM: 3, TO: 4, FROM_LAYOUT: "C", TO_LAYOUT: "S" }],
  ["mg-payout.html", "mg5", {}],
  ["mg-chapter.html", "mgc5", { FROM: 4, TO: 5, FROM_LAYOUT: "P", TO_LAYOUT: "S" }],
  ["mg-supply.html", "mg6", {}],
  ["mg-end.html", "mge", {}],
];
for (const [src, id, map] of plan) {
  let s = fill(fs.readFileSync(path.join(P, "src", src), "utf8"), { ID: id, ...map });
  // v1.3 교차: MG 끝 X초 동안 장면 전체(#root)를 투명하게 — 아래에서 미리 트는 녹화가 비쳐 올라온다(film-build 의 앞당김과 짝)
  const X = MG_XFADE[id];
  if (X) {
    const m = s.match(/tl\.set\(\{\}, \{\}, ([0-9.]+)\);\n(\s*)MG\.guard\(root, V\);/);
    if (!m) throw new Error(`${id}: 끝 표시(tl.set({}, {}, D); MG.guard)를 찾지 못함`);
    const D = Number(m[1]);
    s = s.replace(m[0], `tl.to(root, { opacity: 0, duration: ${X}, ease: "none" }, ${+(D - X).toFixed(3)}); // v1.3 교차(MG_XFADE)\n${m[2]}${m[0]}`);
  }
  fs.writeFileSync(path.join(out, `${id}.html`), s);
}
console.log(`장면 ${plan.length}개 → ${path.relative(process.cwd(), out)} (값: ${valuesPath}, ${V.valuesSource})`);
