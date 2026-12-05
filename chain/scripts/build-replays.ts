// 대체 기록(gateway/replays.json)을 실행 기록에서 만든다 — 실제로 devnet 에 남은 서명만, RPC 로 finalized 와
// 성공/실패 여부가 기록과 같은지 확인한 뒤에 싣는다(확인 결과를 verified 에 남긴다).
//
//   BUSTAR_CLUSTER=devnet node scripts/build-replays.ts records/devnet-t03-….json [records/devnet-gateway-….json …]
//
// 게이트웨이 기록이 있으면 그 장면을 쓰고(라이브 응답과 같은 꼴), 없는 장면은 T03 스크립트 기록을 같은 꼴로 바꿔 쓴다.
// 게이트웨이 기록을 여러 개 주면 앞의 기록이 먼저 차지한다(이미 게이트웨이 기록으로 채운 장면은 뒤 기록이 바꾸지 않는다).
import { readFileSync, writeFileSync } from 'node:fs';
import { assertCluster, connect, explorerTx, nowKst } from './lib/env.ts';
import { classifyFailure } from '../gateway/src/chain.ts';

type Scene = { title: string; recordedAt: string; verified?: unknown; response: Record<string, unknown> };

const GATEWAY_SCENES: Record<string, [string, string]> = {
  'security-create': ['security-create', '종목 mint 발행(확장 4개 + 메타데이터 + 발행인 KYC + 40,000 발행)'],
  'kyc-approve-a': ['kyc-approve', 'KYC 승인(토큰 계정 + 동결 해제 + 화이트리스트) — investor-a'],
  'transfer-authorized': ['transfer-authorized', '인가 전송 issuer → investor-a 100주 — Hook 통과'],
  'open-x-thaw-only': ['token-account-thaw-only', 'investor-x 토큰 계정 + 동결만 해제(화이트리스트 밖)'],
  'transfer-unauthorized': ['transfer-unauthorized', '비인가 전송 issuer → investor-x 10주 — Transfer Hook 거부(RECIPIENT_NOT_WHITELISTED)'],
  'transfer-before-kyc': ['transfer-frozen', 'KYC 전 issuer → investor-b 50주 — Token-2022 거부(ACCOUNT_FROZEN)'],
  'kyc-revoke-a': ['kyc-revoke', 'KYC 철회(화이트리스트 제거) — investor-a'],
  'transfer-sender-revoked': ['transfer-sender-not-whitelisted', '철회된 investor-a → investor-b 10주 — Transfer Hook 거부(SENDER_NOT_WHITELISTED)'],
  // 2026-12-05 (T12 · 관리 주소 devnet 확인)
  'transfer-over-limit': ['transfer-over-limit', '한도 초과 issuer → investor-b 60주(전송 뒤 110 > 한도 100) — Transfer Hook 거부(RECIPIENT_LIMIT_EXCEEDED)'],
  'transfer-restricted': ['transfer-restricted', '처분제한 investor-a → investor-b 10주 — Transfer Hook 거부(SENDER_RESTRICTED)'],
  'kyc-revoke-b-freeze': ['kyc-revoke-freeze', 'KYC 철회 + 동결 — investor-b'],
  'transfer-revoked-frozen': ['transfer-revoked-frozen', '동결 철회된 investor-b → investor-a 10주 — Token-2022 거부(ACCOUNT_FROZEN, 보내는 계정)'],
  'distribution': ['distribution', '정산 분배 — 가상 원화 456,000,000(가상) 을 보유 비율대로, 보유자 3명 · 지급 서명 3'],
  'burn-all': ['burn', 'PermanentDelegate 로 보유분 전량 소각(보유자 서명 없음) — 공급량 40,000 → 0'],
};
const T03_SCENES: Record<string, [string, string, string]> = {
  // T03 단계 id → [장면, 제목, operation]
  'mint-create': ['security-create', '종목 mint 생성(확장 4개) — T03 스크립트', 'security.create'],
  'kyc-investor-a': ['kyc-approve', 'KYC 승인 — investor-a (T03 스크립트)', 'kyc.approve'],
  'transfer-authorized': ['transfer-authorized', '인가 전송 issuer → investor-a 100주 (T03 스크립트)', 'transfer'],
  'transfer-unauthorized': ['transfer-unauthorized', '비인가 전송 issuer → investor-x 10주 — Transfer Hook 거부 (T03 스크립트)', 'transfer'],
  'transfer-before-kyc': ['transfer-frozen', 'KYC 전 받기 — Token-2022 거부(ACCOUNT_FROZEN) (T03 스크립트)', 'transfer'],
  'transfer-over-limit': ['transfer-over-limit', '한도 초과 issuer → investor-b 60주 — Transfer Hook 거부(RECIPIENT_LIMIT_EXCEEDED) (T03 스크립트)', 'transfer'],
  'transfer-restricted': ['transfer-restricted', '처분제한 investor-a → investor-b 10주 — Transfer Hook 거부(SENDER_RESTRICTED) (T03 스크립트)', 'transfer'],
  'transfer-sender-not-whitelisted': ['transfer-sender-not-whitelisted', '송신자 미등록 investor-a → investor-b — Transfer Hook 거부 (T03 스크립트)', 'transfer'],
  'burn-by-permanent-delegate': ['burn-partial', 'PermanentDelegate 소각 1주(보유자 서명 없음) — 공급량 0 소각은 T12 (T03 스크립트)', 'burn'],
};

