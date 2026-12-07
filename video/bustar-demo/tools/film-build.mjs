// BUSTAR 시연 영상 v7 본편 구성 만들기: tools/film-plan.mjs + 녹화(rec/v7) + 내레이션(narration/v7) → v7/index.html · v7/compositions/{sNN,chrome,captions}.html
// 녹화 · 소리 파일은 v7/assets/{rec,audio}/ 로 옮겨 둔다(저장소에 올라가지 않는 자리). 모션그래픽 장면(mg*.html)은 tools/mg-sync.mjs 가 만든 것을 그대로 얹는다.
// 사용: node tools/film-build.mjs        (시각표는 v7/out/film-timeline.json 과 화면에 찍는다)
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { SCENES, SENTENCES, TAKES } from "./film-plan.mjs";

const HERE = new URL("..", import.meta.url).pathname;
const V7 = path.join(HERE, "v7");
const REC = path.join(HERE, "rec/v7");
const NAR = path.join(HERE, "narration/v7");
const A_REC = path.join(V7, "assets/rec");
const A_AUD = path.join(V7, "assets/audio");
const COMP = path.join(V7, "compositions");
fs.mkdirSync(A_REC, { recursive: true });
fs.mkdirSync(A_AUD, { recursive: true });
const values = JSON.parse(fs.readFileSync(path.join(V7, "assets/mg/values.json"), "utf8"));
const warns = [];
const warn = (m) => { warns.push(m); console.log(`주의: ${m}`); };
const f3 = (n) => Number(n.toFixed(3));

// ---------- 녹화 ----------
const SHOTS = {};
function shot(name) {
  if (SHOTS[name]) return SHOTS[name];
  const take = name.split("-")[0];
  const dir = path.join(REC, take, name);
  const ev = JSON.parse(fs.readFileSync(path.join(dir, "events.json"), "utf8"));
  const src = path.join(dir, `${name}.mp4`);
  const dst = path.join(A_REC, `${name}.mp4`);
  if (!fs.existsSync(dst) || fs.statSync(dst).size !== fs.statSync(src).size) {
    try { fs.rmSync(dst, { force: true }); fs.linkSync(src, dst); } catch { fs.copyFileSync(src, dst); }
  }
  const dur = Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", dst]).toString().trim());
  const events = ev.events.map((e) => ({ ...e, vt: e.t - ev.videoStartT })).sort((a, b) => a.vt - b.vt);
  return (SHOTS[name] = { name, file: `assets/rec/${name}.mp4`, phone: !!ev.phone, start: ev.videoStartT, events, dur, view: ev.view });
}

// 커서 자리: cursor · move-start/move-end 기록으로 vt 시각의 자리
function moves(sh) {
  const out = [];
  const evs = sh.events;
  for (let i = 0; i < evs.length; i++) {
    const e = evs[i];
    if (e.type !== "move-start") continue;
    const end = evs.slice(i + 1).find((x) => x.type === "move-end");
    out.push({ t0: e.vt, t1: end ? end.vt : e.vt + 0.38, x0: e.from.x, y0: e.from.y, x1: e.x, y1: e.y });
  }
  return out;
}
function posAt(sh, vt) {
  let p = { x: sh.view.width * 0.62, y: sh.view.height * 0.62 };
  for (const e of sh.events) {
    if (e.vt > vt) break;
    if (e.type === "cursor") p = { x: e.x, y: e.y };
  }
  for (const m of moves(sh)) {
    if (m.t0 > vt) break;
    if (vt >= m.t1) p = { x: m.x1, y: m.y1 };
    else { const k = (vt - m.t0) / (m.t1 - m.t0); p = { x: m.x0 + (m.x1 - m.x0) * k, y: m.y0 + (m.y1 - m.y0) * k }; }
  }
  return p;
}

