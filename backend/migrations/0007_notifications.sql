-- 0007 — 투자자 알림(2026-12-06, api.md §5.8): 저장 + SSE(/me/stream). 덧붙이기만(기존 표 · 칸은 그대로).
-- 알림 한 건 = 한 줄. 읽음(read_at)만 바뀐다 — 다른 칸은 고치지 않는다. 데모 리셋은 데모 투자자 알림만 지운다
-- (Google 계정 · 지갑 · KYC 를 남기는 규칙과 같게 그 계정의 알림도 남긴다).
-- data 에는 화면이 쓸 숫자 · 서명 · 탐색기 링크만(개인키 · 암호문 · 점수 · 다른 사람 이메일은 넣지 않는다).
CREATE TABLE notifications (
    id         bigserial   PRIMARY KEY,
    user_id    uuid        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    type       text        NOT NULL,
    title      text        NOT NULL,
    body       text        NOT NULL,
    event_code text,
    link       text,
    data       jsonb       NOT NULL DEFAULT '{}'::jsonb,
    created_at timestamptz NOT NULL DEFAULT now(),
    read_at    timestamptz
);
CREATE INDEX notifications_user_idx ON notifications (user_id, id DESC);
CREATE INDEX notifications_unread_idx ON notifications (user_id) WHERE read_at IS NULL;
