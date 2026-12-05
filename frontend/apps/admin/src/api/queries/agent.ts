import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, api } from "../client";
import { isMissingRoute, mockEvidence, mockFiling } from "../mock/agent";
import type {
  DraftFilingRequest,
  Event,
  EventRef,
  EvidenceResponse,
  FilingChecksResponse,
  FilingDiffResponse,
  FilingResponse,
  ScoreResponse,
} from "../types";
import { eventKeys } from "./events";

/*
 * STAR Agent M2 — docs/api.md §6.4(T07) · §6.5(T08) 초안. 주소가 아직 없으면(404 NOT_FOUND) 목업(api/mock/agent.ts)으로
 * 떨어지고 `from: "mock"` 을 돌려준다 — 화면은 "목업 응답" 배지를 단다.
 *   GET  /events/{id}/score/evidence?runId=   근거 문장(LLM 없음 — 캐시 또는 규칙 문장)
 *   POST /events/{id}/score/evidence          근거 문장 만들기(발행사 · 운영자, LLM 을 부를 수 있다)
 *   GET  /events/{id}/filing                  마지막 신고서 판(없으면 404 …_NOT_FOUND → null)
 *   GET  /events/{id}/filing?version=N        지난 판(읽기 전용) — 서버 주소가 있을 때만(목업 없음)
 *   GET  /events/{id}/filing/checks           필수 기재 점검표(규칙만)
 *   POST /events/{id}/filing/draft            새 판 만들기(발행사 · 운영자, LLM) → 상태 신고서 작성
 * 쓰기 응답은 서버가 준 결과 그대로 조회 자리에 넣고(낙관적 갱신 아님), 종목 조회는 무효화한다.
 * 429 AI_LIMIT_REACHED 는 실패가 아니라 `details.fallback`(대체 응답)을 받은 것으로 읽는다(§1.5).
 */

export type DataFrom = "api" | "mock";

export interface Sourced<T> {
  from: DataFrom;
  data: T;
}

export const agentKeys = {
  evidence: (id: string, runId: string) => [...eventKeys.detail(id), "evidence", runId] as const,
  filing: (id: string) => [...eventKeys.detail(id), "filing", "latest"] as const,
  filingVersion: (id: string, version: number) =>
    [...eventKeys.detail(id), "filing", "version", version] as const,
  filingChecks: (id: string) => [...eventKeys.detail(id), "filing", "checks"] as const,
  filingDiff: (id: string, from: number, to: number) =>
    [...eventKeys.detail(id), "filing", "diff", from, to] as const,
};

export function toRef(e: Event): EventRef {
  return {
    id: e.id,
    code: e.code,
    status: e.status,
    inputVersion: e.inputVersion,
    allowedActions: e.allowedActions,
  };
}

/** 429 AI_LIMIT_REACHED 의 대체 응답(그 주소의 200 응답과 같은 꼴) */
function limitFallback<T>(e: unknown): T | undefined {
  if (!(e instanceof ApiError) || e.code !== "AI_LIMIT_REACHED") return undefined;
  const fb = e.details?.fallback;
  return fb && typeof fb === "object" ? (fb as T) : undefined;
}

/* ---------- T07 근거 문장 ---------- */

/** 채점 기록의 근거 문장. 기록이 없으면 부르지 않는다 */
export function useEvidence(eventId: string, record: ScoreResponse | null | undefined) {
  const runId = record?.run.id ?? "-";
  return useQuery({
    queryKey: agentKeys.evidence(eventId, runId),
    queryFn: async ({ signal }): Promise<Sourced<EvidenceResponse>> => {
      try {
        const data = await api.get<EvidenceResponse>(
          `/events/${eventId}/score/evidence?runId=${encodeURIComponent(runId)}`,
          { signal },
        );
        return { from: "api", data };
      } catch (e) {
        if (!isMissingRoute(e) || !record) throw e;
        return { from: "mock", data: await mockEvidence.get(record, signal) };
      }
    },
    enabled: Boolean(record),
  });
}

export function useGenerateEvidence(eventId: string, record: ScoreResponse | null | undefined) {
  const queryClient = useQueryClient();
  const runId = record?.run.id ?? "-";
  return useMutation({
    mutationFn: async (): Promise<Sourced<EvidenceResponse>> => {
      try {
        const data = await api.post<EvidenceResponse>(`/events/${eventId}/score/evidence`, {
          runId,
        });
        return { from: "api", data };
      } catch (e) {
        const fb = limitFallback<EvidenceResponse>(e);
        if (fb) return { from: "api", data: fb };
        if (!isMissingRoute(e) || !record) throw e;
        return { from: "mock", data: await mockEvidence.generate(record) };
      }
    },
    onSuccess: (res) => queryClient.setQueryData(agentKeys.evidence(eventId, runId), res),
  });
}