// ---------- 소리 ----------
function loudnorm(srcName, dstName) {
  const src = path.join(NAR, srcName), dst = path.join(A_AUD, dstName);
  if (fs.existsSync(dst) && fs.statSync(dst).mtimeMs > fs.statSync(src).mtimeMs) return dst;
  // 2패스 loudnorm: 1패스로 잰 값을 2패스에 넘긴다
  const err = execFileSync("bash", ["-c", `ffmpeg -hide_banner -nostats -i "${src}" -af loudnorm=I=-16:TP=-1.5:LRA=11:print_format=json -f null - 2>&1 | sed -n '/^{/,/^}/p'`]).toString();
  const m = JSON.parse(err);
  const af = `loudnorm=I=-16:TP=-1.5:LRA=11:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true`;
  execFileSync("ffmpeg", ["-v", "error", "-y", "-i", src, "-af", af, "-ar", "48000", "-ac", "1", dst]);
  return dst;
}
const AUD = {};
for (const [ch, take] of Object.entries(TAKES)) {
  loudnorm(`${take}.mp3`, `${take}.wav`);
  AUD[ch] = { file: `assets/audio/${take}.wav`, dur: Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path.join(A_AUD, `${take}.wav`)]).toString().trim()) };
}
const CLICK = path.join(A_AUD, "click.wav");
if (!fs.existsSync(CLICK)) {
  // 직접 합성한 짧은 클릭(외부 음원 아님): 2.2 kHz 감쇠 사인 + 아주 짧은 잡음
  execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i",
    "aevalsrc='0.35*sin(2*PI*2200*t)*exp(-t*160)+0.12*(random(0)-0.5)*exp(-t*500)':s=48000:d=0.07", "-ac", "1", CLICK]);
}

// ---------- 배치 ----------
const GEO = {
  C: { x: 208, y: 76, w: 1504, h: 846, cssW: 1440, cssH: 810, r: 12 },
  P: { x: 764, y: 76, w: 391, h: 846, cssW: 390, cssH: 844, r: 28 },
  Sc: { x: 94, y: 76, w: 1300, h: 731, cssW: 1440, cssH: 810, r: 12 },
  Sp: { x: 1434, y: 76, w: 391, h: 846, cssW: 390, cssH: 844, r: 28 },
};
const TAG_LEFT = { C: 208, P: 764, S: 94 };

let T = 0;
const mgHosts = [];
const windows = []; // 크롬(단계 칩 · 역할 칩 · 꼬리표) 창
const narr = [];
const clicks = [];
const sceneFiles = [];
const timeline = [];

const css = (o) => Object.entries(o).map(([k, v]) => `${k}:${typeof v === "number" ? `${f3(v)}px` : v}`).join(";");

