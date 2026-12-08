// BUSTAR 시연 영상 v7 본편 구성 만들기: tools/film-plan.mjs + 녹화(rec/v7) + 내레이션(narration/v7) → v7/index.html · v7/compositions/{sNN,chrome,captions}.html
// 녹화 · 소리 파일은 v7/assets/{rec,audio}/ 로 옮겨 둔다(저장소에 올라가지 않는 자리). 모션그래픽 장면(mg*.html)은 tools/mg-sync.mjs 가 만든 것을 그대로 얹는다.
// 사용: node tools/film-build.mjs        (시각표는 v7/out/film-timeline.json 과 화면에 찍는다)
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { SCENES, SENTENCES, TAKES, ADJ, MUSIC, MG_XFADE } from "./film-plan.mjs";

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
// ---------- 내레이션 경계: 실제로 잰 무음으로 자른다(v1.1) ----------
// ElevenLabs 낱말 시각(SENTENCES t0/t1)은 실제 소리보다 0.04~0.2초 늦다. 그 시각으로 자르면 다음 문장의 첫 음절이 앞 클립 끝에 붙는다(v1.0 "증권입니다. 스, / 스타 스코어").
// 그래서 장 파일의 소리 크기(20ms 창 · 5ms 간격 RMS)를 재서 무음(< -50 dBFS) 구간을 찾고, 문장 경계를 그 무음에 맞춘다.
const HOP = 0.005, WIN = 0.02, SIL_DB = -50;
function levels(file) {
  const buf = execFileSync("ffmpeg", ["-v", "error", "-i", file, "-f", "f32le", "-ac", "1", "-ar", "48000", "-"], { maxBuffer: 1 << 30 });
  const x = new Float32Array(buf.buffer, buf.byteOffset, buf.length / 4);
  const H = Math.round(48000 * HOP), W = Math.round(48000 * WIN), db = [];
  for (let i = 0; i + W <= x.length; i += H) { let e = 0; for (let j = 0; j < W; j++) e += x[i + j] * x[i + j]; db.push(10 * Math.log10(e / W + 1e-12)); }
  return { db, dur: x.length / 48000, x };
}
// 구간 [a, b) 의 RMS(dB)
function rmsDb(L, a, b) {
  const i0 = Math.max(0, Math.round(a * 48000)), i1 = Math.min(L.x.length, Math.round(b * 48000));
  let e = 0; for (let i = i0; i < i1; i++) e += L.x[i] * L.x[i];
  return 10 * Math.log10(e / Math.max(1, i1 - i0) + 1e-12);
}
// 무음 구간들 [시작, 끝] (창의 가운데 기준 초)
function silences(L, minLen) {
  const out = []; let st = null;
  L.db.forEach((v, i) => {
    const t = i * HOP + WIN / 2;
    if (v < SIL_DB) { if (st === null) st = t; } else if (st !== null) { if (t - st >= minLen) out.push([st, t]); st = null; }
  });
  if (st !== null && L.dur - st >= minLen) out.push([st, L.dur]);
  return out;
}
const LV = {};
const BOUND = {}; // sid → { se: 말 시작, ss: 말 끝, mS, mE, cutsReal[] } (장 파일 안의 초)
const seamRows = [];
const CLICK = path.join(A_AUD, "click.wav");
for (const [ch, take] of Object.entries(TAKES)) {
  const L = (LV[ch] = levels(path.join(A_AUD, `${take}.wav`)));
  const runs = silences(L, 0.1), inner = silences(L, 0.04);
  const list = Object.entries(SENTENCES).filter(([, x]) => x.ch === ch).sort((a, b) => a[1].t0 - b[1].t0);
  const onset = L.db.findIndex((v) => v >= SIL_DB) * HOP + WIN / 2;
  let lastLoud = L.db.length - 1; while (lastLoud > 0 && L.db[lastLoud] < SIL_DB) lastLoud--;
  const offset = lastLoud * HOP + WIN / 2;
  for (const [k, [sid, S]] of list.entries()) {
    // 말 시작: t0 바로 앞(0.6초 안)에서 끝나는 무음의 끝. 장 맨 앞이면 첫 소리
    const pre = runs.filter(([, e]) => e <= S.t0 + 0.05 && e >= S.t0 - 0.6).sort((a, b) => b[1] - a[1])[0];
    const se = pre ? pre[1] : k === 0 ? onset : null;
    // 말 끝: t1 근처(0.8초 앞 ~ 0.1초 뒤)에서 시작하는 무음 가운데 가장 늦은 것의 시작. 장 맨 끝이면 마지막 소리
    const post = runs.filter(([st]) => st >= S.t1 - 0.8 && st <= S.t1 + 0.1).sort((a, b) => b[0] - a[0])[0];
    const ss = post ? post[0] : offset;
    if (se === null) throw new Error(`${sid}: 말 시작 앞 무음을 찾지 못함`);
    if (!post && k !== list.length - 1 && sid !== "s13a") warn(`${sid}: 말 끝 뒤 무음을 찾지 못해 장 끝 소리로 둠`);
    const nextRun = post ? post : null;
    // 클립: 말 시작 0.03초 앞부터, 말 끝 0.09초 뒤까지(다음 문장 머리 0.03초 앞을 넘지 않게)
    const mS = Math.max(0, se - 0.03);
    let mE = Math.min(L.dur, ss + 0.09);
    if (nextRun && mE > nextRun[1] - 0.03) mE = (ss + nextRun[1]) / 2;
    // 자막 나눔: 문장 안 낱말 시각(cut)을 실제 쉼(0.04초 이상)의 끝으로 옮긴다. 없으면 말 시작 기준으로 옮긴다
    const cutsReal = (S.cut || []).map((c) => {
      const w = S.t0 + c;
      const r = inner.filter(([st, e]) => e <= w + 0.05 && e >= w - 0.45 && st > se + 0.2).sort((a, b) => b[1] - a[1])[0];
      return r ? r[1] - se : c;
    });
    BOUND[sid] = { se, ss, mS, mE, cutsReal };
    const tail = rmsDb(L, mE - 0.08, mE), head = rmsDb(L, mS, mS + 0.02);
    const oldS = Math.max(0, S.t0 - 0.04);
    const nxt = list[k + 1];
    const oldE = Math.min(L.dur, S.t1 + 0.12, nxt ? nxt[1].t0 - 0.03 : Infinity);
    seamRows.push({ sid, take, old: [f3(oldS), f3(oldE)], new: [f3(mS), f3(mE)], speech: [f3(se), f3(ss)], silBefore: pre ? f3(pre[1] - pre[0]) : null, silAfter: post ? f3(post[1] - post[0]) : null, headDb: Number(head.toFixed(1)), tailDb: Number(tail.toFixed(1)) });
    if (head > -45 || tail > -45) warn(`${sid}: 이음매 소리가 큼(머리 ${head.toFixed(1)} dB · 꼬리 ${tail.toFixed(1)} dB)`);
    if ((pre && pre[1] - pre[0] < 0.08) || (post && post[1] - post[0] < 0.08)) warn(`${sid}: 이음매 무음이 80ms 보다 짧음 — 이 문장만 다시 생성할 것`);
  }
}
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
const sfxClips = []; // v1.4 효과음(장면 sfx: 장면 시작 기준 at · 터지는 자리 burst = 파일 안의 초)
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
  const origStart = [], newStart = []; // 박 맞춤(ADJ) 전후 항목 시작(장면 안의 초) — 내레이션 자리를 옮기는 데 쓴다
  let tOrig = 0;
  for (const [ki, it] of sc.items.entries()) {
    origStart.push(tOrig); newStart.push(t);
    tOrig += it.mg ? it.dur : it.to - it.from;
    if (it.mg) {
      mgHosts.push({ id: it.mg, start: S0 + t, dur: it.dur });
      const kind = it.mg === "mg0" ? "bar-hidden" : it.mg === "mge" ? "all-hidden" : "insert";
      windows.push({ t0: S0 + t, t1: S0 + t + it.dur, step: sc.step, kind });
      rowItems.push({ kind: "mg", id: it.mg, t0: f3(S0 + t), dur: it.dur });
      t += it.dur;
      continue;
    }
    const adj = ADJ[`${sc.id}:${ki}`] || 0;
    const itTo = it.to + adj; // 박 맞춤으로 늘이거나 줄인 구간 끝
    const dur = f3(itTo - it.from);
    const segT0 = t;
    // v1.3 교차: 바로 앞이 MG 면 그 MG 가 사라지는 X초 동안 이 구간을 아래에서 미리 튼다(프레임 · 영상 · 커서만 앞당김, 장면 시각은 그대로)
    const prevIt = ki > 0 ? sc.items[ki - 1] : null;
    const pre = prevIt && prevIt.mg ? MG_XFADE[prevIt.mg] || 0 : 0;
    const panes = sc.layout === "S" ? [["Sc", it.shot], ["Sp", it.phone]] : [[sc.layout, it.shot]];
    for (const [gk, shotName] of panes) {
      const sh = shot(shotName);
      const g = GEO[gk];
      const s = g.w / g.cssW;
      const off = gk === "Sp" ? shot(it.shot).start - sh.start : 0; // 콘솔 시각 → 휴대폰 녹화 시각
      const from = f3(it.from + off), to = f3(itTo + off);
      if (from - pre < 0 || to > sh.dur + 0.01) warn(`${sc.id} ${shotName}: 구간 ${f3(from - pre)}~${to} 이 녹화 길이 ${sh.dur} 밖`);
      const k = vi++;
      const fid = `${sc.id}-f${k}`, mid = `${sc.id}-m${k}`, vid = `${sc.id}-v${k}`, cid = `${sc.id}-c${k}`;
      const ov = [];
      const τ = (vt) => f3(segT0 + (vt - from));
      // 프레임 보이기 · 숨기기
      js.push(`tl.set("#${fid}",{visibility:"visible"},${f3(segT0 - pre)});tl.set("#${fid}",{visibility:"hidden"},${f3(segT0 + dur)});`);
      // 고정 확대(crop): 구간 내내 CSS 창 (x, y)부터 ×z 로 보인다 — 틀 밖으로 내보낼 것이 있을 때. 움직이는 확대와 같이 쓰지 않는다
      if (it.crop && gk !== "Sp") {
        if ((it.zooms || []).length) throw new Error(`${sc.id}: crop 과 zooms 를 같이 쓸 수 없습니다`);
        const { x: cx0, y: cy0, z: cz } = it.crop;
        const ox = (cz * cx0 * s) / (cz - 1), oy = (cz * cy0 * s) / (cz - 1);
        const visX1 = (ox + (g.w - ox) / cz) / s, visY1 = (oy + (g.h - oy) / cz) / s;
        if (visY1 > g.cssH + 0.5 || visX1 > g.cssW + 0.5) throw new Error(`${sc.id}: crop 창이 녹화 밖으로 나감(${f3(visX1)}, ${f3(visY1)})`);
        for (const b of it.boxes || []) if (b.r.x < cx0 || b.r.y < cy0 || b.r.x + b.r.w > visX1 || b.r.y + b.r.h > visY1) warn(`${sc.id}: 상자가 crop 창 밖으로 나감`);
        // 구간이 보이는 순간(segT0)에 놓는다 — 장면 첫 프레임(0)에 놓는 set 은 0 에서 그려지지 않으므로 segT0 > 0 이어야 한다
        if (segT0 - pre <= 0) throw new Error(`${sc.id}: crop 구간은 장면 맨 앞에 둘 수 없습니다`);
        js.push(`tl.set("#${mid}",{transformOrigin:"${f3(ox)}px ${f3(oy)}px",scale:${cz}},${f3(segT0 - pre)});`); // v1.4: 교차(pre) 동안에도 확대된 채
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
        js.push(`tl.set("#${cid}",{x:${f3(p0.x)},y:${f3(p0.y)}},${f3(segT0 - pre)});`);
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
        `<video id="${vid}" class="clip" src="${sh.file}" data-start="${f3(segT0 - pre)}" data-duration="${f3(dur + pre)}" data-media-start="${f3(from - pre)}" data-track-index="${k + 1}" muted playsinline></video>` +
        `<div class="ov" style="${css({ width: g.cssW, height: g.cssH, transform: `scale(${f3(s)})` })}" data-layout-allow-overflow>${ov.join("")}</div>` +
        `</div></div>`);
    }
    windows.push({ t0: S0 + segT0, t1: S0 + segT0 + dur, step: sc.step, kind: "seg", layout: sc.layout, role: it.role, role2: it.role2 || null, tags: it.tags || [], guard: sc.guard || null });
    rowItems.push({ kind: "seg", shot: it.shot, phone: it.phone || null, from: it.from, to: f3(itTo), adj, t0: f3(S0 + segT0), dur, ...(pre ? { preroll: pre } : {}) });
    t += dur;
  }
  // 내레이션 자리: 계획의 at 이 든 항목을 찾아 그 항목의 새 시작 + 같은 거리로 옮긴다
  for (const n of sc.narr || []) {
    let i = origStart.length - 1; while (i > 0 && origStart[i] > n.at + 1e-9) i--;
    narr.push({ sid: n.sid, at: f3(S0 + newStart[i] + (n.at - origStart[i])), planAt: n.at, scene: sc.id });
  }
  for (const x of sc.sfx || []) sfxClips.push({ file: x.file, start: f3(S0 + x.at), burst: f3(S0 + x.at + (x.burst || 0)) });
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
  // n.at = 실제 말 시작(무음이 끝나는 자리)이 놓이는 시각. 클립은 그 0.03초 앞에서 시작한다
  const S = SENTENCES[n.sid];
  const A = AUD[S.ch];
  const B = BOUND[n.sid];
  const start = f3(n.at - (B.se - B.mS));
  const dur = f3(B.mE - B.mS);
  // 클립끼리 겹치면 멈추지 않고 앞 클립의 무음 꼬리만 줄인다. 말소리(실제 말 끝까지)가 겹치면 알린다
  if (start < prevEnd - 1e-6) {
    const last = narrClips[narrClips.length - 1];
    const LB = BOUND[last.sid];
    if (last.start + (LB.ss - LB.mS) > start - 0.005) warn(`내레이션 ${n.sid} 가 앞 문장 ${last.sid} 의 말소리와 겹침`);
    last.dur = f3(start - last.start - 0.005);
  }
  prevEnd = start + dur;
  narrClips.push({ sid: n.sid, file: A.file, start, dur, mStart: f3(B.mS), track: 20 + (i % 2), speech: [f3(n.at), f3(n.at + B.ss - B.se)] });
  n.end = f3(n.at + (B.ss - B.se));
  const cuts = [0, ...B.cutsReal];
  S.cap.forEach((text, k) => {
    const c0 = n.at + cuts[k] - 0.05;
    const c1 = k + 1 < cuts.length ? n.at + cuts[k + 1] - 0.05 : n.end + 0.35;
    captions.push({ text, t0: f3(c0), t1: f3(c1), sid: n.sid });
  });
}
// 내레이션 크기: 장마다 −16 LUFS mono 를 stereo 로 놓으면 +3 LU 라 0.708(−3 dB). v1.1 은 배경음이 쉼을 채워 통합 음량이 0.8 LU 내려가므로 +0.8 dB(×1.1)
const NARR_VOL = MUSIC && fs.existsSync(path.join(A_AUD, MUSIC.raw)) ? 0.779 : 0.708;
for (const c of narrClips) audioTags.push(`<audio id="n-${c.sid}" class="clip" src="${c.file}" data-start="${c.start}" data-duration="${c.dur}" data-media-start="${c.mStart}" data-volume="${NARR_VOL}" data-fade-in="0.02" data-fade-out="0.03" data-track-index="${c.track}"></audio>`);
captions.sort((a, b) => a.t0 - b.t0);
for (let i = 0; i + 1 < captions.length; i++) if (captions[i].t1 > captions[i + 1].t0 - 0.04) captions[i].t1 = f3(captions[i + 1].t0 - 0.04);
for (const c of captions) if ([...c.text].length > 36) warn(`자막이 깁니다(${[...c.text].length}자): ${c.text}`);
// ---------- 배경음 바닥(v1.1): 박 맞춘 음악을 영상 길이로 잘라 붙이고, 말소리 아래에서 낮추고 모션그래픽에서 살짝 올린다 ----------
let bgmInfo = null;
if (MUSIC && fs.existsSync(path.join(A_AUD, MUSIC.raw))) {
  const SR = 48000;
  const buf = execFileSync("ffmpeg", ["-v", "error", "-i", path.join(A_AUD, MUSIC.raw), "-f", "f32le", "-ac", "2", "-ar", String(SR), "-"], { maxBuffer: 2 ** 31 });
  const raw = new Float32Array(buf.buffer, buf.byteOffset, buf.length / 4);
  const rawN = raw.length / 2;
  const N = Math.round(TOTAL * SR);
  const out = new Float32Array(N * 2);
  const { at: cutAt, len: cutLen, xfade } = MUSIC.cut;
  const filmCut = cutAt - MUSIC.offset; // 본편에서 이음매 자리
  const sampleAt = (m, ch) => { const i = Math.round(m * SR); return i >= 0 && i < rawN ? raw[i * 2 + ch] : 0; };
  // 고르기: 말소리 구간(겹치거나 hold 보다 가까우면 합침)
  const speech = narrClips.map((c) => [...c.speech]).sort((a, b) => a[0] - b[0]);
  const merged = [];
  for (const sp of speech) { const l = merged[merged.length - 1]; if (l && sp[0] - l[1] < MUSIC.hold) l[1] = Math.max(l[1], sp[1]); else merged.push([...sp]); }
  const mgWin = mgHosts.map((m) => ({ t0: m.start, t1: m.start + m.dur, lift: /^mgc|^mg0$|^mge$/.test(m.id) ? MUSIC.lift.chapter : MUSIC.lift.insert }));
  const CR = 100; // 제어 신호 100Hz
  const gdb = new Float32Array(Math.ceil(TOTAL * CR) + 2);
  for (let k = 0; k < gdb.length; k++) {
    const t = k / CR;
    let duck = 0;
    for (const [a, b] of merged) {
      if (t >= a - 0.05 && t <= b + 0.2) { duck = 1; break; }
      if (t >= a - 0.05 - MUSIC.attack && t < a - 0.05) duck = Math.max(duck, (t - (a - 0.05 - MUSIC.attack)) / MUSIC.attack);
      if (t > b + 0.2 && t <= b + 0.2 + MUSIC.release) duck = Math.max(duck, 1 - (t - b - 0.2) / MUSIC.release);
    }
    let lift = 0;
    for (const w of mgWin) {
      if (t >= w.t0 && t < w.t1) lift = Math.max(lift, w.lift);
      else if (t >= w.t0 - 0.25 && t < w.t0) lift = Math.max(lift, w.lift * (t - (w.t0 - 0.25)) / 0.25);
      else if (t >= w.t1 && t < w.t1 + 0.4) lift = Math.max(lift, w.lift * (1 - (t - w.t1) / 0.4));
    }
    let dip = 0;
    if (MUSIC.dip) for (const x of sfxClips) {
      const { dB, attack, hold, release } = MUSIC.dip, b0 = x.burst - attack;
      if (t >= b0 && t < x.burst) dip = Math.min(dip, dB * (t - b0) / attack);
      else if (t >= x.burst && t < x.burst + hold) dip = Math.min(dip, dB);
      else if (t >= x.burst + hold && t < x.burst + hold + release) dip = Math.min(dip, dB * (1 - (t - x.burst - hold) / release));
    }
    gdb[k] = MUSIC.base + MUSIC.duck * duck + lift + dip;
  }
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const kf = t * CR, k0 = Math.floor(kf), fr = kf - k0;
    const fade = t > TOTAL - MUSIC.fadeOut ? Math.cos((Math.min(1, (t - (TOTAL - MUSIC.fadeOut)) / MUSIC.fadeOut) * Math.PI) / 2) : 1;
    const g = fade * Math.pow(10, (gdb[k0] * (1 - fr) + gdb[Math.min(gdb.length - 1, k0 + 1)] * fr) / 20);
    for (let ch = 0; ch < 2; ch++) {
      let v;
      const m1 = t + MUSIC.offset;
      if (t < filmCut - xfade / 2) v = sampleAt(m1, ch);
      else if (t >= filmCut + xfade / 2) v = sampleAt(m1 + cutLen, ch);
      else { const x = (t - (filmCut - xfade / 2)) / xfade; v = Math.cos(x * Math.PI / 2) * sampleAt(m1, ch) + Math.sin(x * Math.PI / 2) * sampleAt(m1 + cutLen, ch); }
      out[i * 2 + ch] = v * g;
    }
  }
  // WAV(float32) 쓰기
  const data = Buffer.from(out.buffer);
  const h = Buffer.alloc(44);
  h.write("RIFF", 0); h.writeUInt32LE(36 + data.length, 4); h.write("WAVE", 8); h.write("fmt ", 12); h.writeUInt32LE(16, 16);
  h.writeUInt16LE(3, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(SR, 24); h.writeUInt32LE(SR * 8, 28); h.writeUInt16LE(8, 32); h.writeUInt16LE(32, 34);
  h.write("data", 36); h.writeUInt32LE(data.length, 40);
  const tmp = path.join(A_AUD, "bgm-bed.f32.wav");
  fs.writeFileSync(tmp, Buffer.concat([h, data]));
  execFileSync("ffmpeg", ["-v", "error", "-y", "-i", tmp, "-c:a", "pcm_s24le", path.join(A_AUD, "bgm-bed.wav")]);
  fs.rmSync(tmp);
  audioTags.push(`<audio id="bgm" class="clip" src="assets/audio/bgm-bed.wav" data-start="0" data-duration="${TOTAL}" data-volume="1" data-track-index="23"></audio>`);
  bgmInfo = { filmCut, ducked: merged.length, mg: mgWin.length };
}
clicks.sort((a, b) => a - b);
for (const [i, x] of sfxClips.entries()) {
  const f = path.join(A_AUD, x.file);
  const d = Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f]).toString().trim());
  if (x.start + d > TOTAL - 0.05) warn(`효과음 ${x.file} 꼬리가 영상 끝(${TOTAL})을 넘음`);
  audioTags.push(`<audio id="fx-${i}" class="clip" src="assets/audio/${x.file}" data-start="${x.start}" data-duration="${f3(Math.min(d, TOTAL - x.start))}" data-volume="1" data-track-index="24"></audio>`);
}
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
fs.writeFileSync(path.join(V7, "out/film-timeline.json"), JSON.stringify({ total: TOTAL, scenes: timeline, narration: narr, narrClips, captions, clicks: clicks.length, bgm: bgmInfo, warns }, null, 1));
fs.writeFileSync(path.join(V7, "out/narration-seams.tsv"), ["sid\ttake\told(media)\tnew(media)\tspeech\tsil_before\tsil_after\thead_dB\ttail_dB",
  ...seamRows.map((r) => [r.sid, r.take, r.old.join("~"), r.new.join("~"), r.speech.join("~"), r.silBefore ?? "-", r.silAfter ?? "-", r.headDb, r.tailDb].join("\t"))].join("\n") + "\n");
const mmss = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`;
for (const s of timeline) console.log(`${s.id.padEnd(4)} ${mmss(s.start)}~${mmss(s.end)} (${s.dur.toFixed(1)}) ${s.name}`);
console.log(`합계 ${mmss(TOTAL)} (${TOTAL}초) · 장면 파일 ${sceneFiles.length} · 인서트 ${mgHosts.length} · 내레이션 ${narr.length} · 자막 ${captions.length} · 클릭 ${clicks.length} · 주의 ${warns.length}`);
