-- 0005 — 투자자 M4(D-30): Google 로그인 계정 · 수탁형 devnet 지갑 · 데모 KYC · 청약 · 배정(Maker/Checker) ·
-- 공유 링크 · 가상 예매. 덧붙이기만(기존 표 · 칸을 지우거나 바꾸지 않는다 — kyc_status 허용 값에 pending · revoked 만 더함).

ALTER TABLE users
    ADD COLUMN auth_provider text NOT NULL DEFAULT 'password' CHECK (auth_provider IN ('password', 'google')),
    ADD COLUMN email         text NOT NULL DEFAULT '',
    ADD COLUMN google_sub    text UNIQUE;

ALTER TABLE users DROP CONSTRAINT users_kyc_status_check;
ALTER TABLE users ADD CONSTRAINT users_kyc_status_check CHECK (kyc_status IN ('verified', 'pending', 'revoked', 'none', 'n/a'));

-- 수탁형 지갑(Google 투자자 한 명당 하나). encrypted_secret 은 체인 게이트웨이가 AES-256-GCM 으로 암호화한 비밀키다 —
-- 암호화 열쇠는 게이트웨이(chain.env)에만 있고 백엔드 · DB 에는 없다. 이 칸은 응답 · 로그에 싣지 않고, 읽는 코드는
-- store.CustodialSigner 한 곳뿐이다. 데모 리셋에도 지우지 않는다.
CREATE TABLE custodial_wallets (
    id               uuid        PRIMARY KEY,
    user_id          uuid        NOT NULL UNIQUE REFERENCES users (id) ON DELETE CASCADE,
    public_key       text        NOT NULL UNIQUE,
    encrypted_secret text        NOT NULL,
    key_version      text        NOT NULL,
    alg              text        NOT NULL,
    wallet_ref       text        NOT NULL,
    created_at       timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER custodial_wallets_no_update BEFORE UPDATE ON custodial_wallets
    FOR EACH ROW EXECUTE FUNCTION bustar_forbid_update();

-- 데모 KYC 기록(덧붙이기만). 지금 상태는 users.kyc_status(같은 트랜잭션에서 바꾼다).
CREATE TABLE kyc_events (
    id          uuid        PRIMARY KEY,
    user_id     uuid        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    action      text        NOT NULL CHECK (action IN ('apply', 'approve', 'revoke')),
    from_status text        NOT NULL,
    to_status   text        NOT NULL,
    limit_won   bigint      NOT NULL DEFAULT 0 CHECK (limit_won >= 0),
    actor_id    uuid        REFERENCES users (id),
    created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX kyc_events_user_idx ON kyc_events (user_id, created_at DESC);

CREATE TRIGGER kyc_events_no_update BEFORE UPDATE ON kyc_events
    FOR EACH ROW EXECUTE FUNCTION bustar_forbid_update();

-- 청약(종목 · 계정마다 한 건). 청약금은 신탁 보관(모의). 배정은 allocation_* 에서 계산한다.
CREATE TABLE subscriptions (
    id         uuid        PRIMARY KEY,
    event_id   uuid        NOT NULL REFERENCES events (id) ON DELETE CASCADE,
    user_id    uuid        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    units      bigint      NOT NULL CHECK (units >= 1),
    amount     bigint      NOT NULL CHECK (amount >= 0),
    is_seed    boolean     NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (event_id, user_id)
);
CREATE INDEX subscriptions_user_idx ON subscriptions (user_id, created_at DESC);

CREATE TRIGGER subscriptions_no_update BEFORE UPDATE ON subscriptions
    FOR EACH ROW EXECUTE FUNCTION bustar_forbid_update();

-- 배정 요청(Maker — 증권사). 확정 전 다시 요청하면 새 판. result = internal/alloc.Result 의 JSON.
CREATE TABLE allocation_requests (
    id           uuid        PRIMARY KEY,
    event_id     uuid        NOT NULL REFERENCES events (id) ON DELETE CASCADE,
    version      integer     NOT NULL CHECK (version >= 1),
    offered      bigint      NOT NULL,
    total        bigint      NOT NULL,
    allocated    bigint      NOT NULL,
    result       jsonb       NOT NULL,
    requested_by uuid        NOT NULL REFERENCES users (id),
    created_at   timestamptz NOT NULL DEFAULT now(),
    UNIQUE (event_id, version)
);

CREATE TRIGGER allocation_requests_no_update BEFORE UPDATE ON allocation_requests
    FOR EACH ROW EXECUTE FUNCTION bustar_forbid_update();

-- 배정 확정(Checker — 운영자 · 신탁, 요청한 사람과 달라야 한다). 종목당 한 번.
CREATE TABLE allocation_approvals (
    id          uuid        PRIMARY KEY,
    event_id    uuid        NOT NULL UNIQUE REFERENCES events (id) ON DELETE CASCADE,
    request_id  uuid        NOT NULL UNIQUE REFERENCES allocation_requests (id) ON DELETE CASCADE,
    approved_by uuid        NOT NULL REFERENCES users (id),
    created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER allocation_approvals_no_update BEFORE UPDATE ON allocation_approvals
    FOR EACH ROW EXECUTE FUNCTION bustar_forbid_update();

-- 공유 링크(STAR Stage, T15) — 계정 · 종목마다 하나. 보상은 예매 · 방문에만(청약 전환 보상 없음).
CREATE TABLE share_links (
    id         uuid        PRIMARY KEY,
    code       text        NOT NULL UNIQUE,
    event_id   uuid        NOT NULL REFERENCES events (id) ON DELETE CASCADE,
    user_id    uuid        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (event_id, user_id)
);

CREATE TRIGGER share_links_no_update BEFORE UPDATE ON share_links
    FOR EACH ROW EXECUTE FUNCTION bustar_forbid_update();

-- 가상 예매(모의 — 실제 결제 없음). 홍보 지표로만 센다(매출 원장 sales_ledger 와 섞지 않는다).
CREATE TABLE bookings (
    id            uuid        PRIMARY KEY,
    event_id      uuid        NOT NULL REFERENCES events (id) ON DELETE CASCADE,
    share_link_id uuid        REFERENCES share_links (id) ON DELETE CASCADE,
    quantity      integer     NOT NULL CHECK (quantity BETWEEN 1 AND 4),
    amount        bigint      NOT NULL CHECK (amount >= 0),
    created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX bookings_event_idx ON bookings (event_id);
CREATE INDEX bookings_share_idx ON bookings (share_link_id);

CREATE TRIGGER bookings_no_update BEFORE UPDATE ON bookings
    FOR EACH ROW EXECUTE FUNCTION bustar_forbid_update();
