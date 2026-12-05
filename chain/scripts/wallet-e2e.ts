// 사용자 지갑(수탁형, D-30) 흐름을 게이트웨이 HTTP 로 끝까지 — 백엔드 순서 그대로:
//   발행 → 가입(지갑 2개, 1개는 동결 토큰 계정까지) → KYC → 인가 · 비인가 · 동결 전송 → 배정분 일괄 전송
//   → 사용자 서명 보내기(허가 지갑 성공 · investor-x Hook 거부) → 지갑 잔고 → [정산] 발행인 잔량 부분 소각
//   → 분배(투자자 보유분만, 1주당 지급액 × 보유) → 전량 소각 → 공급량 0 · 지갑 잔고 0.
//
//   BUSTAR_GATEWAY_URL=… BUSTAR_CHAIN_TOKEN=… node scripts/wallet-e2e.ts
//
// 단계마다 기대를 적고 응답을 기록한다(기록은 devnet → chain/records/, localnet → target/records/).
// **암호문(encryptedSecret)은 기록 · 출력에서 지운다.** 토큰 · 열쇠는 환경변수로만 받고 출력하지 않는다.
// 로컬 전용 단계(BUSTAR_E2E_PHASE): main(기본) · restarted(재시작 뒤 — 같은 키 409 · 서명 복호화) · nokey(열쇠 없음 503) · wrongkey(다른 열쇠 422).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { PublicKey } from '@solana/web3.js';
import { CLUSTER, connect, nowKst } from './lib/env.ts';

const BASE = process.env.BUSTAR_GATEWAY_URL ?? 'http://127.0.0.1:8090';
const TOKEN = process.env.BUSTAR_CHAIN_TOKEN ?? '';
if (TOKEN.length < 32) throw new Error('BUSTAR_CHAIN_TOKEN 이 필요하다');
const PHASE = process.env.BUSTAR_E2E_PHASE ?? 'main';
const RUN = process.env.BUSTAR_E2E_RUN ?? new Date().toISOString().replace(/[-:TZ.]/g, '').slice(0, 14);
const DISCLOSURE = process.env.BUSTAR_DISCLOSURE_URL ?? 'https://bustar.carl-lee.dev/disclosures/WAVE-27';
/** WAVE-27 판매율 85%: 투자자 몫 4억 5,680만 ÷ 40,000주 = 1주당 11,420(가상 원화) — api.md §5.7 */
const PER_UNIT = BigInt(process.env.BUSTAR_E2E_PER_UNIT ?? '11420');
/** 로컬에서만: 지갑 하루 상한 시험(게이트웨이를 그 상한으로 띄웠을 때) */
const EXPECT_LIMIT = process.env.BUSTAR_E2E_EXPECT_LIMIT ? Number(process.env.BUSTAR_E2E_EXPECT_LIMIT) : null;
/** 로컬 단계 사이에 사용자 지갑 암호문을 넘기는 파일(컨테이너 /tmp — 저장소 · 기록에 남기지 않는다) */
const LOCAL_SECRETS = '/tmp/wallet-e2e-secrets.json';

type Body = Record<string, unknown> & { ok?: boolean; signature?: string | null; error?: { layer?: string; code?: string } | null };
type Resp = { status: number; body: Body };
type Expect = { status?: number; ok?: boolean; layer?: string; code?: string; hasSignature?: boolean; check?: (r: Resp) => string | null };
type Step = { id: string; scene?: string; what: string; request: { method: string; path: string; key?: string; body?: unknown }; expect: Expect;
  matched: boolean; mismatch: string | null; response: Resp; ms: number };
const steps: Step[] = [];

/** 기록 · 출력에서 암호문을 지운다(요청 signer 와 응답 wallet 둘 다). */
function redact<T>(v: T): T {
  if (v === undefined) return v;
  return JSON.parse(JSON.stringify(v, (k, x) => (k === 'encryptedSecret' && typeof x === 'string' ? '<redacted>' : x)));
}

async function call(method: string, path: string, opts: { key?: string; body?: unknown } = {}): Promise<Resp> {
  const headers: Record<string, string> = { 'content-type': 'application/json', authorization: `Bearer ${TOKEN}` };
  if (opts.key) headers['idempotency-key'] = opts.key;
  const res = await fetch(`${BASE}${path}`, { method, headers, body: opts.body === undefined ? undefined : JSON.stringify(opts.body) });
  return { status: res.status, body: (await res.json()) as Body };
}