function buildScene(sc) {
  const S0 = T;
  let t = 0;
  const frames = []; // html
  const js = [];
  let vi = 0;
  const rowItems = [];
  for (const it of sc.items) {
    if (it.mg) {
      mgHosts.push({ id: it.mg, start: S0 + t, dur: it.dur });
      const kind = it.mg === "mg0" ? "bar-hidden" : it.mg === "mge" ? "all-hidden" : "insert";
      windows.push({ t0: S0 + t, t1: S0 + t + it.dur, step: sc.step, kind });
      rowItems.push({ kind: "mg", id: it.mg, t0: f3(S0 + t), dur: it.dur });
      t += it.dur;
      continue;
    }
    const dur = f3(it.to - it.from);
    const segT0 = t;
    const panes = sc.layout === "S" ? [["Sc", it.shot], ["Sp", it.phone]] : [[sc.layout, it.shot]];
    for (const [gk, shotName] of panes) {
      const sh = shot(shotName);
      const g = GEO[gk];
      const s = g.w / g.cssW;
      const off = gk === "Sp" ? shot(it.shot).start - sh.start : 0; // 콘솔 시각 → 휴대폰 녹화 시각
      const from = f3(it.from + off), to = f3(it.to + off);
      if (from < 0 || to > sh.dur + 0.01) warn(`${sc.id} ${shotName}: 구간 ${from}~${to} 이 녹화 길이 ${sh.dur} 밖`);
      const k = vi++;
      const fid = `${sc.id}-f${k}`, mid = `${sc.id}-m${k}`, vid = `${sc.id}-v${k}`, cid = `${sc.id}-c${k}`;
      const ov = [];
      const τ = (vt) => f3(segT0 + (vt - from));
      // 프레임 보이기 · 숨기기
      js.push(`tl.set("#${fid}",{visibility:"visible"},${f3(segT0)});tl.set("#${fid}",{visibility:"hidden"},${f3(segT0 + dur)});`);
      // 고정 확대(crop): 구간 내내 CSS 창 (x, y)부터 ×z 로 보인다 — 틀 밖으로 내보낼 것이 있을 때. 움직이는 확대와 같이 쓰지 않는다
      if (it.crop && gk !== "Sp") {
        if ((it.zooms || []).length) throw new Error(`${sc.id}: crop 과 zooms 를 같이 쓸 수 없습니다`);
        const { x: cx0, y: cy0, z: cz } = it.crop;
        const ox = (cz * cx0 * s) / (cz - 1), oy = (cz * cy0 * s) / (cz - 1);
        const visX1 = (ox + (g.w - ox) / cz) / s, visY1 = (oy + (g.h - oy) / cz) / s;
        if (visY1 > g.cssH + 0.5 || visX1 > g.cssW + 0.5) throw new Error(`${sc.id}: crop 창이 녹화 밖으로 나감(${f3(visX1)}, ${f3(visY1)})`);
        for (const b of it.boxes || []) if (b.r.x < cx0 || b.r.y < cy0 || b.r.x + b.r.w > visX1 || b.r.y + b.r.h > visY1) warn(`${sc.id}: 상자가 crop 창 밖으로 나감`);
        // 구간이 보이는 순간(segT0)에 놓는다 — 장면 첫 프레임(0)에 놓는 set 은 0 에서 그려지지 않으므로 segT0 > 0 이어야 한다
        if (segT0 <= 0) throw new Error(`${sc.id}: crop 구간은 장면 맨 앞에 둘 수 없습니다`);
        js.push(`tl.set("#${mid}",{transformOrigin:"${f3(ox)}px ${f3(oy)}px",scale:${cz}},${f3(segT0)});`);
      }
      // 확대
      const zooms = gk === "Sp" ? [] : it.zooms || [];
      for (const [zi, zm] of zooms.entries()) {
        const r = zm.r;
        const a = { x: r.x * s, y: r.y * s, w: r.w * s, h: r.h * s };
        let z = Math.min(zm.z, (0.94 * g.w) / a.w, (0.94 * g.h) / a.h);
        if (z < 1.05) { warn(`${sc.id} 확대 ${zi}: 상자가 커서 확대 안 함`); continue; }
        const mx = 0.03 * g.w, my = 0.03 * g.h;
        const pick = (c, lo, hi, W) => Math.max(0, Math.min(W, Math.max(lo, Math.min(hi, c))));
        const ox = pick(a.x + a.w / 2, (z * (a.x + a.w) - g.w + mx) / (z - 1), (z * a.x - mx) / (z - 1), g.w);
        const oy = pick(a.y + a.h / 2, (z * (a.y + a.h) - g.h + my) / (z - 1), (z * a.y - my) / (z - 1), g.h);
        if (zm.until + 0.45 > to + 1e-6) warn(`${sc.id} 확대 ${zi}: 풀림(${zm.until}+0.45)이 구간 끝 ${to} 뒤`);
        js.push(`tl.set("#${mid}",{transformOrigin:"${f3(ox)}px ${f3(oy)}px"},${τ(zm.at) - 0.001});` +
          `tl.fromTo("#${mid}",{scale:1},{scale:${f3(z)},duration:0.45,ease:"power2.inOut",immediateRender:false},${τ(zm.at)});` +
          `tl.to("#${mid}",{scale:1,duration:0.45,ease:"power2.inOut"},${τ(zm.until)});`);
      }
      // 강조 상자
      const boxes = gk === "Sp" ? [] : it.boxes || [];
      for (const [bi, b] of boxes.entries()) {
        const bid = `${sc.id}-b${k}-${bi}`;
        if (b.until > to - 0.05) warn(`${sc.id} 상자 ${bi}: 끝 ${b.until} 이 구간 끝 ${to} 에 너무 가까움`);
        const zm = zooms.find((z) => b.at >= z.at - 0.01 && b.at <= z.until);
        if (zm && b.until > zm.until + 1e-6) warn(`${sc.id} 상자 ${bi}: 확대가 풀린 뒤에도 남음`);
        ov.push(`<div class="bx" id="${bid}" style="${css({ left: b.r.x, top: b.r.y, width: b.r.w, height: b.r.h })}"></div>`);
        js.push(`tl.fromTo("#${bid}",{opacity:0,scale:1.04},{opacity:1,scale:1,duration:0.22,ease:"power2.out",immediateRender:false},${τ(b.at)});` +
          `tl.to("#${bid}",{opacity:0,duration:0.16,ease:"power1.in"},${f3(τ(b.until) - 0.16)});`);
      }
      // 커서 · 클릭
      const isPhone = sh.phone;
      const segMoves = moves(sh).filter((m) => m.t1 > from && m.t0 < to);
      const segClicks = sh.events.filter((e) => e.type === "click" && e.vt >= from && e.vt < to - 0.05);
      const p0 = posAt(sh, from);
      if (!isPhone) {
        ov.push(`<div class="cur" id="${cid}"><div class="cur-b" id="${cid}b"><svg viewBox="0 0 24 24"><path d="M5 3 L5 19 L9 15 L12 22 L15 20.5 L11.5 14 L18 14 Z"/></svg></div></div>`);
        js.push(`tl.set("#${cid}",{x:${f3(p0.x)},y:${f3(p0.y)}},${f3(segT0)});`);
        for (const m of segMoves) {
          const a0 = Math.max(m.t0, from), a1 = Math.min(m.t1, to);
          const pa = posAt(sh, a0), pb = posAt(sh, a1);
          js.push(`tl.fromTo("#${cid}",{x:${f3(pa.x)},y:${f3(pa.y)}},{x:${f3(pb.x)},y:${f3(pb.y)},duration:${f3(Math.max(0.05, a1 - a0))},ease:"power1.inOut",immediateRender:false},${τ(a0)});`);
        }
      } else {
        // 휴대폰: 누르는 손가락 점만(누르기 앞뒤)
        for (const [ci, c] of segClicks.entries()) {
          const m = [...segMoves].reverse().find((mm) => mm.t1 <= c.vt + 0.01) || null;
          const dot = `${cid}-${ci}`;
          ov.push(`<div class="tap" id="${dot}"></div>`);
          const appear = Math.max(from, m ? m.t0 : c.vt - 0.35);
          const pa = posAt(sh, appear);
          js.push(`tl.set("#${dot}",{x:${f3(pa.x)},y:${f3(pa.y)}},${τ(appear) - 0.001});` +
            `tl.fromTo("#${dot}",{opacity:0},{opacity:0.85,duration:0.12,immediateRender:false},${τ(appear)});`);
          if (m && m.t1 > appear) js.push(`tl.to("#${dot}",{x:${f3(c.x)},y:${f3(c.y)},duration:${f3(Math.max(0.05, m.t1 - appear))},ease:"power1.inOut"},${τ(appear)});`);
          js.push(`tl.to("#${dot}",{opacity:0,duration:0.2},${f3(Math.min(τ(c.vt) + 0.3, segT0 + dur - 0.2))});`);
        }
      }
      for (const [ci, c] of segClicks.entries()) {
        const rid = `${sc.id}-r${k}-${ci}`;
        ov.push(`<div class="ring" id="${rid}" style="${css({ left: c.x, top: c.y })}"></div>`);
        js.push(`tl.fromTo("#${rid}",{opacity:0.95,scale:0.3},{opacity:0,scale:1,duration:0.5,ease:"power2.out",immediateRender:false},${τ(c.vt)});`);
        if (!isPhone) js.push(`tl.fromTo("#${cid}b",{scale:1},{scale:0.85,duration:0.08,immediateRender:false},${τ(c.vt)});tl.to("#${cid}b",{scale:1,duration:0.14},${f3(τ(c.vt) + 0.08)});`);
        clicks.push(f3(S0 + τ(c.vt)));
      }
      frames.push(`<div class="fr" id="${fid}" style="${css({ left: g.x, top: g.y, width: g.w, height: g.h, "border-radius": `${g.r}px` })}">` +
        `<div class="cam" id="${mid}" style="${css({ width: g.w, height: g.h })}" data-layout-allow-overflow>` +
        `<video id="${vid}" class="clip" src="${sh.file}" data-start="${f3(segT0)}" data-duration="${dur}" data-media-start="${from}" data-track-index="${k + 1}" muted playsinline></video>` +
        `<div class="ov" style="${css({ width: g.cssW, height: g.cssH, transform: `scale(${f3(s)})` })}" data-layout-allow-overflow>${ov.join("")}</div>` +
        `</div></div>`);
    }
    windows.push({ t0: S0 + segT0, t1: S0 + segT0 + dur, step: sc.step, kind: "seg", layout: sc.layout, role: it.role, role2: it.role2 || null, tags: it.tags || [], guard: sc.guard || null });
    rowItems.push({ kind: "seg", shot: it.shot, phone: it.phone || null, from: it.from, to: it.to, t0: f3(S0 + segT0), dur });
    t += dur;
  }
  for (const n of sc.narr || []) narr.push({ sid: n.sid, at: f3(S0 + n.at), scene: sc.id });
  timeline.push({ id: sc.id, name: sc.name, start: f3(S0), end: f3(S0 + t), dur: f3(t), items: rowItems });
  if (frames.length) {
    const html = `<template>
<style>
@font-face { font-family: "Pretendard"; src: url("assets/fonts/PretendardVariable.woff2") format("woff2"); font-weight: 45 920; font-display: block; }
#root { position: absolute; inset: 0; }
#root .fr { position: absolute; overflow: hidden; background: #0b0b0d; box-shadow: 0 0 0 1px #2a2a33; visibility: hidden; }
#root .cam { position: absolute; left: 0; top: 0; }
#root .cam video { position: absolute; left: 0; top: 0; width: 100%; height: 100%; object-fit: fill; }
#root .ov { position: absolute; left: 0; top: 0; transform-origin: 0 0; }
#root .bx { position: absolute; border: 3px solid #fc2088; border-radius: 8px; opacity: 0; box-sizing: border-box; }
#root .ring { position: absolute; width: 56px; height: 56px; margin: -28px 0 0 -28px; border: 4px solid #fc2088; border-radius: 50%; opacity: 0; box-sizing: border-box; }
#root .cur { position: absolute; left: 0; top: 0; width: 0; height: 0; }
#root .cur-b { position: absolute; left: -7px; top: -4px; width: 32px; height: 32px; transform-origin: 7px 4px; }
#root .cur-b svg { width: 32px; height: 32px; filter: drop-shadow(0 2px 3px rgba(0,0,0,0.45)); }
#root .cur-b path { fill: #f4f4f6; stroke: #0b0b0d; stroke-width: 1.4; stroke-linejoin: round; }
#root .tap { position: absolute; left: -22px; top: -22px; width: 44px; height: 44px; border-radius: 50%; background: rgba(244,244,246,0.35); border: 2px solid rgba(244,244,246,0.85); opacity: 0; box-sizing: border-box; }
</style>
<div id="root" data-composition-id="${sc.id}" data-width="1920" data-height="1080">
${frames.join("\n")}
</div>
<script>
(function(){
const tl = gsap.timeline({ paused: true });
${js.join("\n")}
tl.set({}, {}, ${f3(t)});
window.__timelines = window.__timelines || {};
window.__timelines["${sc.id}"] = tl;
})();
</script>
</template>
`;
    fs.writeFileSync(path.join(COMP, `${sc.id}.html`), html);
    sceneFiles.push({ id: sc.id, start: f3(S0), dur: f3(t) });
  }
  T += t;
}

