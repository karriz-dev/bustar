import { notificationTone } from "@bustar/ui";
import type { Query, QueryClient } from "@tanstack/react-query";
import { eventKeys } from "../../api/queries/events";
import { investorKeys } from "../../api/queries/investors";
import { SeenIds, type SseMessage } from "../../api/sse";
import type { EventList, OpsSignal, Role } from "../../api/types";
import type { SignalToast } from "../../stores/toast";

/*
 * 콘솔 실시간(GET /admin/stream `event: ops`) — 저장 없는 신호다. "무엇이 바뀌었다"만 받아 그 목록을 다시 읽고(값은 조회
 * 응답이 정본), 몇 가지만 토스트로 알린다. 업무 규칙은 없다.
 *
 * 무효화 표(주제 → 다시 읽을 조회). eventCode 가 종목 목록 캐시에 있으면 그 종목만, 없으면 모든 종목:
 * | 주제         | KYC 대기열 | 종목 목록 · 상세 | 청약 장부 | 체인 기록 | 공개 종목 | 홍보(STAR Stage) |
 * | kyc          | ✓          |                  |           | ✓         |           |                  |
 * | subscription |            | ✓                | ✓         |           |           |                  |
 * | allocation   |            | ✓                | ✓         | ✓         |           |                  |
 * | booking      |            |                  |           |           |           | ✓(promotion)     |
 * | approval     |            | ✓                |           |           | ✓         | ✓(promos)        |
 * | chain        |            | ✓                | ✓         | ✓         | ✓         |                  |
 * - 채점 · 시뮬 · 신고서(LLM) 같은 무거운 조회는 건드리지 않는다.
 * - booking 의 promotion(GET /events/{id}/promotion)은 지금 콘솔에 쓰는 화면이 없다 — 생기면 그 키가 그대로 맞는다.
 */

export interface OpsTargets {
  kyc: boolean;
  /** 종목 목록 · 종목 상세(정확히 그 키) */
  events: boolean;
  /** 종목 상세 아래 하위 키(subscriptions · chain · promos · promotion) */
  sub: readonly string[];
  /** 공개 종목(⑤ 승인의 "투자자 앱에 실린 값") */
  publicEvents: boolean;
}

const none: OpsTargets = { kyc: false, events: false, sub: [], publicEvents: false };

export function opsTargets(topic: string): OpsTargets {
  switch (topic) {
    case "kyc":
      return { ...none, kyc: true, sub: ["chain"] };
    case "subscription":
      return { ...none, events: true, sub: ["subscriptions"] };
    case "allocation":
      return { ...none, events: true, sub: ["subscriptions", "chain"] };
    case "booking":
      return { ...none, sub: ["promotion"] };
    case "approval":
      return { ...none, events: true, sub: ["promos"], publicEvents: true };
    case "chain":
      return { ...none, events: true, sub: ["subscriptions", "chain"], publicEvents: true };
    default:
      // 모르는 주제 — 가벼운 목록만
      return { ...none, events: true };
  }
}

/** 이 조회 키를 다시 읽을까. eventId 가 있으면 그 종목만 */
export function matchesOps(
  key: readonly unknown[],
  targets: OpsTargets,
  eventId: string | undefined,
): boolean {
  const [root, kind, id, sub] = key;
  if (targets.kyc && root === investorKeys.kycAll[0] && kind === investorKeys.kycAll[1])
    return true;
  if (targets.publicEvents && root === "public" && kind === "event") return true;
  if (root !== eventKeys.all[0]) return false;
  if (kind === "list") return targets.events;
  if (kind !== "detail") return false;
  if (eventId !== undefined && id !== eventId) return false;
  if (key.length === 3) return targets.events;
  return typeof sub === "string" && targets.sub.includes(sub);
}

/* ---------- 토스트(design.md 8.6 콘솔 표 · 12.16) ---------- */

/**
 * 토스트를 띄우는 신호 — 넷만, 나머지는 목록만 조용히 새로 고친다. 역할은 그 일을 할 수 있는 사람(api.md §1.7 · §5.3.3 · §5.3.5) —
 * 시끄럽지 않게 거르는 편의일 뿐이고 막는 것은 서버다.
 * - 백엔드(2026-12-06): `allocation/requested` = 배정 승인 요청(Checker 운영자 · 신탁 대기),
 *   `approval/requested` = ④ 광고 심사로 보냄 → ⑤ 승인(Checker 증권사 · 운영자) 대기.
 *   design.md 8.6 은 topic `approval` 을 "배정 승인 요청"으로 적었다 — 백엔드 뜻에 맞춰 둘을 나눴다(디자이너 확인 필요).
 */
interface ToastRule {
  /** 같은 것을 묶는 이름(열쇠 · 제목) */
  name: string;
  /** notificationTone 에 넘길 topic(tone · 아이콘) */
  toneOf: "kyc" | "approval" | "subscription";
  href: string;
  roles: readonly Role[];
  /** 여러 번 오면 "새 청약 3건" 처럼 센다(승인 요청은 종목마다 하나라 세지 않는다) */
  countable: boolean;
  /** 서버 한 줄이 비었을 때 */
  fallback: string;
}

