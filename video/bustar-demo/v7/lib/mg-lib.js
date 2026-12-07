/* MG 공용 함수 — 정본은 v7/lib/mg-lib.js. tools/mg-sync.mjs 가 각 장면의 MG-LIB 칸에 그대로 넣는다(장면 안에서 고치지 않는다).
   모든 움직임은 GSAP 타임라인 위의 fromTo(transform · opacity · clip-path · stroke)라 시간의 함수다. 타이머 · 측정 · 네트워크 없음. */
const MG = (() => {
  // 닫힌 꼴 스프링(ζ 0.8 · ω 9 → 넘침 약 1.5%). p=1 에서 정확히 1.
  // ζ = 1(임계 감쇠)은 wd = 0 이라 아래 식이 0 으로 나눠 NaN 이 된다 — 따로 닫힌 꼴 1 − e^(−ωp)(1 + ωp) 를 쓴다
  const spring = (z = 0.8, w = 9) => {
    const wd = w * Math.sqrt(Math.max(0, 1 - z * z));
    const f = z >= 1
      ? (p) => 1 - Math.exp(-w * p) * (1 + w * p)
      : (p) => 1 - Math.exp(-z * w * p) * (Math.cos(wd * p) + ((z * w) / wd) * Math.sin(wd * p));
    const e1 = f(1);
    return (p) => (p >= 1 ? 1 : f(p) / e1);
  };
  const S = spring();
  const SOFT = spring(1, 7); // 넘침 없음
  const comma = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const eok = (n) => (n / 1e8).toFixed(1); // design.md 4.5 formatEok(소수 첫째)
  const CELLS = "0123456789, "; // 굴림 칸 순서(쉼표 · 빈칸 포함)
  const W_DIGIT = 0.62, W_COMMA = 0.3; // em — 측정하지 않는 고정 폭(고정폭 숫자)
  // 굴러가는 숫자: el 안에 칸을 만든다. states = 문자열 목록(오른쪽 맞춤으로 같은 칸 수). 반환: { at(tl, k, t, d, stagger) , width(k) }
  function roller(el, states) {
    const n = Math.max(...states.map((s) => s.length));
    const pad = states.map((s) => s.padStart(n, " "));
    el.classList.add("mg-roll");
    el.textContent = "";
    const strips = [];
    const widths = [];
    for (let i = 0; i < n; i++) {
      const chars = pad.map((s) => s[i]);
      const w = chars.some((c) => /\d/.test(c)) ? W_DIGIT : chars.some((c) => c === ",") ? W_COMMA : 0;
      widths.push({ w, chars });
      const slot = document.createElement("span");
      slot.className = "mg-slot";
      slot.style.width = `${w}em`;
      const strip = document.createElement("span");
      strip.className = "mg-strip";
      for (const c of CELLS) {
        const cell = document.createElement("span");
        cell.className = "mg-cell";
        cell.textContent = c === " " ? " " : c;
        strip.appendChild(cell);
      }
      slot.appendChild(strip);
      el.appendChild(slot);
      strips.push(strip);
    }
    const yp = (c) => (-CELLS.indexOf(c) * 100) / CELLS.length;
    const api = {
      n,
      set(tl, k, t = 0) {
        strips.forEach((s, i) => tl.set(s, { yPercent: yp(pad[k][i]) }, t));
      },
      roll(tl, from, to, t, d = 0.45, stagger = 0.025) {
        strips.forEach((s, i) => {
          const a = pad[from][i], b = pad[to][i];
          if (a === b) return;
          tl.fromTo(s, { yPercent: yp(a) }, { yPercent: yp(b), duration: d, ease: S, immediateRender: false }, t + (n - 1 - i) * stagger);
        });
      },
      // 앞쪽 빈칸 폭(em): 가운데 맞춤 숫자를 x 로 옮길 때
      lead(k) {
        let w = 0;
        for (let i = 0; i < n && pad[k][i] === " "; i++) w += widths[i].w;
        return w;
      },
    };
    return api;
  }
  // 단계 칩(위 막대) 자리 — 영상 전체가 같은 식을 쓴다. 글자 폭은 측정하지 않고 어림(한글 27 · 동그라미 숫자 27 · 빈칸 8 · 가운뎃점 10 · 그 밖 16, 28px)
  const textW = (s) => [...s].reduce((a, c) => a + (/[가-힣①-⑳]/.test(c) ? 27 : c === " " ? 8 : c === "·" ? 10 : 16), 0);
  // 동그라미 번호: 글꼴에 ①~⑤ 가 없어 작게 대체되므로 CSS 원 안에 숫자를 쓴다(앱 사이드바와 같은 꼴). 글자 크기는 둘레 글자와 같다
  const n = (i) => `<span class="mg-n">${i}</span>`;
  function chips(labels) {
    const texts = labels.map((l, i) => `${n(i + 1)}&nbsp;${l}`);
    const ws = labels.map((l) => textW(l) + 39 + 8 + 44);
    const gap = 12, total = ws.reduce((a, b) => a + b, 0) + gap * 4;
    let x = Math.round((1920 - total) / 2);
    return texts.map((text, i) => {
      const r = { text, x, y: 14, w: ws[i], h: 48 };
      x += ws[i] + gap;
      return r;
    });
  }
  // 녹화 틀 자리(영상 전체 공통): C 콘솔 · P 휴대폰 · S 나란히(콘솔 + 휴대폰)
  const LAYOUT = {
    C: [{ x: 208, y: 76, w: 1504, h: 846 }],
    P: [{ x: 764, y: 76, w: 391, h: 846 }],
    S: [{ x: 94, y: 76, w: 1300, h: 731 }, { x: 1434, y: 76, w: 391, h: 846 }],
  };
  // 사각형 a 를 그린 요소(자리 = 틀 b)의 clip-path inset 문자열
  const inset = (a, b, r) => `inset(${a.y - b.y}px ${b.x + b.w - (a.x + a.w)}px ${b.y + b.h - (a.y + a.h)}px ${a.x - b.x}px round ${r}px)`;
  const place = (el, r) => Object.assign(el.style, { left: `${r.x}px`, top: `${r.y}px`, width: `${r.w}px`, height: `${r.h}px` });
  // 마스크 선 위로 올라오는 글자: wrapper(.mg-mask) 안의 .mg-line
  const rise = (tl, el, t, d = 0.4) => tl.fromTo(el, { yPercent: 110 }, { yPercent: 0, duration: d, ease: S }, t);
  const sink = (tl, el, t, d = 0.3) => tl.fromTo(el, { yPercent: 0 }, { yPercent: 110, duration: d, ease: SOFT, immediateRender: false }, t);
  // 선 그리기: path/line 에 pathLength="1"
  const draw = (tl, el, t, d = 0.4) => tl.fromTo(el, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: d, ease: SOFT, immediateRender: false }, t);
  const vars = () => (window.__hyperframes && window.__hyperframes.getVariables ? window.__hyperframes.getVariables() : {});
  // 자리표시 값 경고 칩(값이 녹화 런의 것이 아니면 보인다)
  const guard = (root, v) => {
    if (v.valuesSource === "run") return;
    const g = document.createElement("div");
    g.className = "mg-guard";
    g.textContent = "자리표시 값 · 녹화 런 값으로 바꿀 것";
    root.appendChild(g);
  };
  return { spring, S, SOFT, comma, eok, roller, chips, LAYOUT, inset, place, rise, sink, draw, vars, guard, textW, n };
})();
/* MG-LIB:END */
