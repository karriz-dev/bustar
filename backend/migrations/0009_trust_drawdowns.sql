-- 0009 — D-49 신탁 · SPC: 사업비 인출(마일스톤) Maker/Checker · 정산 요청(Maker). 더하기만 — 예전 API 판이 이 스키마에서도 돈다.
-- 신탁 원장(api.md §0.15)은 저장하지 않고 기록(청약 · 배정 · 인출 · 판매 원장 · 정산 · 분배)에서 만든다.

-- 사업비 인출 요청(발행인(SPC) = Maker). 마일스톤마다 한 번(m1 → m4 순서는 처리기가 확인). 금액은 부록 drawdownPlan.
CREATE TABLE drawdown_requests (
    id           uuid        PRIMARY KEY,
    event_id     uuid        NOT NULL REFERENCES events (id) ON DELETE CASCADE,
    milestone    text        NOT NULL CHECK (milestone IN ('m1', 'm2', 'm3', 'm4')),
    amount       bigint      NOT NULL CHECK (amount > 0),
    evidence     jsonb       NOT NULL,
    requested_by uuid        NOT NULL REFERENCES users (id),
    created_at   timestamptz NOT NULL DEFAULT now(),
    UNIQUE (event_id, milestone)
);

CREATE TRIGGER drawdown_requests_no_update BEFORE UPDATE ON drawdown_requests
    FOR EACH ROW EXECUTE FUNCTION bustar_forbid_update();

-- 사업비 인출 승인(신탁 = Checker, 요청한 사람과 달라야 한다). 요청마다 한 번.
CREATE TABLE drawdown_approvals (
    id          uuid        PRIMARY KEY,
    event_id    uuid        NOT NULL REFERENCES events (id) ON DELETE CASCADE,
    request_id  uuid        NOT NULL UNIQUE REFERENCES drawdown_requests (id) ON DELETE CASCADE,
    approved_by uuid        NOT NULL REFERENCES users (id),
    created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER drawdown_approvals_no_update BEFORE UPDATE ON drawdown_approvals
    FOR EACH ROW EXECUTE FUNCTION bustar_forbid_update();

-- 정산 요청(발행인(SPC) = Maker). 종목당 한 번. 확정(신탁 = Checker)은 settlements 줄.
CREATE TABLE settlement_requests (
    id           uuid        PRIMARY KEY,
    event_id     uuid        NOT NULL UNIQUE REFERENCES events (id) ON DELETE CASCADE,
    evidence     jsonb       NOT NULL,
    requested_by uuid        NOT NULL REFERENCES users (id),
    created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER settlement_requests_no_update BEFORE UPDATE ON settlement_requests
    FOR EACH ROW EXECUTE FUNCTION bustar_forbid_update();
