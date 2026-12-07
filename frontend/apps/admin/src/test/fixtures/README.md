실제 API 응답을 그대로 저장한 시험 자료(2026-12-04, bustar-api deck-repro-2026-12-03 규칙판, WAVE-27 시드 · 읽기 전용 호출).

- wave27-event.json — GET /events/{id}(상태 registered)
- wave27-reinforce-default.json — POST /events/{id}/score/reinforce(본문 없음 = 덱 기본 보강, 72 → 78)
- wave27-simulation.json — GET /events/{id}/simulation?stepBp=100
  계약(docs/api.md)이 바뀌면 다시 받는다.
- wave27-filing-v1.json — GET /events/{id}/filing?version=1(2026-12-05, 이해상충 · 후순위 누락 1건, agent live)
- wave27-filing-v2.json — GET /events/{id}/filing(2026-12-05, facts.conflictDisclosed 반영 뒤 점검 7건 통과)
- brf27-trust-m2-ready.json — GET /events/{id}/trust(2026-12-07, 시험 스택 v7trial-20261207d · D-49 §0.15, 발행 뒤 M1 승인 · M2 요청 가능, 잔액 2,352,000,000, summary.totalIn · totalOut · 잠김 글 "대기(M2 승인 대기)")
- brf27-trust-settlement-requested.json — GET /events/{id}/trust(2026-12-07, v7trial-20261207d, 판매 85% · 인출 M1~M4 끝 · 발행인(SPC) 정산 요청 뒤 · 신탁 확정 전, 잔액 3,279,647,727, settlementPreview 있음)
- brf27-sales-85.json — GET /events/{id}/sales(2026-12-07, 가상 판매 배치 4/4 · 85%, ledger 는 앞 2줄만 남김)