for (const sc of SCENES) {
  if (sc.mgOnly) {
    mgHosts.push({ id: sc.mg, start: T, dur: sc.dur });
    windows.push({ t0: T, t1: T + sc.dur, kind: "bar-hidden" });
    timeline.push({ id: sc.id, name: `장 전환 ${sc.mg}`, start: f3(T), end: f3(T + sc.dur), dur: sc.dur, items: [{ kind: "mg", id: sc.mg, t0: f3(T), dur: sc.dur }] });
    T += sc.dur;
    continue;
  }
  buildScene(sc);
}
const TOTAL = f3(T);

// ---------- 내레이션 · 자막 ----------
const audioTags = [];
const narrClips = [];
const captions = [];
narr.sort((a, b) => a.at - b.at);
let prevEnd = -1;
for (const [i, n] of narr.entries()) {
  const S = SENTENCES[n.sid];
  const A = AUD[S.ch];
  const pad = 0.04;
  // 같은 장 파일에서 다음 문장 시작까지(겹치지 않게)
  const nextInFile = Object.values(SENTENCES).filter((x) => x.ch === S.ch && x.t0 > S.t0).map((x) => x.t0).sort((a, b) => a - b)[0];
  const mStart = Math.max(0, S.t0 - pad);
  const mEnd = Math.min(A.dur, S.t1 + 0.12, nextInFile !== undefined ? nextInFile - 0.03 : Infinity);
  const start = f3(n.at - (S.t0 - mStart));
  const dur = f3(mEnd - mStart);
  // 앞 문장의 꼬리(말이 끝난 뒤 0.12초 여유)가 이 문장 머리와 겹치면 앞 꼬리를 줄인다. 말소리가 겹치면 멈춘다
  if (start < prevEnd - 1e-6) {
    const last = narrClips[narrClips.length - 1];
    const cut = f3(start - last.start - 0.005);
    if (last.start + (SENTENCES[last.sid].t1 - SENTENCES[last.sid].t0) > start + 0.01) warn(`내레이션 ${n.sid} 가 앞 문장 ${last.sid} 의 말소리와 겹침`);
    last.dur = cut;
  }
  prevEnd = start + dur;
  narrClips.push({ sid: n.sid, file: A.file, start, dur, mStart: f3(mStart), track: 20 + (i % 2) });
  n.end = f3(n.at + (S.t1 - S.t0));
  const cuts = [0, ...(S.cut || [])];
  S.cap.forEach((text, k) => {
    const c0 = n.at + cuts[k] - 0.05;
    const c1 = k + 1 < cuts.length ? n.at + cuts[k + 1] - 0.05 : n.at + (S.t1 - S.t0) + 0.35;
    captions.push({ text, t0: f3(c0), t1: f3(c1), sid: n.sid });
  });
}
for (const c of narrClips) audioTags.push(`<audio id="n-${c.sid}" class="clip" src="${c.file}" data-start="${c.start}" data-duration="${c.dur}" data-media-start="${c.mStart}" data-volume="0.708" data-fade-in="0.02" data-fade-out="0.03" data-track-index="${c.track}"></audio>`);
captions.sort((a, b) => a.t0 - b.t0);
for (let i = 0; i + 1 < captions.length; i++) if (captions[i].t1 > captions[i + 1].t0 - 0.04) captions[i].t1 = f3(captions[i + 1].t0 - 0.04);
for (const c of captions) if ([...c.text].length > 36) warn(`자막이 깁니다(${[...c.text].length}자): ${c.text}`);
clicks.sort((a, b) => a - b);
clicks.forEach((c, i) => audioTags.push(`<audio id="k-${i}" class="clip" src="assets/audio/click.wav" data-start="${c}" data-duration="0.07" data-volume="0.5" data-track-index="22"></audio>`));