/* ---------- T08 신고서 ---------- */

/** 마지막 신고서 판. 아직 없으면 data: null */
export function useFiling(event: Event | undefined) {
  const id = event?.id ?? "-";
  return useQuery({
    queryKey: agentKeys.filing(id),
    queryFn: async ({ signal }): Promise<Sourced<FilingResponse | null>> => {
      try {
        return {
          from: "api",
          data: await api.get<FilingResponse>(`/events/${id}/filing`, { signal }),
        };
      } catch (e) {
        if (isMissingRoute(e) && event) {
          try {
            return { from: "mock", data: await mockFiling.get(toRef(event), signal) };
          } catch (m) {
            if (m instanceof ApiError && m.status === 404) return { from: "mock", data: null };
            throw m;
          }
        }
        // 주소는 있는데 판이 없다(404 FILING_NOT_FOUND 등)
        if (e instanceof ApiError && e.status === 404) return { from: "api", data: null };
        throw e;
      }
    },
    enabled: Boolean(event),
  });
}

/** 지난 판 보기(읽기 전용). version 이 null 이면 부르지 않는다. 목업으로 떨어지지 않는다 */
export function useFilingVersion(event: Event | undefined, version: number | null) {
  const id = event?.id ?? "-";
  return useQuery({
    queryKey: agentKeys.filingVersion(id, version ?? 0),
    queryFn: ({ signal }) =>
      api.get<FilingResponse>(`/events/${id}/filing?version=${version ?? 0}`, { signal }),
    enabled: Boolean(event) && version !== null,
  });
}

/** 초안 전 점검표(규칙만) — 판이 없을 때만 부른다 */
export function useFilingChecks(event: Event | undefined, enabled: boolean) {
  const id = event?.id ?? "-";
  return useQuery({
    queryKey: agentKeys.filingChecks(id),
    queryFn: async ({ signal }): Promise<Sourced<FilingChecksResponse>> => {
      try {
        const data = await api.get<FilingChecksResponse>(`/events/${id}/filing/checks`, {
          signal,
        });
        return { from: "api", data };
      } catch (e) {
        if (!isMissingRoute(e) || !event) throw e;
        return { from: "mock", data: await mockFiling.checks(toRef(event), signal) };
      }
    },
    enabled: Boolean(event) && enabled,
  });
}

export function useDraftFiling(event: Event) {
  const queryClient = useQueryClient();
  const filingKey = agentKeys.filing(event.id);
  const refreshEvents = () =>
    queryClient.invalidateQueries({
      queryKey: eventKeys.all,
      // 방금 받은 판은 그대로 두고(서버 응답) 종목 · 점검표 · 목록을 다시 읽는다
      predicate: (q) => JSON.stringify(q.queryKey) !== JSON.stringify(filingKey),
    });
  return useMutation({
    mutationFn: async (body: DraftFilingRequest): Promise<Sourced<FilingResponse>> => {
      try {
        const data = await api.post<FilingResponse>(`/events/${event.id}/filing/draft`, body);
        return { from: "api", data };
      } catch (e) {
        const fb = limitFallback<FilingResponse>(e);
        if (fb) return { from: "api", data: fb };
        if (!isMissingRoute(e)) throw e;
        return { from: "mock", data: await mockFiling.draft(toRef(event), body) };
      }
    },
    onSuccess: (res) => {
      queryClient.setQueryData(filingKey, res);
      void refreshEvents();
    },
    onError: (e) => {
      // 상태 충돌(409)은 화면이 낡았다는 뜻 — 다시 읽는다
      if (e instanceof ApiError && e.status === 409) void refreshEvents();
    },
  });
}

/* ---------- T09 정정 diff (§6.6) ---------- */

/** 두 판의 기재 사항 줄 · 목차별 문단 비교(LLM 없음). 판이 둘 이상일 때만 부른다 */
export function useFilingDiff(event: Event | undefined, from: number, to: number) {
  const id = event?.id ?? "-";
  return useQuery({
    queryKey: agentKeys.filingDiff(id, from, to),
    queryFn: ({ signal }) =>
      api.get<FilingDiffResponse>(`/events/${id}/filing/diff?from=${from}&to=${to}`, { signal }),
    enabled: Boolean(event) && from >= 1 && to > from,
  });
}