export const toastRules: Record<string, ToastRule> = {
  "kyc/applied": {
    name: "KYC 신청",
    toneOf: "kyc",
    href: "/operate/kyc",
    roles: ["operator", "broker"],
    countable: true,
    fallback: "확인 대기 목록에 들어왔습니다.",
  },
  "allocation/requested": {
    name: "배정 승인 요청",
    toneOf: "approval",
    href: "/operate/subscription",
    roles: ["operator", "trustee"],
    countable: false,
    fallback: "Checker 승인을 기다립니다.",
  },
  "approval/requested": {
    name: "승인 요청",
    toneOf: "approval",
    href: "/issue/approval",
    roles: ["operator", "broker"],
    countable: false,
    fallback: "⑤ 승인을 기다립니다.",
  },
  "subscription/created": {
    name: "새 청약",
    toneOf: "subscription",
    href: "/operate/subscription",
    roles: ["operator", "broker"],
    countable: true,
    fallback: "청약이 들어왔습니다.",
  },
};

export function ruleFor(s: Pick<OpsSignal, "topic" | "action">): ToastRule | undefined {
  return toastRules[`${s.topic}/${s.action}`];
}

/** 신호 하나 → 토스트 열쇠 · 만들기(같은 열쇠가 떠 있으면 count 가 늘어 바뀐다) */
export function opsToast(
  s: OpsSignal,
): { key: string; make: (count: number) => SignalToast } | null {
  const rule = ruleFor(s);
  if (!rule) return null;
  const code = s.eventCode ? ` · ${s.eventCode}` : "";
  return {
    key: `${rule.name}${code}`,
    make: (count) => ({
      tone: notificationTone(rule.toneOf).tone,
      iconOf: rule.toneOf,
      title: `${rule.name}${rule.countable && count > 1 ? ` ${count}건` : ""}${code}`,
      message: s.summary || rule.fallback,
      href: rule.href,
    }),
  };
}

/**
 * 내가 한 행동에서 나온 신호인가(design.md 12.16 — 토스트하지 않는다). 신호에 누가 했는지가 없어서 이 탭의 쓰기로 가늠한다:
 * 쓰기가 진행 중이거나 막 보냈으면(5초) 내 행동의 메아리로 본다. 목록은 그대로 새로 고친다.
 */
export function likelyMine(queryClient: QueryClient, now = Date.now(), windowMs = 5_000): boolean {
  return queryClient
    .getMutationCache()
    .getAll()
    .some((m) => m.state.status === "pending" || now - m.state.submittedAt < windowMs);
}

/* ---------- 받은 글 읽기 ---------- */

export function parseOps(data: string): OpsSignal | null {
  let v: unknown;
  try {
    v = JSON.parse(data);
  } catch {
    return null;
  }
  if (typeof v !== "object" || v === null) return null;
  const o = v as Record<string, unknown>;
  if (typeof o.topic !== "string" || typeof o.action !== "string") return null;
  return {
    topic: o.topic,
    action: o.action,
    eventCode: typeof o.eventCode === "string" && o.eventCode ? o.eventCode : null,
    summary: typeof o.summary === "string" ? o.summary : "",
    at: typeof o.at === "string" ? o.at : "",
  };
}

/* ---------- 처리기 ---------- */

export interface OpsRealtimeDeps {
  queryClient: QueryClient;
  /** 토스트(같은 열쇠는 바꾼다) — stores/toast 의 signal */
  toast: (key: string, make: (count: number) => SignalToast) => void;
  role: () => Role | undefined;
}

export function createOpsRealtime(deps: OpsRealtimeDeps) {
  const { queryClient } = deps;
  const seen = new SeenIds();
  let connectingSince = 0;

  function eventIdFor(code: string | null): string | undefined {
    if (!code) return undefined;
    const list = queryClient.getQueryData<EventList>(eventKeys.list());
    return list?.items.find((e) => e.code.toUpperCase() === code.toUpperCase())?.id;
  }

  function onOps(s: OpsSignal) {
    const targets = opsTargets(s.topic);
    const eventId = eventIdFor(s.eventCode);
    void queryClient.invalidateQueries({
      predicate: (q: Query) => matchesOps(q.queryKey, targets, eventId),
    });
    const rule = ruleFor(s);
    const toast = opsToast(s);
    if (!rule || !toast) return;
    const role = deps.role();
    if (!role || !rule.roles.includes(role)) return;
    if (likelyMine(queryClient)) return;
    deps.toast(toast.key, toast.make);
  }

  return {
    connecting(at: number = Date.now()) {
      connectingSince = at;
    },
    handle(msg: SseMessage) {
      if (msg.event === "ready") {
        // 끊긴 동안 놓친 변화 — 연결을 시작하기 전에 받은 목록(KYC · 종목 목록 · 장부)을 다시 읽는다
        const since = connectingSince;
        const all: OpsTargets = {
          kyc: true,
          events: true,
          sub: ["subscriptions", "chain"],
          publicEvents: false,
        };
        // 받는 중인 조회는 건드리지 않는다(끊고 다시 보내지 않게 — 어차피 새 값이 온다)
        void queryClient.invalidateQueries({
          predicate: (q: Query) =>
            q.state.fetchStatus !== "fetching" &&
            q.state.dataUpdatedAt < since &&
            matchesOps(q.queryKey, all, undefined),
        });
        return;
      }
      if (msg.event !== "ops") return;
      if (msg.hasId && !seen.add(msg.lastEventId)) return;
      const s = parseOps(msg.data);
      if (s) onOps(s);
    },
    dispose() {
      seen.clear();
    },
  };
}
