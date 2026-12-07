#!/usr/bin/env node
// 배경음의 실제 템포 · 박 위상 · 마디 첫 박 · 구간 세기를 잰다(ffmpeg 로 PCM 을 뽑고 node 로 계산 — numpy/librosa 없이).
// 쓰임: node tools/music-beat.mjs <소리 파일> [시작초 끝초]
//   박 세기 = 저역(150Hz 아래) 에너지 상승 + 전대역 상승의 절반. 주기 0.49~0.51초를 훑어 박 자리 세기 평균이 가장 큰 주기 · 위상을 고른다.
import { execFileSync } from "node:child_process";
const [file, aArg, bArg] = process.argv.slice(2);
if (!file) { console.error("쓰임: node tools/music-beat.mjs <소리 파일> [시작초 끝초]"); process.exit(2); }
const SR = 8000, HOP = 0.005;
const pcm = (af) => { const b = execFileSync("ffmpeg", ["-v", "error", "-i", file, "-af", af, "-f", "f32le", "-ac", "1", "-ar", String(SR), "-"], { maxBuffer: 2 ** 31 }); return new Float32Array(b.buffer, b.byteOffset, b.length / 4); };
const env = (x) => { const H = SR * HOP, W = SR * 0.02, e = []; for (let i = 0; i + W <= x.length; i += H) { let s = 0; for (let j = 0; j < W; j++) s += x[i + j] * x[i + j]; e.push(Math.log10(s / W + 1e-9)); } return { e, o: e.map((v, i) => Math.max(0, v - (e[i - 1] ?? v))) }; };
const low = env(pcm("lowpass=f=150,lowpass=f=150"));
const full = env(pcm("highpass=f=30"));
const onset = low.o.map((v, i) => v + 0.5 * (full.o[i] || 0));
const dur = onset.length * HOP;
const t0 = Number(aArg ?? 2), t1 = Number(bArg ?? dur - 2);
const at = (t) => { const i = Math.round(t / HOP); return Math.max(onset[i] || 0, onset[i - 1] || 0, onset[i + 1] || 0); };
const score = (p, ph, a, b) => { let s = 0, n = 0; for (let t = ph + Math.ceil((a - ph) / p) * p; t <= b; t += p) { s += at(t); n++; } return s / Math.max(1, n); };
const fit = (a, b, lo, hi, step, phStep) => { let best = { s: -1 }; for (let p = lo; p <= hi + 1e-12; p += step) for (let ph = 0; ph < p; ph += phStep) { const s = score(p, ph, a, b); if (s > best.s) best = { s, p, ph }; } return best; };
const g0 = fit(t0, t1, 0.49, 0.51, 0.0002, 0.005);
const g = fit(t0, t1, g0.p - 0.0004, g0.p + 0.0004, 0.00002, 0.001);
const phSigned = g.ph > g.p / 2 ? g.ph - g.p : g.ph;
console.log(`템포 ${(60 / g.p).toFixed(2)} BPM (주기 ${g.p.toFixed(5)}초) · 박 위상 ${phSigned >= 0 ? "+" : ""}${phSigned.toFixed(3)}초 · 범위 ${t0}~${t1.toFixed(1)}초`);
// 120 BPM 격자(0.5k)에 대한 구간별 위상 — 흔들림 확인
const rows = [];
for (let a = Math.max(0, t0); a < t1 - 5; a += 15) { const w = fit(a, Math.min(t1, a + 15), 0.5, 0.5, 1, 0.002); const s = w.ph > 0.25 ? w.ph - 0.5 : w.ph; rows.push(`${a.toFixed(0)}~${Math.min(t1, a + 15).toFixed(0)}:${s >= 0 ? "+" : ""}${(s * 1000).toFixed(0)}ms`); }
console.log("구간별 위상(120 BPM 격자 기준):", rows.join(" "));
// 마디 첫 박: 4박 자리마다 저역 상승 합
const acc = [0, 0, 0, 0];
for (let k = 0, t = Math.max(0, phSigned); t < dur; t += g.p, k++) { const i = Math.round(t / HOP); acc[k % 4] += Math.max(low.o[i] || 0, low.o[i - 1] || 0, low.o[i + 1] || 0); }
const kBar = acc.indexOf(Math.max(...acc));
const barPhase = (Math.max(0, phSigned) + kBar * g.p) % (4 * g.p);
console.log(`마디 첫 박 자리: ${barPhase.toFixed(2)} + 2.0k 초 (4박 자리별 저역 상승 합 ${acc.map((v) => v.toFixed(1)).join(" / ")})`);
// 2초(1마디)마다 저역 박 세기 — 드럼이 들어오고 빠지는 곳
const bars = [];
for (let b = 0; b < dur; b += 2) { let m = 0; for (let t = b; t < b + 2; t += 0.5) { const i = Math.round(t / HOP); m += low.e[i] ?? -9; } bars.push(`${b}:${(10 * m / 4).toFixed(0)}`); }
console.log("마디별 저역 세기(dB, 2초):", bars.join(" "));