async function step(id: string, what: string, method: string, path: string, expect: Expect,
  opts: { key?: string; body?: unknown; scene?: string } = {}): Promise<Resp> {
  const t0 = Date.now();
  const r = await call(method, path, opts);
  const ms = Date.now() - t0;
  const want = { status: 200, ...expect };
  const p: string[] = [];
  if (r.status !== want.status) p.push(`status ${r.status} != ${want.status}`);
  if (want.ok !== undefined && r.body.ok !== want.ok) p.push(`ok ${r.body.ok} != ${want.ok}`);
  if (want.layer && r.body.error?.layer !== want.layer) p.push(`layer ${r.body.error?.layer} != ${want.layer}`);
  if (want.code && r.body.error?.code !== want.code) p.push(`code ${r.body.error?.code} != ${want.code}`);
  if (want.hasSignature !== undefined && !!r.body.signature !== want.hasSignature) p.push(`signature ${r.body.signature ?? null}`);
  let extra: string | null = null;
  try { extra = want.check?.(r) ?? null; } catch (e) { extra = `check threw: ${e instanceof Error ? e.message : e}`; }
  if (extra) p.push(extra);
  const matched = p.length === 0;
  steps.push({ id, scene: opts.scene, what, request: { method, path, key: opts.key, body: redact(opts.body) }, expect: { ...want, check: undefined },
    matched, mismatch: matched ? null : p.join('; '), response: redact(r), ms });
  console.log(`[${matched ? 'PASS' : 'MISMATCH'}] ${id} — ${r.status} ok=${r.body.ok} ${r.body.error ? `${r.body.error.layer}/${r.body.error.code}` : ''} ${r.body.signature ?? ''} (${ms}ms)`);
  if (!matched) console.log(`         ${p.join('; ')}\n         ${JSON.stringify(redact(r.body)).slice(0, 700)}`);
  return r;
}

const k = (name: string) => `we2e-${RUN}-${name}`;
type W = { walletRef: string; publicKey: string; encryptedSecret: string; keyVersion: number };
const signerOf = (w: W) => ({ walletRef: w.walletRef, publicKey: w.publicKey, encryptedSecret: w.encryptedSecret, keyVersion: w.keyVersion });
type Sec = { mint: string; balance: string; accountState: string | null; frozen: boolean; whitelisted: boolean; tokenAccountExists: boolean };
const secOf = (r: Resp, mint: string) => (r.body.securities as Sec[]).find((s) => s.mint === mint);

let aborted: string | null = null;
let mint = '';
const cost: Record<string, string[]> = {};
const users: Record<string, W> = {};

