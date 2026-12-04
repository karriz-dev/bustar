실제 API 응답을 그대로 저장한 시험 자료(2026-12-04, bustar-api deck-repro-2026-12-03 규칙판, WAVE-27 시드 · 읽기 전용 호출).

- wave27-event.json — GET /events/{id}(상태 registered)
- wave27-reinforce-default.json — POST /events/{id}/score/reinforce(본문 없음 = 덱 기본 보강, 72 → 78)
- wave27-simulation.json — GET /events/{id}/simulation?stepBp=100
  계약(docs/api.md)이 바뀌면 다시 받는다.
