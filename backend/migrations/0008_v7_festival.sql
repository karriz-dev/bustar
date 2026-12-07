-- 0008 — 덱 v7(D-36 · D-38): 축제 종목 설명(profile) · 확장 존 매출 갈래. 더하기만 — 예전 API 판이 이 스키마에서도 돈다.

-- 종목 설명(Baseline / Upside · 트랜치 글 · 일정 · 가상 발행인 · 운영사 · 신탁 고정 정보). internal/festival.Profile 의 JSON.
-- 예전 종목은 NULL.
ALTER TABLE events ADD COLUMN profile jsonb;

-- 매출 원장 갈래 넓힘: 축제 종목의 확장 존 F&B 입점수수료 · MD 마진(SPC 몫). 예전 값은 그대로 허용.
ALTER TABLE sales_ledger DROP CONSTRAINT sales_ledger_channel_check;
ALTER TABLE sales_ledger ADD CONSTRAINT sales_ledger_channel_check
    CHECK (channel IN ('ticket', 'sponsor', 'fnb_md', 'zone_fnb', 'zone_md'));