async function main() {
  const st = await step('status', '상태 — 지갑 열쇠 설정(walletVault.configured)', 'GET', '/v1/status', {
    ok: true, check: (r) => (r.body.walletVault as { configured: boolean })?.configured ? null : `walletVault ${JSON.stringify(r.body.walletVault)}`,
  });
  const authority = (st.body.wallets as { label: string; publicKey: string }[]).find((w) => w.label === 'authority')!.publicKey;

  const secBody = {
    symbol: 'WAVE-27', name: 'WAVE-27 광안리 썸머 웨이브 페스티벌', uri: DISCLOSURE,
    additionalMetadata: { disclosure: DISCLOSURE, notice: '가상 데이터 · 모의 연동 · 원금 비보장 (devnet 시연)', unit: '1 token = 1주 = 10,000원' },
    decimals: 0, supply: '40000', issuer: 'issuer',
  };
  const created = await step('security-create', '종목 mint 발행(확장 4개 + 메타데이터 + 발행인 KYC + 40,000 발행)', 'POST', '/v1/securities', {
    ok: true, hasSignature: true, check: (r) => (r.body.security as { complete: boolean }).complete ? null : 'incomplete',
  }, { key: k('security'), body: secBody, scene: 'security-create' });
  mint = (created.body.security as { mint: string }).mint;
  if (!created.body.ok) throw new Error('발행 실패');

  // ── 가입: 지갑 만들기 ───────────────────────────────────
  const ref1 = `e2e-${RUN}-user-1`;
  const ref2 = `e2e-${RUN}-user-2`;
  const w1 = await step('wallet-create-1', '가입 — 사용자 지갑 1(종목 토큰 계정까지: 기본 동결)', 'POST', '/v1/wallets', {
    ok: true, hasSignature: true,
    check: (r) => {
      const w = r.body.wallet as Record<string, unknown>;
      const t = r.body.tokenAccount as { prepared: boolean; after: { accountState: string; whitelisted: boolean } };
      if (typeof w.encryptedSecret !== 'string' || Buffer.from(w.encryptedSecret, 'base64').length !== 60) return 'encryptedSecret 꼴';
      if (w.keyVersion !== 1 || w.alg !== 'AES-256-GCM' || w.aad !== `bustar-wallet:v1:${ref1}:${w.publicKey}`) return `wallet ${JSON.stringify(redact(w))}`;
      return t.prepared && t.after.accountState === 'frozen' && !t.after.whitelisted ? null : JSON.stringify(t);
    },
  }, { key: k('wallet-1'), body: { walletRef: ref1, mint } });
  users.u1 = { ...(w1.body.wallet as W) };
  cost.walletCreateWithTokenAccount = [w1.body.signature as string];
  const w2 = await step('wallet-create-2', '가입 — 사용자 지갑 2(체인 쓰기 없음)', 'POST', '/v1/wallets', {
    ok: true, hasSignature: false, check: (r) => r.body.tokenAccount === null && r.body.transactions && (r.body.transactions as unknown[]).length === 0 ? null : 'tokenAccount',
  }, { key: k('wallet-2'), body: { walletRef: ref2 } });
  users.u2 = { ...(w2.body.wallet as W) };
  const u1 = users.u1;
  const u2 = users.u2;
  await step('wallet-create-repeat', '같은 키 · 같은 본문 다시 → 같은 지갑 · 같은 암호문(repeated)', 'POST', '/v1/wallets', {
    ok: true,
    check: (r) => {
      const w = r.body.wallet as W;
      return w.publicKey === u1.publicKey && w.encryptedSecret === u1.encryptedSecret && (r.body.idempotency as { repeated: boolean }).repeated ? null : 'not same';
    },
  }, { key: k('wallet-1'), body: { walletRef: ref1, mint } });
  await step('wallet-create-same-ref', '다른 키 · 같은 walletRef → 같은 지갑(existing)', 'POST', '/v1/wallets', {
    ok: true, check: (r) => (r.body.wallet as W & { existing?: boolean }).publicKey === u1.publicKey && (r.body.wallet as { existing?: boolean }).existing ? null : 'not existing',
  }, { key: k('wallet-1-again'), body: { walletRef: ref1, mint } });
  await step('wallet-create-bad-ref', 'walletRef 꼴 틀림 → 400', 'POST', '/v1/wallets', { status: 400, ok: false, code: 'INVALID_REQUEST' },
    { key: k('wallet-bad'), body: { walletRef: 'has space' } });

  if (EXPECT_LIMIT !== null) {
    // 상한까지 만들고 한 번 더 → 429 (이미 2개 만들었다)
    for (let i = 3; i <= EXPECT_LIMIT; i++) {
      await step(`wallet-create-${i}`, `상한 안 지갑 ${i}`, 'POST', '/v1/wallets', { ok: true }, { key: k(`wallet-${i}`), body: { walletRef: `e2e-${RUN}-user-${i}` } });
    }
    await step('wallet-daily-limit', `하루 상한 ${EXPECT_LIMIT} 넘음 → 429`, 'POST', '/v1/wallets', {
      status: 429, ok: false, code: 'WALLET_DAILY_LIMIT',
      check: (r) => ((r.body.error as unknown as { details: { limit: number } }).details.limit === EXPECT_LIMIT ? null : 'limit'),
    }, { key: k('wallet-over'), body: { walletRef: `e2e-${RUN}-user-over` } });
  }

  await step('wallet-read-1-before-kyc', '지갑 1 잔고(KYC 전) — 토큰 계정 동결 · 0주 · 화이트리스트 밖', 'GET', `/v1/wallets/${u1.publicKey}?mint=${mint}`, {
    ok: true,
    check: (r) => {
      const s = secOf(r, mint);
      const w = r.body.wallet as { kind: string; walletRef: string };
      return s && s.frozen && s.balance === '0' && !s.whitelisted && w.kind === 'user' && w.walletRef === ref1 && (r.body.sol as { lamports: number }).lamports === 0
        ? null : JSON.stringify(r.body).slice(0, 400);
    },
  });
  await step('wallet-read-2-no-account', '지갑 2 잔고 — 토큰 계정 없음', 'GET', `/v1/wallets/${u2.publicKey}?mint=${mint}`, {
    ok: true, check: (r) => secOf(r, mint)?.tokenAccountExists === false ? null : 'exists',
  });

  // ── KYC · 기본 장면 ─────────────────────────────────────
  await step('transfer-frozen-new-wallet', 'KYC 전 issuer → 지갑 1(가입 때 만든 동결 계정) 10주 → Token-2022 거부', 'POST', '/v1/transfers', {
    ok: false, hasSignature: true, layer: 'token-2022', code: 'ACCOUNT_FROZEN',
  }, { key: k('t-frozen-u1'), body: { mint, from: 'issuer', to: u1.publicKey, amount: 10 } });
  await step('kyc-approve-a', 'investor-a KYC 승인', 'POST', '/v1/kyc/approve', { ok: true, hasSignature: true },
    { key: k('kyc-a'), body: { mint, wallet: 'investor-a' }, scene: 'kyc-approve' });
  const kyc1 = await step('kyc-approve-u1', '지갑 1 KYC 승인(동결 해제 + 화이트리스트 — 공개키로)', 'POST', '/v1/kyc/approve', {
    ok: true, hasSignature: true,
    check: (r) => (r.body.kyc as { changes: string[] }).changes.join(',') === 'thaw,whitelist-add' ? null : JSON.stringify(r.body.kyc),
  }, { key: k('kyc-u1'), body: { mint, wallet: u1.publicKey } });
  cost.kycApprove = [kyc1.body.signature as string];
  const kyc2 = await step('kyc-approve-u2', '지갑 2 KYC 승인(토큰 계정 생성 + 동결 해제 + 화이트리스트)', 'POST', '/v1/kyc/approve', {
    ok: true, hasSignature: true,
    check: (r) => (r.body.kyc as { changes: string[] }).changes.join(',') === 'create-token-account,thaw,whitelist-add' ? null : JSON.stringify(r.body.kyc),
  }, { key: k('kyc-u2'), body: { mint, wallet: u2.publicKey } });
  cost.kycApproveWithTokenAccount = [kyc2.body.signature as string];
  await step('transfer-authorized', '인가 전송 issuer → investor-a 40주 — Hook 통과', 'POST', '/v1/transfers', {
    ok: true, hasSignature: true, check: (r) => (r.body.logs as string[]).some((l) => l.includes('BUSTAR_HOOK_PASS')) ? null : 'no PASS',
  }, { key: k('t-auth'), body: { mint, from: 'issuer', to: 'investor-a', amount: 40 }, scene: 'transfer-authorized' });
  await step('open-x-thaw-only', 'investor-x 토큰 계정 + 동결만 해제(화이트리스트 밖)', 'POST', '/v1/token-accounts', { ok: true, hasSignature: true },
    { key: k('open-x'), body: { mint, wallet: 'investor-x', thaw: true }, scene: 'token-account-thaw-only' });
  await step('transfer-unauthorized', '비인가 전송 issuer → investor-x 10주 — Transfer Hook 거부(RECIPIENT_NOT_WHITELISTED)', 'POST', '/v1/transfers', {
    ok: false, hasSignature: true, layer: 'hook', code: 'RECIPIENT_NOT_WHITELISTED',
  }, { key: k('t-unauth'), body: { mint, from: 'issuer', to: 'investor-x', amount: 10 }, scene: 'transfer-unauthorized' });
  await step('transfer-frozen', 'KYC 전 issuer → investor-b 20주 — Token-2022 거부(ACCOUNT_FROZEN)', 'POST', '/v1/transfers', {
    ok: false, hasSignature: true, layer: 'token-2022', code: 'ACCOUNT_FROZEN',
  }, { key: k('t-frozen-b'), body: { mint, from: 'issuer', to: 'investor-b', amount: 20 }, scene: 'transfer-frozen' });
  await step('kyc-approve-b', 'investor-b KYC 승인', 'POST', '/v1/kyc/approve', { ok: true, hasSignature: true }, { key: k('kyc-b'), body: { mint, wallet: 'investor-b' } });

  // ── 배정분 일괄 전송 ─────────────────────────────────────
  await step('batch-too-much', '일괄 전송 수량 합 > 발행인 잔고 → 409(체인에 쓰지 않음)', 'POST', '/v1/transfers/batch', {
    status: 409, ok: false, code: 'INSUFFICIENT_TOKEN_BALANCE',
  }, { key: k('batch-too-much'), body: { mint, from: 'issuer', transfers: [{ to: u1.publicKey, amount: 40000 }] } });
  const batch = await step('transfer-batch', '배정분 일괄 전송 issuer → 지갑 1 40 · 지갑 2 30 · investor-b 20(사람마다 서명)', 'POST', '/v1/transfers/batch', {
    ok: true, hasSignature: true,
    check: (r) => {
      const b = r.body.batch as { okCount: number; count: number; sentAmount: string; items: { ok: boolean; signature: string; ref: string; after: { balance: string } }[] };
      const sigs = new Set(b.items.map((i) => i.signature));
      return b.count === 3 && b.okCount === 3 && b.sentAmount === '90' && sigs.size === 3 && b.items[0].ref === 'alloc-u1' && b.items[0].after.balance === '40'
        ? null : JSON.stringify(b).slice(0, 400);
    },
  }, {
    key: k('batch'), scene: 'transfer-batch',
    body: { mint, from: 'issuer', transfers: [{ to: u1.publicKey, amount: 40, ref: 'alloc-u1' }, { to: u2.publicKey, amount: 30, ref: 'alloc-u2' }, { to: 'investor-b', amount: 20, ref: 'alloc-b' }] },
  });
  cost.allocationTransfer = [(batch.body.batch as { items: { signature: string }[] }).items[0].signature];
  await step('transfer-batch-repeat', '같은 키로 일괄 전송 다시 → 같은 결과(체인 쓰기 0)', 'POST', '/v1/transfers/batch', {
    ok: true, check: (r) => r.body.signature === batch.body.signature && (r.body.idempotency as { repeated: boolean }).repeated ? null : 'not same',
  }, { key: k('batch'), body: { mint, from: 'issuer', transfers: [{ to: u1.publicKey, amount: 40, ref: 'alloc-u1' }, { to: u2.publicKey, amount: 30, ref: 'alloc-u2' }, { to: 'investor-b', amount: 20, ref: 'alloc-b' }] } });
  await step('wallet-read-1', '지갑 1 잔고 — 40주 · 동결 해제 · 화이트리스트', 'GET', `/v1/wallets/${u1.publicKey}?mint=${mint}`, {
    ok: true, check: (r) => { const s = secOf(r, mint); return s && s.balance === '40' && !s.frozen && s.whitelisted && !(r.body.cache as { hit: boolean }).hit ? null : JSON.stringify(s); },
  });
  await step('wallet-read-1-cached', '지갑 1 잔고 다시(5초 안) → 캐시', 'GET', `/v1/wallets/${u1.publicKey}?mint=${mint}`, {
    ok: true, check: (r) => (r.body.cache as { hit: boolean }).hit ? null : 'no cache hit',
  });
  await step('wallet-read-1-all', '지갑 1 잔고(mint 없이 — 가진 BUSTAR 종목 전부)', 'GET', `/v1/wallets/${u1.publicKey}`, {
    ok: true, check: (r) => secOf(r, mint)?.balance === '40' ? null : JSON.stringify(r.body.securities),
  });

  // ── 사용자 서명 보내기 ───────────────────────────────────
  const sendBody = (to: string, amount: number, signer: unknown) => ({ mint, from: u1.publicKey, to, amount, signer });
  await step('wallet-send-no-signer', '사용자 지갑에서 signer 없이 → 422 SIGNER_NOT_HELD', 'POST', '/v1/transfers', { status: 422, ok: false, code: 'SIGNER_NOT_HELD' },
    { key: k('send-nosigner'), body: { mint, from: u1.publicKey, to: u2.publicKey, amount: 1 } });
  await step('wallet-send-wrong-ref', 'signer.walletRef 가 다름(AAD 불일치) → 422 WALLET_DECRYPT_FAILED', 'POST', '/v1/transfers', { status: 422, ok: false, code: 'WALLET_DECRYPT_FAILED' },
    { key: k('send-wrongref'), body: sendBody(u2.publicKey, 1, { ...signerOf(u1), walletRef: ref2 }) });
  await step('wallet-send-other-secret', '지갑 2 의 암호문으로 지갑 1 에서 보내기 → 422(복호화 실패)', 'POST', '/v1/transfers', { status: 422, ok: false, code: 'WALLET_DECRYPT_FAILED' },
    { key: k('send-othersecret'), body: sendBody(u2.publicKey, 1, { ...signerOf(u1), encryptedSecret: u2.encryptedSecret }) });
  await step('wallet-send-pubkey-mismatch', 'signer.publicKey ≠ from → 422 WALLET_PUBLIC_KEY_MISMATCH', 'POST', '/v1/transfers', { status: 422, ok: false, code: 'WALLET_PUBLIC_KEY_MISMATCH' },
    { key: k('send-mismatch'), body: sendBody(u2.publicKey, 1, signerOf(u2)) });
  await step('wallet-send-bad-version', 'keyVersion 2(없음) → 422 WALLET_KEY_VERSION_UNSUPPORTED', 'POST', '/v1/transfers', { status: 422, ok: false, code: 'WALLET_KEY_VERSION_UNSUPPORTED' },
    { key: k('send-badver'), body: sendBody(u2.publicKey, 1, { ...signerOf(u1), keyVersion: 2 }) });
  await step('wallet-send-demo-with-signer', '데모 지갑(issuer)에 signer → 400', 'POST', '/v1/transfers', { status: 400, ok: false, code: 'INVALID_REQUEST' },
    { key: k('send-demo-signer'), body: { mint, from: 'issuer', to: u2.publicKey, amount: 1, signer: signerOf(u1) } });
  const sendOk = await step('wallet-transfer-authorized', '사용자 서명 지갑 1 → 지갑 2(KYC 완료) 5주 — Hook 통과', 'POST', '/v1/transfers', {
    ok: true, hasSignature: true,
    check: (r) => {
      const a = r.body.after as { from: { balance: string }; to: { balance: string } };
      return a.from.balance === '35' && a.to.balance === '35' && (r.body.logs as string[]).some((l) => l.includes('BUSTAR_HOOK_PASS')) ? null : JSON.stringify(a);
    },
  }, { key: k('send-ok'), body: sendBody(u2.publicKey, 5, signerOf(u1)), scene: 'wallet-transfer-authorized' });
  cost.userSend = [sendOk.body.signature as string];
  await step('wallet-transfer-repeat', '같은 키 · 다시 싼 것처럼 암호문만 다른 요청 → 같은 결과(암호문은 멱등 비교 밖)', 'POST', '/v1/transfers', {
    ok: true, check: (r) => r.body.signature === sendOk.body.signature && (r.body.idempotency as { repeated: boolean }).repeated ? null : 'not same',
  }, { key: k('send-ok'), body: sendBody(u2.publicKey, 5, { ...signerOf(u1), encryptedSecret: u2.encryptedSecret }) });
  const sendX = await step('wallet-transfer-unauthorized', '사용자 서명 지갑 1 → investor-x 5주 — Transfer Hook 거부(RECIPIENT_NOT_WHITELISTED)', 'POST', '/v1/transfers', {
    ok: false, hasSignature: true, layer: 'hook', code: 'RECIPIENT_NOT_WHITELISTED',
    check: (r) => (r.body.after as { from: { balance: string } }).from.balance === '35' ? null : 'balance changed',
  }, { key: k('send-x'), body: sendBody('investor-x', 5, signerOf(u1)), scene: 'wallet-transfer-unauthorized' });
  cost.userSendRejected = [sendX.body.signature as string];

  // ── 정산 뒤(백엔드 순서): 발행인 잔량 부분 소각 → 분배(투자자 보유분만) → 전량 소각 ──
  const holders = await step('holders', '보유자(정산 전)', 'GET', `/v1/securities/${mint}/holders`, { ok: true });
  const hs = holders.body.holders as { label: string | null; wallet: string; balance: string | null }[];
  const issuerBal = hs.find((h) => h.label === 'issuer')?.balance ?? '0';
  const investorUnits = hs.filter((h) => h.label !== 'issuer').reduce((s, h) => s + BigInt(h.balance ?? '0'), 0n);
  await step('burn-issuer-remainder', `발행인 잔량 부분 소각 ${issuerBal}주(데모 지갑 밖 배정분 — 계좌부 · 신탁 지급(모의))`, 'POST', '/v1/burns', {
    ok: true, hasSignature: true,
    check: (r) => { const b = r.body.burn as { scope: string; supplyAfter: string; complete: boolean }; return b.scope === 'partial' && b.supplyAfter === investorUnits.toString() && b.complete ? null : JSON.stringify(b); },
  }, { key: k('preburn'), body: { mint, burns: [{ wallet: 'issuer', amount: issuerBal }] }, scene: 'burn-issuer-remainder' });
  const total = PER_UNIT * investorUnits;
  const dist = await step('distribution', `정산 분배(백엔드 순서) — 투자자 보유 ${investorUnits}주 × 1주당 ${PER_UNIT} = ${total} vKRW(가상), 보유자별 지급 서명`, 'POST', '/v1/distributions', {
    ok: true, hasSignature: true,
    check: (r) => {
      const d = r.body.distribution as { complete: boolean; dust: string; holders: { label: string | null; wallet: string; balance: string; amount: string; signature: string | null }[] };
      const wrong = d.holders.filter((h) => BigInt(h.amount) !== PER_UNIT * BigInt(h.balance) || !h.signature || h.label === 'issuer');
      const users = d.holders.filter((h) => h.wallet === u1.publicKey || h.wallet === u2.publicKey).length;
      return d.complete && d.dust === '0' && wrong.length === 0 && users === 2 ? null : JSON.stringify(d.holders);
    },
  }, { key: k('dist'), body: { mint, totalAmount: total.toString(), funding: 'mint' }, scene: 'distribution' });
  const dh = (dist.body.distribution as { holders: { wallet: string; signature: string }[] }).holders;
  cost.distributionPay = [dh.find((h) => h.wallet === u1.publicKey)!.signature];
  await step('wallet-read-1-vkrw', `지갑 1 vKRW = 35 × ${PER_UNIT}`, 'GET', `/v1/wallets/${u1.publicKey}?mint=${mint}`, {
    ok: true, check: (r) => (r.body.payout as { balance: string }).balance === (35n * PER_UNIT).toString() ? null : JSON.stringify(r.body.payout),
  });
  await step('burn', 'PermanentDelegate 전량 소각(보유자 서명 없음, 사용자 지갑 포함) → 공급량 0', 'POST', '/v1/burns', {
    ok: true, hasSignature: true,
    check: (r) => { const b = r.body.burn as { supplyAfter: string; complete: boolean; supplyBefore: string }; return b.complete && b.supplyAfter === '0' && b.supplyBefore === investorUnits.toString() ? null : JSON.stringify(b); },
  }, { key: k('burn'), body: { mint }, scene: 'burn' });
  await step('supply-zero', '공급량 0', 'GET', `/v1/securities/${mint}/supply`, { ok: true, check: (r) => r.body.supply === '0' ? null : `supply ${r.body.supply}` });
  await step('wallet-read-1-after-burn', '지갑 1 — 종목 0주 · vKRW 그대로', 'GET', `/v1/wallets/${u1.publicKey}?mint=${mint}`, {
    ok: true, check: (r) => secOf(r, mint)?.balance === '0' && (r.body.payout as { balance: string }).balance === (35n * PER_UNIT).toString() ? null : 'not zero',
  });
  await step('wallet-read-demo', '데모 지갑(authority) 읽기 → kind demo', 'GET', `/v1/wallets/${authority}?mint=${mint}`, {
    ok: true, check: (r) => (r.body.wallet as { kind: string }).kind === 'demo' ? null : 'kind',
  });
  await step('wallet-read-external', '모르는 공개키(mint 주소) 읽기 → kind external, 종목 없음', 'GET', `/v1/wallets/${mint}`, {
    ok: true, check: (r) => (r.body.wallet as { kind: string }).kind === 'external' && (r.body.securities as unknown[]).length === 0 ? null : 'kind',
  });

  // 지갑 하나당 authority 비용(RPC getTransaction 의 authority 잔액 변화)
  const conn = connect();
  const auth = new PublicKey(authority);
  const costOut: Record<string, { lamports: number; signatures: string[] }> = {};
  for (const [name, sigs] of Object.entries(cost)) {
    let sum = 0;
    for (const s of sigs) {
      // 공용 devnet RPC 는 getTransaction 을 짧은 간격으로 부르면 429("specific RPC call") — 사이를 두고, 막히면 다시.
      let tx = null;
      for (let a = 0; a < 6 && !tx; a++) {
        await new Promise((r) => setTimeout(r, CLUSTER === 'devnet' ? 2500 * (a + 1) : 0));
        tx = await conn.getTransaction(s, { commitment: 'confirmed', maxSupportedTransactionVersion: 0 }).catch(() => null);
      }
      const keys = tx!.transaction.message.getAccountKeys().staticAccountKeys;
      const i = keys.findIndex((x) => x.equals(auth));
      sum += tx!.meta!.preBalances[i] - tx!.meta!.postBalances[i];
    }
    costOut[name] = { lamports: sum, signatures: sigs };
  }
  console.log(`cost(authority lamports): ${JSON.stringify(Object.fromEntries(Object.entries(costOut).map(([n, v]) => [n, v.lamports])))}`);
  steps.push({ id: 'cost', what: '지갑 하나당 authority 비용(lamports, RPC)', request: { method: 'RPC', path: 'getTransaction' }, expect: { ok: true },
    matched: true, mismatch: null, response: { status: 0, body: { ok: true, cost: costOut } }, ms: 0 });

  if (CLUSTER === 'localnet') writeFileSync(LOCAL_SECRETS, JSON.stringify({ mint, run: RUN, users, ref1 }), { mode: 0o600 });
}

