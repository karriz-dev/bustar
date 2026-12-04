import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, api } from "../client";
import type {
  CreateEventRequest,
  Event,
  EventList,
  Reinforcement,
  ReinforceResponse,
  ScoreInput,
  ScoreResponse,
  SimulationResponse,
} from "../types";

/*
 * 종목 · 채점 · 시뮬 — docs/api.md §4(M1). 쓰기는 낙관적 갱신 없이, 성공(또는 상태 충돌) 뒤 종목 조회를 모두 무효화한다.
 *   GET  /events?page=&pageSize=           목록
 *   POST /events                           행사 등록(S1)
 *   GET  /events/{id}                      상세(input 포함)
 *   PUT  /events/{id}/input                입력 수정 → 상태 등록, inputVersion +1
 *   POST /events/{id}/score                채점(기록 남김)
 *   GET  /events/{id}/score                마지막 채점(없으면 404 SCORE_NOT_FOUND → null)
 *   POST /events/{id}/score/reinforce      보강 비교(저장 안 함) — 읽기라서 useQuery 로 부른다
 *   POST /events/{id}/structure            보강 적용 · 구조 설계 확정(입력에 저장)
 *   GET  /events/{id}/simulation?stepBp=   판매율 슬라이더 일괄 응답
 */

export const eventKeys = {
  all: ["events"] as const,
  list: () => [...eventKeys.all, "list"] as const,
  detail: (id: string) => [...eventKeys.all, "detail", id] as const,
  score: (id: string) => [...eventKeys.detail(id), "score"] as const,
  reinforce: (id: string, inputVersion: number, body: Reinforcement | "default" | "none") =>
    [...eventKeys.detail(id), "reinforce", inputVersion, body] as const,
  simulation: (id: string, stepBp: number) =>
    [...eventKeys.detail(id), "simulation", stepBp] as const,
};

/** 슬라이더 간격 — 1%(101칸 + 기준선 행) */
export const SIM_STEP_BP = 100;

export function useEvents() {
  return useQuery({
    queryKey: eventKeys.list(),
    queryFn: ({ signal }) => api.get<EventList>("/events?page=1&pageSize=100", { signal }),
  });
}

export function useEvent(id: string | null) {
  return useQuery({
    queryKey: eventKeys.detail(id ?? "-"),
    queryFn: ({ signal }) => api.get<Event>(`/events/${id}`, { signal }),
    enabled: id !== null,
  });
}

/**
 * 마지막 채점 기록. 종목의 latestScore 가 null 이면 기록이 없으니 부르지 않고 null(불필요한 404 를 내지 않는다).
 * 그래도 404 SCORE_NOT_FOUND 가 오면(그 사이 리셋 등) null 로 읽는다.
 */
export function useLatestScore(id: string | null, hasRecord: boolean) {
  return useQuery({
    queryKey: [...eventKeys.score(id ?? "-"), hasRecord] as const,
    queryFn: async ({ signal }) => {
      if (!hasRecord) return null;
      try {
        return await api.get<ScoreResponse>(`/events/${id}/score`, { signal });
      } catch (e) {
        if (e instanceof ApiError && e.code === "SCORE_NOT_FOUND") return null;
        throw e;
      }
    },
    enabled: id !== null,
  });
}

/**
 * 보강 비교 — 저장하지 않는 계산. 토글할 때마다 부른다(이전 값은 유지하고 "다시 채점하는 중").
 * body "default" 는 본문 없이 보낸다 → 서버의 덱 04① 기본 보강. (`{}` 는 "모든 칸 생략 = 저장된 입력"이라 다르다)
 */
export function useReinforce(
  id: string | null,
  inputVersion: number,
  body: Reinforcement | "default" | null,
) {
  return useQuery({
    queryKey: eventKeys.reinforce(id ?? "-", inputVersion, body ?? "none"),
    queryFn: ({ signal }) =>
      api.post<ReinforceResponse>(
        `/events/${id}/score/reinforce`,
        body === "default" ? undefined : body,
        { signal },
      ),
    enabled: id !== null && body !== null,
    placeholderData: keepPreviousData,
  });
}

export function useSimulation(id: string | null) {
  return useQuery({
    queryKey: eventKeys.simulation(id ?? "-", SIM_STEP_BP),
    queryFn: ({ signal }) =>
      api.get<SimulationResponse>(`/events/${id}/simulation?stepBp=${SIM_STEP_BP}`, { signal }),
    enabled: id !== null,
  });
}

function useInvalidateEvents() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: eventKeys.all });
}

/** 상태 충돌(409)도 화면이 낡았다는 뜻이라 다시 읽는다 */
function refreshOnConflict(invalidate: () => Promise<void>) {
  return (error: unknown) => {
    if (error instanceof ApiError && error.status === 409) void invalidate();
  };
}

export function useCreateEvent() {
  const invalidate = useInvalidateEvents();
  return useMutation({
    mutationFn: (body: CreateEventRequest) => api.post<Event>("/events", body),
    onSuccess: () => invalidate(),
  });
}

export function useUpdateInput(id: string) {
  const invalidate = useInvalidateEvents();
  return useMutation({
    mutationFn: (input: ScoreInput) => api.put<Event>(`/events/${id}/input`, input),
    onSuccess: () => invalidate(),
    onError: refreshOnConflict(invalidate),
  });
}

export function useScoreEvent(id: string) {
  const invalidate = useInvalidateEvents();
  return useMutation({
    mutationFn: () => api.post<ScoreResponse>(`/events/${id}/score`),
    onSuccess: () => invalidate(),
    onError: refreshOnConflict(invalidate),
  });
}

export function useStructure(id: string) {
  const invalidate = useInvalidateEvents();
  return useMutation({
    mutationFn: (body: Reinforcement) => api.post<ScoreResponse>(`/events/${id}/structure`, body),
    onSuccess: () => invalidate(),
    onError: refreshOnConflict(invalidate),
  });
}
