import type { Role } from "../api/types";

/*
 * 콘솔 역할 이름(D-49 · pmo/d49-trust-spc.md §1 — 덱 v7 07~08장). 모든 주체는 가상.
 *   issuer   발행인(SPC)            — 행사 등록 · 구조 · 신고서 · 광고 심사 요청 · 사업비 인출 요청 · 정산 요청(Maker)
 *   broker   증권사 A (가상)        — 광고 · 신고서 승인(Checker) · 청약 열기 · 배정 요청(Maker)
 *   trustee  신탁사 A (가상)        — 청약금 · 매출금 보관(모의) · 배정 승인 · 인출 승인 · 정산 확정(Checker)
 *   operator 플랫폼 운영자(BUSTAR)  — 발행 · 분배 · 소각(체인) · KYC · 데모 리셋
 * 기획사 A 는 계정이 없는 위탁 운영사(SPC 주체 아님). "운영자"만 쓰면 축제 운영사와 헷갈리므로 늘 "플랫폼 운영자".
 *
 * 표시 이름은 서버가 준다(api.md §0.15.1 — roleLabel · displayName · kindLabel 모두 새 이름). 이 표는 서버 값이 없을 때(결재 칸의
 * 아직 오지 않은 Checker · 로그인 전 역할 카드)와 문장 안 이름에만 쓴다.
 */

type ConsoleRole = Exclude<Role, "investor">;

/** 역할 카드 · 사이드바 · 결재 표시의 정식 이름 */
export const ROLE_NAME: Record<ConsoleRole, string> = {
  issuer: "발행인(SPC)",
  broker: "증권사 A (가상)",
  trustee: "신탁사 A (가상)",
  operator: "플랫폼 운영자(BUSTAR)",
};

/** 문장 안 짧은 이름("…가 합니다") */
export const ROLE_SHORT: Record<ConsoleRole, string> = {
  issuer: "발행인(SPC)",
  broker: "증권사",
  trustee: "신탁사",
  operator: "플랫폼 운영자",
};

/** 역할 카드 한 줄(명세 §1 표) */
export const ROLE_DOES: Record<ConsoleRole, string> = {
  issuer: "등록 · 구조 · 신고서 · 사업비 인출 요청 · 정산 요청(Maker)",
  broker: "광고 · 신고서 승인(Checker) · 청약 열기 · 배정 요청",
  trustee: "청약금 · 매출금 보관(모의) · 배정 승인 · 인출 승인 · 정산 확정(Checker)",
  operator: "발행 · 분배 · 소각(체인) · KYC · 데모 리셋",
};

const isConsole = (r: Role | string): r is ConsoleRole => r in ROLE_NAME;

/** 역할 이름 — 서버 roleLabel 이 있으면 그대로, 없으면 ROLE_NAME */
export function roleLabelOf(role: Role | string, serverLabel?: string | null): string {
  if (serverLabel) return serverLabel;
  return isConsole(role) ? ROLE_NAME[role] : role;
}