/** 로컬 전용: 게이트웨이를 다시 띄운 뒤(같은 열쇠 · 같은 데이터) */
async function restarted() {
  const { mint: m, run, users: u } = JSON.parse(readFileSync(LOCAL_SECRETS, 'utf8')) as { mint: string; run: string; users: Record<string, W> };
  mint = m;
  const kk = (n: string) => `we2e-${run}-${n}`;
  await step('restart-wallet-same-key', '재시작 뒤 같은 키 · 같은 본문 → 409 WALLET_SECRET_NOT_RETAINED(암호문은 메모리에만 있었다)', 'POST', '/v1/wallets', {
    status: 409, ok: false, code: 'WALLET_SECRET_NOT_RETAINED',
  }, { key: kk('wallet-1'), body: { walletRef: u.u1.walletRef, mint } });
  await step('restart-wallet-same-ref', '재시작 뒤 새 키 · 같은 walletRef → 409 WALLET_REF_EXISTS', 'POST', '/v1/wallets', {
    status: 409, ok: false, code: 'WALLET_REF_EXISTS',
  }, { key: kk('wallet-1-after-restart'), body: { walletRef: u.u1.walletRef } });
  await step('restart-signer-decrypts', '재시작 뒤 PG 에 둔 암호문으로 서명 → 체인까지 감(잔고 0 이라 Token-2022 INSUFFICIENT_FUNDS — 서명은 유효)', 'POST', '/v1/transfers', {
    ok: false, hasSignature: true, layer: 'token-2022', code: 'INSUFFICIENT_FUNDS',
  }, { key: kk('send-after-restart'), body: { mint, from: u.u1.publicKey, to: u.u2.publicKey, amount: 1, signer: signerOf(u.u1) } });
}

