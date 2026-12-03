/** WCAG 2.x 상대 휘도 · 대비 — design.md 3.7 과 같은 식. 지금 테마의 CSS 변수 값으로 계산한다 */
type RGBA = [number, number, number, number];

export function parseColor(raw: string): RGBA | null {
  const v = raw.trim();
  const hex = v.match(/^#([0-9a-f]{6})$/i);
  if (hex?.[1]) {
    const h = hex[1];
    return [
      Number.parseInt(h.slice(0, 2), 16),
      Number.parseInt(h.slice(2, 4), 16),
      Number.parseInt(h.slice(4, 6), 16),
      1,
    ];
  }
  const rgb = v.match(
    /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:\s*[/,]\s*([\d.]+))?\s*\)$/i,
  );
  if (rgb) {
    return [
      Number(rgb[1]),
      Number(rgb[2]),
      Number(rgb[3]),
      rgb[4] === undefined ? 1 : Number(rgb[4]),
    ];
  }
  return null;
}

export function blend(fg: RGBA, bg: RGBA): RGBA {
  const a = fg[3];
  return [fg[0] * a + bg[0] * (1 - a), fg[1] * a + bg[1] * (1 - a), fg[2] * a + bg[2] * (1 - a), 1];
}

function channel(c: number) {
  const s = c / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

export function luminance(c: RGBA) {
  return 0.2126 * channel(c[0]) + 0.7152 * channel(c[1]) + 0.0722 * channel(c[2]);
}

export function ratio(a: RGBA, b: RGBA) {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

export function readVar(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

/** 앞 · 바탕(바탕이 반투명이면 under 위에 섞는다) */
export function pairRatio(fgVar: string, bgVar: string, underVar = "--bx-surface"): number | null {
  const f = parseColor(readVar(fgVar));
  let b = parseColor(readVar(bgVar));
  const u = parseColor(readVar(underVar));
  if (!f || !b || !u) return null;
  if (b[3] < 1) b = blend(b, u);
  return ratio(f[3] < 1 ? blend(f, b) : f, b);
}
