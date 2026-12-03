export type ClassValue = string | number | bigint | boolean | null | undefined;

/** 조건부 클래스 이어 붙이기 — 문자열만 남긴다 */
export function cx(...values: ClassValue[]): string {
  return values.filter((v): v is string => typeof v === "string" && v.length > 0).join(" ");
}