async function nokey() {
  const { mint: m, users: u } = JSON.parse(readFileSync(LOCAL_SECRETS, 'utf8')) as { mint: string; users: Record<string, W> };
  mint = m;
  await step('nokey-status', '열쇠 없음 — walletVault.configured false', 'GET', '/v1/status', {
    ok: true, check: (r) => (r.body.walletVault as { configured: boolean }).configured === false ? null : 'configured',
  });
  await step('nokey-create', '열쇠 없음 → 지갑 만들기 503 WALLET_KEY_UNAVAILABLE(fail closed)', 'POST', '/v1/wallets', { status: 503, ok: false, code: 'WALLET_KEY_UNAVAILABLE' },
    { key: `nokey-${RUN}`, body: { walletRef: `nokey-${RUN}` } });
  await step('nokey-signer', '열쇠 없음 → 사용자 서명 503', 'POST', '/v1/transfers', { status: 503, ok: false, code: 'WALLET_KEY_UNAVAILABLE' },
    { key: `nokey-send-${RUN}`, body: { mint, from: u.u1.publicKey, to: u.u2.publicKey, amount: 1, signer: signerOf(u.u1) } });
  await step('nokey-read', '열쇠 없음 — 지갑 읽기는 된다', 'GET', `/v1/wallets/${u.u1.publicKey}?mint=${mint}`, { ok: true });
}