type T03Step = { id: string; what: string; ok: boolean; signature: string; explorerUrl: string; slot: number; at: string; logs: string[]; error: { raw: unknown } | null };

function fromT03(s: T03Step, operation: string): Record<string, unknown> {
  const error = s.ok ? null : classifyFailure(s.logs, s.error?.raw ?? null);
  const tx = { step: s.id, ok: s.ok, signature: s.signature, explorerUrl: explorerTx(s.signature), commitment: 'confirmed', slot: s.slot,
    blockTime: null, feeLamports: null, preflight: false, error, logCount: s.logs.length };
  return { ok: s.ok, source: 'live', operation, signature: s.signature, explorerUrl: explorerTx(s.signature), commitment: 'confirmed',
    slot: s.slot, error, logs: s.logs, transactions: [tx], t03: { id: s.id, what: s.what } };
}

const [t03Path, ...gwPaths] = process.argv.slice(2);
if (!t03Path) throw new Error('사용법: node scripts/build-replays.ts <T03 기록> [게이트웨이 기록 …]');
const scenes: Record<string, Scene> = {};

const t03 = JSON.parse(readFileSync(t03Path, 'utf8')) as { steps: T03Step[] };
for (const s of t03.steps) {
  const m = T03_SCENES[s.id];
  if (m) scenes[m[0]] = { title: m[1], recordedAt: s.at, response: fromT03(s, m[2]) };
}
const fromGateway = new Set<string>();
for (const gwPath of gwPaths) {
  const gw = JSON.parse(readFileSync(gwPath, 'utf8')) as { recordedAt: string; steps: { id: string; scene?: string; what: string; matched: boolean; response: { body: Record<string, unknown> } }[] };
  // 2026-12-06 부터의 기록(wallet-e2e)은 단계마다 scene 을 적는다 — 그 기록은 scene 이 있는 단계만 쓰고, 제목은 단계 설명(what).
  const usesScene = gw.steps.some((s) => !!s.scene);
  for (const s of gw.steps) {
    const m: [string, string] | undefined = usesScene ? (s.scene ? [s.scene, s.what] : undefined) : GATEWAY_SCENES[s.id];
    if (!m || !s.matched || fromGateway.has(m[0])) continue;
    const { idempotency: _drop, ...response } = s.response.body;
    // 장면 시각 = 그 트랜잭션의 체인 blockTime(KST). 없으면 실행 기록의 시각.
    const bt = (response.transactions as { blockTime: number | null }[]).find((t) => t.blockTime)?.blockTime;
    const recordedAt = bt
      ? new Date(bt * 1000).toLocaleString('sv-SE', { timeZone: 'Asia/Seoul' }).replace(' ', 'T') + '+09:00'
      : gw.recordedAt;
    scenes[m[0]] = { title: m[1], recordedAt, response };
    fromGateway.add(m[0]);
  }
}

// 확인 — 모든 서명이 finalized 이고 성공/실패가 기록과 같은가
const conn = connect();
await assertCluster(conn);
const all: { scene: string; sig: string; ok: boolean }[] = [];
for (const [scene, s] of Object.entries(scenes)) {
  for (const t of s.response.transactions as { signature: string | null; ok: boolean }[]) {
    if (t.signature) all.push({ scene, sig: t.signature, ok: t.ok });
  }
}
const st = (await conn.getSignatureStatuses(all.map((a) => a.sig), { searchTransactionHistory: true })).value;
const at = nowKst();
for (const [scene, s] of Object.entries(scenes)) {
  const mine = all.map((a, i) => ({ ...a, st: st[i] })).filter((a) => a.scene === scene);
  const finalized = mine.every((a) => a.st?.confirmationStatus === 'finalized');
  const matches = mine.every((a) => !!a.st && (a.st.err === null) === a.ok);
  s.verified = { at, confirmationStatus: finalized ? 'finalized' : 'not-finalized', matches, signatures: mine.length };
  if (finalized) for (const t of s.response.transactions as { commitment: string }[]) t.commitment = 'finalized';
  if (finalized) s.response.commitment = 'finalized';
  console.log(`${matches && finalized ? 'OK ' : 'BAD'} ${scene} — ${mine.length} sig, finalized=${finalized}, matches=${matches}`);
}

const out = {
  generatedAt: at,
  note: '미리 실행해 devnet 에 남긴 기록. 게이트웨이는 이 장면을 source: "replay" 로만 돌려준다(방금 실행한 것처럼 보이지 않는다). 분배 · 소각(공급량 0)은 가상 원화 토큰(vKRW, 실제 원화 아님)으로 한 기록. 2026-12-06 부터 정산 장면은 백엔드 순서(발행인 잔량 부분 소각 → 투자자 보유분만 분배 → 전량 소각)로 남긴 것이다.',
  scenes,
};
writeFileSync(new URL('../gateway/replays.json', import.meta.url).pathname, JSON.stringify(out, null, 2) + '\n');
const bad = Object.values(scenes).filter((s) => !(s.verified as { matches: boolean; confirmationStatus: string }).matches
  || (s.verified as { confirmationStatus: string }).confirmationStatus !== 'finalized');
console.log(`scenes=${Object.keys(scenes).length} bad=${bad.length}`);
process.exit(bad.length === 0 ? 0 : 1);
