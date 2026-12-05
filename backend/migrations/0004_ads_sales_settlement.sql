-- 0004 — 정정 diff(T09) · 홍보 문구 3분류(T10) · 매출 원장(S8, T16) · 정산(S9, T17)
-- 모두 덧붙이는 기록이다(고치지 않는다). 지금 값은 기록에서 계산한다.

-- 신고서 판 종류와 기재 사항 줄(정정 diff 가 비교하는 규칙 문장). 기존 판은 draft · 빈 목록.
ALTER TABLE filings
    ADD COLUMN kind       text  NOT NULL DEFAULT 'draft' CHECK (kind IN ('draft', 'issuer_original')),
    ADD COLUMN statements jsonb NOT NULL DEFAULT '[]'::jsonb;

-- 홍보 문구(종목마다 PRM-031 …). 시드 문구는 is_seed.
CREATE TABLE promos (
    id         uuid        PRIMARY KEY,
    event_id   uuid        NOT NULL REFERENCES events (id) ON DELETE CASCADE,
    code       text        NOT NULL,
    format     text        NOT NULL DEFAULT '',
    text       text        NOT NULL,
    is_seed    boolean     NOT NULL DEFAULT false,
    created_by uuid        REFERENCES users (id),
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (event_id, code)
);

CREATE TRIGGER promos_no_update BEFORE UPDATE ON promos
    FOR EACH ROW EXECUTE FUNCTION bustar_forbid_update();

-- 광고 심사(3분류) 기록: 심사 한 번 = 한 줄. 지금 분류 = 그 문구의 마지막 줄.
CREATE TABLE ad_reviews (
    id              uuid        PRIMARY KEY,
    promo_id        uuid        NOT NULL REFERENCES promos (id) ON DELETE CASCADE,
    event_id        uuid        NOT NULL REFERENCES events (id) ON DELETE CASCADE,
    category        text        NOT NULL CHECK (category IN ('event_promo', 'investment_ad', 'rejected')),
    rule_category   text        NOT NULL CHECK (rule_category IN ('event_promo', 'investment_ad', 'rejected')),
    llm_category    text        NOT NULL DEFAULT '',
    reason          text        NOT NULL,
    matched         jsonb       NOT NULL DEFAULT '[]'::jsonb,
    required_notice text        NOT NULL DEFAULT '',
    suggestion      text        NOT NULL DEFAULT '',
    agent           jsonb       NOT NULL,
    created_by      uuid        REFERENCES users (id),
    created_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ad_reviews_promo_idx ON ad_reviews (promo_id, created_at DESC);

CREATE TRIGGER ad_reviews_no_update BEFORE UPDATE ON ad_reviews
    FOR EACH ROW EXECUTE FUNCTION bustar_forbid_update();

-- 매출 원장(가상 판매 배치 — 예매처 · PG 연동은 모의). 원 단위 정수.
CREATE TABLE sales_ledger (
    id         uuid        PRIMARY KEY,
    event_id   uuid        NOT NULL REFERENCES events (id) ON DELETE CASCADE,
    batch_no   integer     NOT NULL CHECK (batch_no >= 1),
    entry_no   integer     NOT NULL CHECK (entry_no >= 1),
    channel    text        NOT NULL CHECK (channel IN ('ticket', 'sponsor', 'fnb_md')),
    label      text        NOT NULL,
    quantity   bigint      NOT NULL DEFAULT 0 CHECK (quantity >= 0),
    amount     bigint      NOT NULL CHECK (amount >= 0),
    source     text        NOT NULL DEFAULT 'virtual' CHECK (source IN ('virtual')),
    created_by uuid        REFERENCES users (id),
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (event_id, batch_no, entry_no)
);

CREATE TRIGGER sales_ledger_no_update BEFORE UPDATE ON sales_ledger
    FOR EACH ROW EXECUTE FUNCTION bustar_forbid_update();

-- 정산(종목당 한 번 — 전이 표가 다시 정산하지 못하게 막는다). summary = 응답 꼴 전체.
CREATE TABLE settlements (
    id              uuid        PRIMARY KEY,
    event_id        uuid        NOT NULL UNIQUE REFERENCES events (id) ON DELETE CASCADE,
    total_revenue   bigint      NOT NULL,
    project_cost    bigint      NOT NULL,
    operating_profit bigint     NOT NULL,
    investor_payout bigint      NOT NULL,
    units           bigint      NOT NULL,
    per_unit_payout bigint      NOT NULL,
    summary         jsonb       NOT NULL,
    created_by      uuid        REFERENCES users (id),
    created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER settlements_no_update BEFORE UPDATE ON settlements
    FOR EACH ROW EXECUTE FUNCTION bustar_forbid_update();