async function wrongkey() {
  const { mint: m, users: u } = JSON.parse(readFileSync(LOCAL_SECRETS, 'utf8')) as { mint: string; users: Record<string, W> };
  mint = m;
  await step('wrongkey-signer', '다른 열쇠로 뜬 게이트웨이 → 422 WALLET_DECRYPT_FAILED', 'POST', '/v1/transfers', { status: 422, ok: false, code: 'WALLET_DECRYPT_FAILED' },
    { key: `wrongkey-send-${RUN}`, body: { mint, from: u.u1.publicKey, to: u.u2.publicKey, amount: 1, signer: signerOf(u.u1) } });
}

try {
  if (PHASE === 'main') await main();
  else if (PHASE === 'restarted') await restarted();
  else if (PHASE === 'nokey') await nokey();
  else if (PHASE === 'wrongkey') await wrongkey();
  else throw new Error(`모르는 단계: ${PHASE}`);
} catch (e) {
  aborted = e instanceof Error ? e.message : String(e);
  console.error(`중단: ${aborted}`);
}

const record = { task: 'wallet-e2e(D-30 사용자 지갑 · 백엔드 순서 정산)', phase: PHASE, cluster: CLUSTER, gateway: BASE, run: RUN, recordedAt: nowKst(), aborted, mint,
  users: Object.fromEntries(Object.entries(users).map(([n, w]) => [n, { walletRef: w.walletRef, publicKey: w.publicKey }])), steps };
const dir = CLUSTER === 'devnet' ? new URL('../records/', import.meta.url).pathname : new URL('../target/records/', import.meta.url).pathname;
mkdirSync(dir, { recursive: true });
const file = `${dir}${CLUSTER}-wallet-${PHASE}-${record.recordedAt.replace(/[:+]/g, '').slice(0, 15)}.json`;
const text = JSON.stringify(redact(record), null, 2) + '\n';
if (/"encryptedSecret":\s*"(?!<redacted>)/.test(text)) throw new Error('기록에 암호문이 남았다 — 쓰지 않음');
writeFileSync(file, text);
const bad = steps.filter((s) => !s.matched);
console.log(`mint=${mint}\nrecord: ${file}${existsSync(file) ? '' : ' (없음)'}`);
console.log(bad.length === 0 && !aborted ? `ALL ${steps.length} STEPS MATCHED` : `MISMATCH: ${bad.map((s) => s.id).join(', ')} ${aborted ?? ''}`);
process.exit(bad.length === 0 && !aborted ? 0 : 1);
