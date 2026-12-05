-- 0003 — 증권신고서 판(T08) · 체인 게이트웨이 호출 기록(T13)
-- 둘 다 덧붙이는 기록이다(고치지 않는다). 지금 값은 기록에서 계산한다.

-- 신고서 판: 초안을 만들 때마다 한 판(version 1, 2, …). facts = S3 기재 사항(점수 입력이 아님, api.md §4.11).
-- sections · checks · summary 는 규칙 평가 + 문단, agent 는 STAR Agent 메타(source · model · usage …).
CREATE TABLE filings (
    id           uuid        PRIMARY KEY,
    event_id     uuid        NOT NULL REFERENCES events (id) ON DELETE CASCADE,
    version      integer     NOT NULL CHECK (version >= 1),
    score_run_id uuid        NOT NULL REFERENCES score_runs (id) ON DELETE CASCADE,
    facts        jsonb       NOT NULL DEFAULT '{}'::jsonb,
    sections     jsonb       NOT NULL,
    checks       jsonb       NOT NULL,
    summary      jsonb       NOT NULL,
    agent        jsonb       NOT NULL,
    created_by   uuid        REFERENCES users (id),
    created_at   timestamptz NOT NULL DEFAULT now(),
    UNIQUE (event_id, version)
);

CREATE TRIGGER filings_no_update BEFORE UPDATE ON filings
    FOR EACH ROW EXECUTE FUNCTION bustar_forbid_update();

-- 체인 게이트웨이 호출 기록(docs/chain-api.md §3.10): 끝난 호출 한 번 = 한 줄.
-- 데모 리셋은 종목을 지우지만 devnet 에 남은 것은 지울 수 없으므로 이 기록은 남긴다 — 종목과의 연결만
-- 끊긴다(event_id → NULL, event_code 는 남음). 그래서 리셋 뒤 다음 발행은 새 mint(§3.9).
CREATE TABLE chain_ops (
    id              uuid        PRIMARY KEY,
    event_id        uuid        REFERENCES events (id) ON DELETE SET NULL,
    event_code      text        NOT NULL DEFAULT '',
    operation       text        NOT NULL,
    idempotency_key text        NOT NULL,
    request         jsonb       NOT NULL,
    http_status     integer     NOT NULL DEFAULT 0,
    attempts        integer     NOT NULL DEFAULT 1,
    ok              boolean     NOT NULL,
    source          text        NOT NULL CHECK (source IN ('live', 'replay', 'none')),
    mint            text        NOT NULL DEFAULT '',
    wallet          text        NOT NULL DEFAULT '',
    signature       text        NOT NULL DEFAULT '',
    signatures      jsonb       NOT NULL DEFAULT '[]'::jsonb,
    explorer_url    text        NOT NULL DEFAULT '',
    commitment      text        NOT NULL DEFAULT '',
    slot            bigint      NOT NULL DEFAULT 0,
    error_layer     text        NOT NULL DEFAULT '',
    error_code      text        NOT NULL DEFAULT '',
    error_message   text        NOT NULL DEFAULT '',
    repeated        boolean     NOT NULL DEFAULT false,
    response        jsonb       NOT NULL DEFAULT '{}'::jsonb,
    requested_by    uuid        REFERENCES users (id),
    request_id      text        NOT NULL DEFAULT '',
    latency_ms      integer     NOT NULL DEFAULT 0,
    created_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX chain_ops_event_idx ON chain_ops (event_id, created_at DESC);
CREATE INDEX chain_ops_key_idx ON chain_ops (idempotency_key);

-- chain_ops 는 고치지 않는다. 단 종목 삭제(ON DELETE SET NULL)로 event_id 만 NULL 이 되는 것은 허용.
CREATE FUNCTION bustar_chain_ops_guard() RETURNS trigger
    LANGUAGE plpgsql AS
$$
BEGIN
    IF NEW.event_id IS NULL AND (to_jsonb(NEW) - 'event_id') = (to_jsonb(OLD) - 'event_id') THEN
        RETURN NEW;
    END IF;
    RAISE EXCEPTION '% 는 덧붙이는 기록이라 고칠 수 없습니다', TG_TABLE_NAME;
END;
$$;

CREATE TRIGGER chain_ops_no_update BEFORE UPDATE ON chain_ops
    FOR EACH ROW EXECUTE FUNCTION bustar_chain_ops_guard();
