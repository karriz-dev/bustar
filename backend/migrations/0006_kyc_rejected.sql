-- 0006: KYC 반려(2026-12-06, 디자이너 요청) — 승인 전 거절은 rejected(반려됨), 승인 뒤 철회만 revoked(철회됨).
-- 덧붙이기만: 허용 값에 rejected · reject 를 더한다(기존 값 · 행은 그대로).
ALTER TABLE users DROP CONSTRAINT users_kyc_status_check;
ALTER TABLE users ADD CONSTRAINT users_kyc_status_check CHECK (kyc_status IN ('verified', 'pending', 'rejected', 'revoked', 'none', 'n/a'));

ALTER TABLE kyc_events DROP CONSTRAINT kyc_events_action_check;
ALTER TABLE kyc_events ADD CONSTRAINT kyc_events_action_check CHECK (action IN ('apply', 'approve', 'reject', 'revoke'));