// ---------- 크롬: 단계 칩 · 역할 칩 · 꼬리표 ----------
const textW = (s) => [...s].reduce((a, c) => a + (/[가-힣①-⑳]/.test(c) ? 27 : c === " " ? 8 : c === "·" ? 10 : 16), 0);
const labels = values.steps;
const ws = labels.map((l) => textW(l) + 39 + 8 + 44);
let cx = Math.round((1920 - (ws.reduce((a, b) => a + b, 0) + 12 * 4)) / 2);
const chips = labels.map((l, i) => { const r = { l, i: i + 1, x: cx, w: ws[i] }; cx += ws[i] + 12; return r; });
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
// 같은 내용이 이어지는 창은 합친다
windows.sort((a, b) => a.t0 - b.t0);
const key = (w) => JSON.stringify([w.kind, w.step, w.layout, w.role, w.role2, w.tags, w.guard]);
const merged = [];
for (const w of windows) {
  const last = merged[merged.length - 1];
  if (last && key(last) === key(w) && Math.abs(last.t1 - w.t0) < 0.002) last.t1 = w.t1;
  else merged.push({ ...w });
}
const chromeEls = [];
const chromeJs = [];
// 켜진 칩은 칩 자체의 색을 바꾼다(모션그래픽의 .mg-chip-on 겹침과 같은 모양: 바탕 · 테두리 accent-fill, 글자 흰색)
chromeEls.push(`<div id="bar">${chips.map((c) => `<div class="chip" id="ch-${c.i}" style="left:${c.x}px;width:${c.w}px"><span class="n">${c.i}</span>&nbsp;${esc(c.l)}</div>`).join("")}</div>`);
const ON = `{backgroundColor:"#d6136f",borderColor:"#d6136f",color:"#ffffff"}`, OFF = `{backgroundColor:"#141418",borderColor:"#6e6e7a",color:"#c9c9d2"}`;
let barVisible = false, activeStep = null; // #bar 는 CSS 에서 숨긴 채로 시작
merged.forEach((w, i) => {
  const t0 = f3(w.t0), t1 = f3(w.t1);
  const showBar = w.kind === "seg" || w.kind === "insert";
  if (showBar !== barVisible) { chromeJs.push(`tl.set("#bar",{visibility:"${showBar ? "visible" : "hidden"}"},${t0});`); barVisible = showBar; }
  if (showBar && w.step !== activeStep) {
    for (let s = 1; s <= 5; s++) chromeJs.push(`tl.set("#ch-${s}",${s === w.step ? ON : OFF},${t0});`);
    activeStep = w.step;
  }
  if (w.kind !== "seg") return;
  if (w.role) {
    chromeEls.push(`<div class="role" id="ro-${i}" style="left:24px">${esc(w.role)}</div>`);
    chromeJs.push(`tl.set("#ro-${i}",{visibility:"visible"},${t0});tl.set("#ro-${i}",{visibility:"hidden"},${t1});`);
  }
  if (w.role2) {
    chromeEls.push(`<div class="role" id="rt-${i}" style="left:1434px">${esc(w.role2)}</div>`);
    chromeJs.push(`tl.set("#rt-${i}",{visibility:"visible"},${t0});tl.set("#rt-${i}",{visibility:"hidden"},${t1});`);
  }
  if (w.tags.length || w.guard) {
    chromeEls.push(`<div class="tags" id="tg-${i}" style="left:${TAG_LEFT[w.layout]}px">${w.tags.map((x) => `<span class="tag">${esc(x)}</span>`).join("")}${w.guard ? `<span class="guard">${esc(w.guard)}</span>` : ""}</div>`);
    chromeJs.push(`tl.set("#tg-${i}",{visibility:"visible"},${t0});tl.set("#tg-${i}",{visibility:"hidden"},${t1});`);
  }
});
const FONT = `@font-face { font-family: "Pretendard"; src: url("assets/fonts/PretendardVariable.woff2") format("woff2"); font-weight: 45 920; font-display: block; }`;
fs.writeFileSync(path.join(COMP, "chrome.html"), `<template>
<style>
${FONT}
#root { position: absolute; inset: 0; font-family: "Pretendard", sans-serif; font-variant-numeric: tabular-nums; letter-spacing: -0.01em; }
#root #bar { position: absolute; left: 0; top: 0; width: 1920px; height: 70px; visibility: hidden; }
#root .chip { position: absolute; top: 14px; height: 48px; border-radius: 24px; border: 1px solid #6e6e7a; background: #141418; color: #c9c9d2; font-size: 28px; font-weight: 600; display: flex; align-items: center; justify-content: center; white-space: nowrap; box-sizing: border-box; }
#root .n { display: inline-flex; align-items: center; justify-content: center; width: 1.4em; height: 1.4em; border-radius: 50%; border: 0.08em solid currentColor; line-height: 1; font-weight: 800; vertical-align: 0.06em; box-sizing: border-box; }
#root .role { position: absolute; top: 14px; height: 48px; padding: 0 20px; border-radius: 24px; background: #1b1b21; border: 1px solid #2a2a33; color: #f4f4f6; font-size: 28px; font-weight: 600; display: flex; align-items: center; white-space: nowrap; visibility: hidden; box-sizing: border-box; }
#root .tags { position: absolute; top: 934px; height: 44px; display: flex; gap: 12px; white-space: nowrap; visibility: hidden; }
#root .tag { display: inline-flex; align-items: center; height: 44px; padding: 0 14px; font-size: 28px; color: #9a9aa6; border: 1px solid #2a2a33; border-radius: 8px; background: #141418; box-sizing: border-box; }
#root .guard { display: inline-flex; align-items: center; height: 44px; padding: 0 14px; font-size: 28px; color: #ffb84d; border: 1px dashed #ffb84d; border-radius: 8px; background: #0b0b0d; box-sizing: border-box; }
</style>
<div id="root" data-composition-id="chrome" data-width="1920" data-height="1080">
${chromeEls.join("\n")}
</div>
<script>
(function(){
const tl = gsap.timeline({ paused: true });
${chromeJs.join("\n")}
tl.set({}, {}, ${TOTAL});
window.__timelines = window.__timelines || {};
window.__timelines["chrome"] = tl;
})();
</script>
</template>
`);

