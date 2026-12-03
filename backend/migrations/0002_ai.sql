-- 0002 — STAR Agent(LLM) 응답 캐시 · 호출 기록
-- ai_cache: 입력 해시(cache_key) → 검증된 응답. 같은 입력이면 다시 부르지 않는다. 데모 리셋에도 남는다(행사장 대비).
--           고치지 않는다 — 다시 만들려면 프롬프트 판(prompt_version)을 올려 새 키로 만든다.
-- ai_calls: 요청 한 번 = 한 줄(덧붙이기만). attempts = 실제 Anthropic 호출 수(재시도 포함). 하루 상한은 이 합으로 센다.
CREATE TABLE ai_cache (
    cache_key      text        PRIMARY KEY,
    task           text        NOT NULL,
    prompt_version text        NOT NULL,
    model          text        NOT NULL,
    output         jsonb       NOT NULL,
    input_tokens   integer     NOT NULL DEFAULT 0,
    output_tokens  integer     NOT NULL DEFAULT 0,
    latency_ms     integer     NOT NULL DEFAULT 0,
    created_by     uuid        REFERENCES users (id),
    created_at     timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE ai_calls (
    id            bigserial   PRIMARY KEY,
    task          text        NOT NULL,
    cache_key     text        NOT NULL,
    user_id       uuid        REFERENCES users (id),
    source        text        NOT NULL CHECK (source IN ('live', 'cache', 'fallback')),
    outcome       text        NOT NULL,
    model         text        NOT NULL,
    attempts      integer     NOT NULL DEFAULT 0 CHECK (attempts >= 0),
    input_tokens  integer     NOT NULL DEFAULT 0,
    output_tokens integer     NOT NULL DEFAULT 0,
    latency_ms    integer     NOT NULL DEFAULT 0,
    http_status   integer     NOT NULL DEFAULT 0,
    request_id    text        NOT NULL DEFAULT '',
    created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ai_calls_created_idx ON ai_calls (created_at);
CREATE INDEX ai_calls_user_created_idx ON ai_calls (user_id, created_at);

CREATE TRIGGER ai_cache_no_update BEFORE UPDATE ON ai_cache
    FOR EACH ROW EXECUTE FUNCTION bustar_forbid_update();
CREATE TRIGGER ai_calls_no_update BEFORE UPDATE ON ai_calls
    FOR EACH ROW EXECUTE FUNCTION bustar_forbid_update();
