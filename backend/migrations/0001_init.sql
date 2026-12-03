-- 0001 — 계정 · 세션 · 종목 · 상태 전이 기록 · 채점 기록
-- 돈은 원 단위 정수(bigint), 비율은 bp 정수. 덧붙이는 기록(전이 · 채점)은 UPDATE 를 막는다.

CREATE TABLE users (
    id            uuid        PRIMARY KEY,
    username      text        NOT NULL UNIQUE,
    display_name  text        NOT NULL,
    role          text        NOT NULL CHECK (role IN ('operator', 'issuer', 'broker', 'trustee', 'investor')),
    kyc_status    text        NOT NULL DEFAULT 'n/a' CHECK (kyc_status IN ('verified', 'none', 'n/a')),
    wallet_label  text        NOT NULL DEFAULT '',
    password_hash text        NOT NULL,
    created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE sessions (
    id         uuid        PRIMARY KEY,
    user_id    uuid        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    created_at timestamptz NOT NULL DEFAULT now(),
    expires_at timestamptz NOT NULL,
    revoked_at timestamptz
);
CREATE INDEX sessions_user_id_idx ON sessions (user_id);

-- 행사 1건 = 증권 1종목. input 은 internal/score.Input 의 JSON(채점 · 시뮬 입력).
CREATE TABLE events (
    id             uuid        PRIMARY KEY,
    code           text        NOT NULL UNIQUE,
    name           text        NOT NULL,
    scene          text        NOT NULL CHECK (scene IN ('FESTIVAL', 'STAGE', 'POP_UP')),
    venue_name     text        NOT NULL DEFAULT '',
    starts_on      date,
    ends_on        date,
    liquidation_on date,
    summary        text        NOT NULL DEFAULT '',
    status         text        NOT NULL CHECK (status IN ('registered', 'scored', 'structured', 'filing_draft', 'ad_review',
                                   'approved', 'issued', 'subscription', 'operating', 'settled', 'distributed', 'closed')),
    input          jsonb       NOT NULL,
    input_version  integer     NOT NULL DEFAULT 1,
    is_seed        boolean     NOT NULL DEFAULT false,
    created_by     uuid        REFERENCES users (id),
    created_at     timestamptz NOT NULL DEFAULT now(),
    updated_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX events_created_at_idx ON events (created_at DESC, id);

-- 상태 전이 기록(덧붙이기만)
CREATE TABLE event_transitions (
    id          bigserial   PRIMARY KEY,
    event_id    uuid        NOT NULL REFERENCES events (id) ON DELETE CASCADE,
    action      text        NOT NULL,
    from_status text        NOT NULL,
    to_status   text        NOT NULL,
    actor_id    uuid        REFERENCES users (id),
    created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX event_transitions_event_idx ON event_transitions (event_id, id);

-- STAR Score 채점 기록(덧붙이기만). result 는 internal/score.Result 의 JSON.
CREATE TABLE score_runs (
    id            uuid        PRIMARY KEY,
    event_id      uuid        NOT NULL REFERENCES events (id) ON DELETE CASCADE,
    kind          text        NOT NULL CHECK (kind IN ('base', 'structured')),
    input_version integer     NOT NULL,
    input_hash    text        NOT NULL,
    rules_version text        NOT NULL,
    total         integer     NOT NULL CHECK (total BETWEEN 0 AND 100),
    verdict       text        NOT NULL,
    reinforcement jsonb       NOT NULL DEFAULT '{}'::jsonb,
    result        jsonb       NOT NULL,
    created_by    uuid        REFERENCES users (id),
    created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX score_runs_event_idx ON score_runs (event_id, created_at DESC);

-- 덧붙이는 기록은 고치지 않는다(지우기는 데모 리셋의 종목 삭제 연쇄만).
CREATE FUNCTION bustar_forbid_update() RETURNS trigger
    LANGUAGE plpgsql AS
$$
BEGIN
    RAISE EXCEPTION '% 는 덧붙이는 기록이라 고칠 수 없습니다', TG_TABLE_NAME;
END;
$$;

CREATE TRIGGER event_transitions_no_update BEFORE UPDATE ON event_transitions
    FOR EACH ROW EXECUTE FUNCTION bustar_forbid_update();
CREATE TRIGGER score_runs_no_update BEFORE UPDATE ON score_runs
    FOR EACH ROW EXECUTE FUNCTION bustar_forbid_update();