fs.writeFileSync(path.join(COMP, "captions.html"), `<template>
<style>
${FONT}
#root { position: absolute; inset: 0; font-family: "Pretendard", sans-serif; font-variant-numeric: tabular-nums; letter-spacing: -0.01em; }
#root .cap { position: absolute; left: 0; top: 988px; width: 1920px; height: 64px; display: flex; align-items: center; justify-content: center; font-size: 42px; font-weight: 600; color: #f4f4f6; white-space: nowrap; opacity: 0; }
</style>
<div id="root" data-composition-id="captions" data-width="1920" data-height="1080" data-layout-allow-caption-zone>
${captions.map((c, i) => `<div class="cap" id="cap-${i}" data-layout-allow-caption-zone>${esc(c.text)}</div>`).join("\n")}
</div>
<script>
(function(){
const tl = gsap.timeline({ paused: true });
${captions.map((c, i) => `tl.fromTo("#cap-${i}",{opacity:0},{opacity:1,duration:0.12,immediateRender:false},${c.t0});tl.to("#cap-${i}",{opacity:0,duration:0.12},${f3(c.t1 - 0.12)});`).join("\n")}
tl.set({}, {}, ${TOTAL});
window.__timelines = window.__timelines || {};
window.__timelines["captions"] = tl;
})();
</script>
</template>
`);

