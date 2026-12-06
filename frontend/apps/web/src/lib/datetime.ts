/** RFC 3339 → "2026.12.06 01:20"(KST, 24시간, design.md §4.5). 읽지 못하면 빈 글 */
export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const parts = new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("year")}.${get("month")}.${get("day")} ${get("hour")}:${get("minute")}`;
}

/* ---------- 알림 화면(design.md 12.16) — 날짜 묶음 · 시각 글. 모두 한국 시각(KST) 기준 ---------- */

const kstParts = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  weekday: "short",
  hourCycle: "h23",
});

function kst(d: Date) {
  const parts = kstParts.formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return {
    year: get("year"),
    month: get("month"),
    day: get("day"),
    hour: get("hour"),
    minute: get("minute"),
    weekday: get("weekday"),
  };
}

/** 한국 날짜 열쇠 "2026-12-06"(같은 날 묶기). 읽지 못하면 빈 글 */
export function kstDayKey(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const p = kst(d);
  return `${p.year}-${p.month}-${p.day}`;
}

/** 묶음 머리: "오늘" · "어제" · "12.04(목)" · 올해가 아니면 "2025.12.04(목)" */
export function notificationDayLabel(iso: string, now: Date = new Date()): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const key = kstDayKey(iso);
  if (key === kstDayKey(now.toISOString())) return "오늘";
  if (key === kstDayKey(new Date(now.getTime() - 86_400_000).toISOString())) return "어제";
  const p = kst(d);
  const sameYear = p.year === kst(now).year;
  return `${sameYear ? "" : `${p.year}.`}${p.month}.${p.day}(${p.weekday})`;
}

/** 줄의 시각: 오늘 — "방금"(1분 안) · "3분 전"(1시간 안) · "2시간 전" / 어제 이전 — "19:40"(머리에 날짜가 있다) */
export function notificationTimeLabel(iso: string, now: Date = new Date()): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  if (kstDayKey(iso) === kstDayKey(now.toISOString())) {
    const minutes = Math.floor((now.getTime() - d.getTime()) / 60_000);
    if (minutes < 1) return "방금";
    if (minutes < 60) return `${minutes}분 전`;
    return `${Math.floor(minutes / 60)}시간 전`;
  }
  const p = kst(d);
  return `${p.hour}:${p.minute}`;
}