// ---------- 루트 ----------
const reel = path.join(V7, "reel.html");
const idx = path.join(V7, "index.html");
// 모션그래픽 릴(앞서 index.html 이던 것)은 v7/src/mg-reel.html 에 둔다 — 최상위에 구성 파일이 둘이면 check 가 막는다. 쓸 때는 v7/ 로 복사해 연다
const reelSrc = path.join(V7, "src/mg-reel.html");
if (fs.existsSync(reel)) { fs.renameSync(reel, reelSrc); }
else if (!fs.existsSync(reelSrc) && fs.readFileSync(idx, "utf8").includes("릴")) fs.copyFileSync(idx, reelSrc);
const host = (id, src, start, dur, z, track, kind = "graphics") =>
  `<div id="${id}" data-composition-id="${id}" data-composition-src="compositions/${src}.html" data-start="${f3(start)}" data-duration="${f3(dur)}" data-track-index="${track}" data-track-kind="${kind}" data-width="1920" data-height="1080" style="z-index:${z}"></div>`;
fs.writeFileSync(idx, `<!doctype html>
<!-- BUSTAR 시연 영상 v7 본편(내레이션판). 만든 파일: tools/film-build.mjs(계획 tools/film-plan.mjs). 손으로 고치지 말고 계획을 고쳐 다시 만든다.
     장면 sNN = 실제 녹화(rec/v7, 운영 주소 · 2026-12-07 런), mg* = 모션그래픽 인서트(tools/mg-sync.mjs), chrome = 단계 칩 · 역할 칩 · 꼬리표, captions = 자막.
     모션그래픽만 이어 붙인 릴은 src/mg-reel.html(v7/ 로 복사해 연다). -->
<html lang="ko" data-resolution="landscape">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=1920, height=1080" />
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
    <style>
      @font-face { font-family: "Pretendard"; src: url("assets/fonts/PretendardVariable.woff2") format("woff2"); font-weight: 45 920; font-display: block; }
      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body { margin: 0; width: 1920px; height: 1080px; overflow: hidden; background: #0b0b0d; }
      #root { position: relative; width: 1920px; height: 1080px; background: #0b0b0d; font-family: "Pretendard", sans-serif; }
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="${TOTAL}" data-width="1920" data-height="1080">
${sceneFiles.map((s) => "      " + host(s.id, s.id, s.start, s.dur, 1, 1)).join("\n")}
${mgHosts.map((m) => "      " + host(m.id, m.id, m.start, m.dur, 50, 2)).join("\n")}
      ${host("chrome", "chrome", 0, TOTAL, 80, 3)}
      ${host("captions", "captions", 0, TOTAL, 90, 4, "captions")}
${audioTags.map((a) => "      " + a).join("\n")}
    </div>
    <script>
      window.__timelines = window.__timelines || {};
      window.__timelines["main"] = gsap.timeline({ paused: true });
    </script>
  </body>
</html>
`);

// ---------- 시각표 ----------
fs.mkdirSync(path.join(V7, "out"), { recursive: true });
fs.writeFileSync(path.join(V7, "out/film-timeline.json"), JSON.stringify({ total: TOTAL, scenes: timeline, narration: narr, captions, clicks: clicks.length, warns }, null, 1));
const mmss = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`;
for (const s of timeline) console.log(`${s.id.padEnd(4)} ${mmss(s.start)}~${mmss(s.end)} (${s.dur.toFixed(1)}) ${s.name}`);
console.log(`합계 ${mmss(TOTAL)} (${TOTAL}초) · 장면 파일 ${sceneFiles.length} · 인서트 ${mgHosts.length} · 내레이션 ${narr.length} · 자막 ${captions.length} · 클릭 ${clicks.length} · 주의 ${warns.length}`);
