// 게이트웨이를 HTTP 로 끝까지 불러 본다 — 백엔드가 부를 순서 그대로(발행 → KYC → 인가 전송 → 비인가 전송 …).
//
//   BUSTAR_GATEWAY_URL=http://bustar-chain:8090 BUSTAR_CHAIN_TOKEN=… node scripts/gateway-e2e.ts
//
// 단계마다 기대(HTTP 상태 · ok · error.layer/code)를 적고, 게이트웨이 응답을 그대로 기록한다.
// 기대와 다르면 MISMATCH, 종료 코드 1. 기록: devnet → chain/records/, localnet → target/records/.
// 토큰은 환경변수로만 받고 출력하지 않는다.
import { randomBytes } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { utils } from '@anchor-lang/core';
import { PublicKey } from '@solana/web3.js';
import { CLUSTER, connect, nowKst } from './lib/env.ts';
import * as sec from './lib/security.ts';
import { Store, requestHash } from '../gateway/src/store.ts';

/** 로컬 전용: 게이트웨이 데이터 디렉터리(같은 컨테이너). 있으면 재시작 이어 하기 시험을 한다. */
const RESUME_DIR = CLUSTER === 'localnet' ? process.env.BUSTAR_E2E_DATA_DIR : undefined;

const BASE = process.env.BUSTAR_GATEWAY_URL ?? 'http://127.0.0.1:8090';
const TOKEN = process.env.BUSTAR_CHAIN_TOKEN ?? '';
if (TOKEN.length < 32) throw new Error('BUSTAR_CHAIN_TOKEN 이 필요하다');
const RUN = process.env.BUSTAR_E2E_RUN ?? new Date().toISOString().replace(/[-:TZ.]/g, '').slice(0, 14);
const DISCLOSURE = process.env.BUSTAR_DISCLOSURE_URL ?? 'https://bustar.carl-lee.dev/disclosures/WAVE-27';
/** 분배 시험 정산액(가상 원화 최소 단위 = 1원). 기본 4.56억 = WAVE-27 판매율 85% 시나리오의 투자자 몫(원금 4억 + 이익 0.56억). */
const DIST_TOTAL = process.env.BUSTAR_E2E_DIST_TOTAL ?? '456000000';

type Resp = { status: number; body: Record<string, unknown> & { ok?: boolean; signature?: string | null; error?: { layer?: string; code?: string; reason?: string } | null } };
type Expect = { status?: number; ok?: boolean; layer?: string; code?: string; hasSignature?: boolean; check?: (r: Resp) => string | null };
type Step = { id: string; what: string; request: { method: string; path: string; key?: string; body?: unknown; auth: boolean }; expect: Expect; matched: boolean; mismatch: string | null; response: Resp; ms: number };

const steps: Step[] = [];

async function call(method: string, path: string, opts: { key?: string; body?: unknown; auth?: boolean } = {}): Promise<Resp> {
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (opts.auth !== false) headers.authorization = `Bearer ${TOKEN}`;
  if (opts.key) headers['idempotency-key'] = opts.key;
  const res = await fetch(`${BASE}${path}`, { method, headers, body: opts.body === undefined ? undefined : JSON.stringify(opts.body) });
  return { status: res.status, body: (await res.json()) as Resp['body'] };
}

async function step(id: string, what: string, method: string, path: string, expect: Expect,
  opts: { key?: string; body?: unknown; auth?: boolean } = {}): Promise<Resp> {
  const t0 = Date.now();
  const r = await call(method, path, opts);
  const ms = Date.now() - t0;
  const want = { status: 200, ...expect };
  const problems: string[] = [];
  if (r.status !== want.status) problems.push(`status ${r.status} != ${want.status}`);
  if (want.ok !== undefined && r.body.ok !== want.ok) problems.push(`ok ${r.body.ok} != ${want.ok}`);
  if (want.layer && r.body.error?.layer !== want.layer) problems.push(`layer ${r.body.error?.layer} != ${want.layer}`);
  if (want.code && r.body.error?.code !== want.code) problems.push(`code ${r.body.error?.code} != ${want.code}`);
  if (want.hasSignature !== undefined && !!r.body.signature !== want.hasSignature) problems.push(`signature ${r.body.signature ?? null}`);
  const extra = want.check?.(r);
  if (extra) problems.push(extra);
  const matched = problems.length === 0;
  steps.push({ id, what, request: { method, path, key: opts.key, body: opts.body, auth: opts.auth !== false }, expect: { ...want, check: undefined }, matched, mismatch: matched ? null : problems.join('; '), response: r, ms });
  const sig = r.body.signature ?? '';
  console.log(`[${matched ? 'PASS' : 'MISMATCH'}] ${id} — ${r.status} ok=${r.body.ok} ${r.body.error ? `${r.body.error.layer}/${r.body.error.code}` : ''} ${sig} (${ms}ms)`);
  if (!matched) console.log(`         ${problems.join('; ')}\n         ${JSON.stringify(r.body).slice(0, 600)}`);
  return r;
}

const k = (name: string) => `e2e-${RUN}-${name}`;
let aborted: string | null = null;
let mint = '';
try {
  await step('health', '헬스(토큰 없이)', 'GET', '/v1/health', { ok: true }, { auth: false });
  await step('status-no-token', '토큰 없이 상태 → 401', 'GET', '/v1/status', { status: 401, ok: false, code: 'UNAUTHORIZED' }, { auth: false });
  await step('status', '상태 — 프로그램 배포 · Config 권한자', 'GET', '/v1/status', {
    ok: true,
    check: (r) => {
      const h = r.body.hookProgram as { deployed: boolean; configAuthority: string | null };
      const a = (r.body.wallets as { label: string; publicKey: string }[]).find((w) => w.label === 'authority');
      return h.deployed && h.configAuthority === a?.publicKey ? null : `hook ${JSON.stringify(h)}`;
    },
  });

  const secBody = {
    symbol: 'WAVE-27',
    name: 'WAVE-27 광안리 썸머 웨이브 페스티벌',
    uri: DISCLOSURE,
    additionalMetadata: {
      disclosure: DISCLOSURE,
      notice: '가상 데이터 · 모의 연동 · 원금 비보장 (devnet 시연)',
      unit: '1 token = 1주 = 10,000원',
    },
    decimals: 0,
    supply: '40000',
    issuer: 'issuer',
  };
  await step('security-no-key', '멱등 키 없이 발행 → 400', 'POST', '/v1/securities', { status: 400, ok: false, code: 'IDEMPOTENCY_KEY_REQUIRED' }, { body: secBody });
  const created = await step('security-create', '종목 mint 발행(확장 4개 + 메타데이터 + 발행인 KYC + 40,000 발행)', 'POST', '/v1/securities', {
    ok: true, hasSignature: true,
    check: (r) => {
      const s = r.body.security as { onChain: { supply: string; extensions: string[] } | null; complete: boolean };
      const ext = s.onChain?.extensions ?? [];
      const need = ['transferHook', 'defaultAccountState', 'metadataPointer', 'permanentDelegate', 'tokenMetadata'];
      const miss = need.filter((e) => !ext.includes(e));
      return s.complete && s.onChain?.supply === '40000' && miss.length === 0 ? null : `security ${JSON.stringify(s.onChain)} missing=${miss}`;
    },
  }, { key: k('security'), body: secBody });
  mint = (created.body.security as { mint: string }).mint;
  if (!created.body.ok) throw new Error('발행 실패 — 뒤 단계를 건너뜀');

  await step('security-repeat', '같은 키 · 같은 본문 다시 → 같은 결과(repeated)', 'POST', '/v1/securities', {
    ok: true,
    check: (r) => r.body.signature === created.body.signature && (r.body.idempotency as { repeated: boolean }).repeated ? null : 'not same',
  }, { key: k('security'), body: secBody });
  await step('security-conflict', '같은 키 · 다른 본문 → 409', 'POST', '/v1/securities', { status: 409, ok: false, code: 'IDEMPOTENCY_CONFLICT' },
    { key: k('security'), body: { ...secBody, supply: '1' } });

  await step('kyc-approve-a', 'investor-a KYC 승인(토큰 계정 + 동결 해제 + 화이트리스트)', 'POST', '/v1/kyc/approve', {
    ok: true, hasSignature: true,
    check: (r) => {
      const kyc = r.body.kyc as { after: { accountState: string; whitelisted: boolean } };
      return kyc.after.accountState === 'initialized' && kyc.after.whitelisted ? null : JSON.stringify(kyc.after);
    },
  }, { key: k('kyc-a'), body: { mint, wallet: 'investor-a' } });
  await step('kyc-approve-a-again', 'investor-a 다시 승인(새 키) → 이미 승인, 체인에 쓰지 않음', 'POST', '/v1/kyc/approve', {
    ok: true, hasSignature: false,
    check: (r) => (r.body.kyc as { alreadyApproved: boolean }).alreadyApproved ? null : 'alreadyApproved false',
  }, { key: k('kyc-a-again'), body: { mint, wallet: 'investor-a' } });

  await step('transfer-authorized', '인가 전송 issuer → investor-a 100주', 'POST', '/v1/transfers', {
    ok: true, hasSignature: true,
    check: (r) => (r.body.logs as string[]).some((l) => l.includes('BUSTAR_HOOK_PASS')) ? null : 'BUSTAR_HOOK_PASS 없음',
  }, { key: k('t-auth'), body: { mint, from: 'issuer', to: 'investor-a', amount: 100 } });

  await step('open-x-thaw-only', 'investor-x 토큰 계정 + 동결만 해제(화이트리스트 미등록)', 'POST', '/v1/token-accounts', {
    ok: true, hasSignature: true,
    check: (r) => {
      const a = (r.body.tokenAccount as { after: { accountState: string; whitelisted: boolean } }).after;
      return a.accountState === 'initialized' && !a.whitelisted ? null : JSON.stringify(a);
    },
  }, { key: k('open-x'), body: { mint, wallet: 'investor-x', thaw: true } });

  const unauth = await step('transfer-unauthorized', '비인가 전송 issuer → investor-x 10주 → Transfer Hook 거부', 'POST', '/v1/transfers', {
    ok: false, hasSignature: true, layer: 'hook', code: 'RECIPIENT_NOT_WHITELISTED',
    check: (r) => {
      const a = r.body.after as { to: { balance: string } };
      return a.to.balance === '0' ? null : `x 잔고 ${a.to.balance}`;
    },
  }, { key: k('t-unauth'), body: { mint, from: 'issuer', to: 'investor-x', amount: 10 } });

  await step('transfer-before-kyc', 'KYC 전 issuer → investor-b 50주(받는 계정 새로 만듦 = 기본 동결) → Token-2022 거부', 'POST', '/v1/transfers', {
    ok: false, hasSignature: true, layer: 'token-2022', code: 'ACCOUNT_FROZEN',
    check: (r) => {
      const e = r.body.error as unknown as { frozen?: { recipient: boolean } };
      const a = r.body.after as { to: { tokenAccountExists: boolean } };
      return e.frozen?.recipient && !a.to.tokenAccountExists ? null : `frozen=${JSON.stringify(e.frozen)} after=${JSON.stringify(a.to)}`;
    },
  }, { key: k('t-frozen'), body: { mint, from: 'issuer', to: 'investor-b', amount: 50 } });

  await step('kyc-approve-b', 'investor-b KYC 승인', 'POST', '/v1/kyc/approve', { ok: true, hasSignature: true },
    { key: k('kyc-b'), body: { mint, wallet: 'investor-b' } });
  await step('transfer-after-kyc', 'KYC 뒤 issuer → investor-b 50주', 'POST', '/v1/transfers', { ok: true, hasSignature: true },
    { key: k('t-after-kyc'), body: { mint, from: 'issuer', to: 'investor-b', amount: 50 } });

  await step('kyc-revoke-a', 'investor-a KYC 철회(화이트리스트 제거, 동결은 안 함)', 'POST', '/v1/kyc/revoke', {
    ok: true, hasSignature: true,
    check: (r) => (r.body.kyc as { after: { whitelisted: boolean } }).after.whitelisted ? 'still whitelisted' : null,
  }, { key: k('revoke-a'), body: { mint, wallet: 'investor-a', freeze: false } });
  await step('transfer-sender-revoked', '철회된 investor-a → investor-b 10주 → Hook 거부(송신자)', 'POST', '/v1/transfers', {
    ok: false, hasSignature: true, layer: 'hook', code: 'SENDER_NOT_WHITELISTED',
  }, { key: k('t-sender-revoked'), body: { mint, from: 'investor-a', to: 'investor-b', amount: 10 } });
  await step('kyc-reapprove-a', 'investor-a 재승인', 'POST', '/v1/kyc/approve', { ok: true, hasSignature: true },
    { key: k('kyc-a-re'), body: { mint, wallet: 'investor-a' } });

  // 게이트웨이가 RPC 없이 붙이는 Hook 추가 계정이 spl-token 도우미(RPC 로 풂)와 같은지
  {
    const conn = connect();
    const m = new PublicKey(mint);
    const wa = new PublicKey(((await call('GET', '/v1/status')).body.wallets as { label: string; publicKey: string }[]).find((w) => w.label === 'issuer')!.publicKey);
    const wb = new PublicKey(((await call('GET', '/v1/status')).body.wallets as { label: string; publicKey: string }[]).find((w) => w.label === 'investor-a')!.publicKey);
    const viaRpc = await sec.transferIx(conn, m, wa, wb, 1n, 0);
    const direct = sec.transferIxDirect(m, wa, wb, 1n, 0);
    const same = JSON.stringify(viaRpc.keys.map((x) => [x.pubkey.toBase58(), x.isSigner, x.isWritable]))
      === JSON.stringify(direct.keys.map((x) => [x.pubkey.toBase58(), x.isSigner, x.isWritable]))
      && viaRpc.data.equals(direct.data) && viaRpc.programId.equals(direct.programId);
    steps.push({ id: 'hook-accounts-match', what: 'transferIxDirect 계정 목록 = spl-token 도우미(RPC) 결과', request: { method: 'LOCAL', path: '-', auth: false },
      expect: { ok: true }, matched: same, mismatch: same ? null : 'keys differ', response: { status: 0, body: { ok: same } }, ms: 0 });
    console.log(`[${same ? 'PASS' : 'MISMATCH'}] hook-accounts-match — ${direct.keys.length} keys`);
  }

  // 재시작 이어 하기(로컬 전용 — 게이트웨이 데이터 디렉터리를 직접 만질 수 있을 때만)
  //  (a) 체인에는 남았는데 결과를 기록하기 전에 게이트웨이가 죽은 경우 → 다시 보내지 않고 그 서명의 결과를 돌려줘야 한다
  //  (b) 서명만 기록하고 체인에 닿지 않은 채 blockhash 가 만료된 경우 → 새로 만들어 보내야 한다(한 번만 실행)
  let resumedExtra = 0;
  if (RESUME_DIR) {
    const store = new Store(RESUME_DIR);
    const rec = store.getOp(k('t-auth'))!;
    const firstSig = rec.response!.signature;
    rec.status = 'pending';
    delete rec.response; delete rec.httpStatus;
    rec.steps[0].state = 'sent'; delete rec.steps[0].result;
    store.saveOp(rec);
    await step('resume-landed', '(a) 결과 기록 전 중단된 인가 전송을 같은 키로 다시 → 같은 서명, 다시 보내지 않음', 'POST', '/v1/transfers', {
      ok: true, check: (r) => r.body.signature === firstSig && (r.body.idempotency as { repeated: boolean }).repeated ? null : `sig ${r.body.signature}`,
    }, { key: k('t-auth'), body: { mint, from: 'issuer', to: 'investor-a', amount: 100 } });

    const body = { mint, from: 'issuer', to: 'investor-b', amount: 1 };
    const now = new Date().toISOString();
    store.saveOp({
      key: k('t-expired'), op: 'transfer', requestHash: requestHash('transfer', body), status: 'pending', createdAt: now, updatedAt: now,
      context: {}, steps: [{ name: 'transfer', state: 'sent', signature: utils.bytes.bs58.encode(randomBytes(64)), lastValidBlockHeight: 0, sentAt: now }],
    });
    await step('resume-expired', '(b) 체인에 닿지 않고 만료된 서명 → 새로 보내 1주 전송(한 번만)', 'POST', '/v1/transfers', {
      ok: true, hasSignature: true,
    }, { key: k('t-expired'), body });
    resumedExtra = 1;
  }

  await step('supply', '공급량', 'GET', `/v1/securities/${mint}/supply`, { ok: true, check: (r) => r.body.supply === '40000' ? null : `supply ${r.body.supply}` });
  await step('holders', '보유자', 'GET', `/v1/securities/${mint}/holders`, {
    ok: true,
    check: (r) => {
      const h = Object.fromEntries((r.body.holders as { label: string; balance: string; whitelisted: boolean; accountState: string }[])
        .map((x) => [x.label, `${x.balance}/${x.accountState}/${x.whitelisted ? 'wl' : '-'}`]));
      const want = {
        issuer: `${39850 - resumedExtra}/initialized/wl`, 'investor-a': '100/initialized/wl',
        'investor-b': `${50 + resumedExtra}/initialized/wl`, 'investor-x': '0/initialized/-',
      };
      const bad = Object.entries(want).filter(([l, v]) => h[l] !== v);
      return bad.length === 0 ? null : `holders ${JSON.stringify(h)}`;
    },
  });
  await step('security-get', '종목 조회(확장 · 메타데이터)', 'GET', `/v1/securities/${mint}`, { ok: true });
  await step('tx-lookup', '비인가 전송 서명 조회', 'GET', `/v1/tx/${unauth.body.signature}`, {
    ok: true, check: (r) => r.body.txOk === false && (r.body.error as { code: string }).code === 'RECIPIENT_NOT_WHITELISTED' ? null : 'lookup mismatch',
  });
  await step('unknown-wallet', '모르는 지갑 → 422', 'POST', '/v1/kyc/approve', { status: 422, ok: false, code: 'UNKNOWN_WALLET' },
    { key: k('bad-wallet'), body: { mint, wallet: 'nobody' } });

  // ── 관리 주소를 게이트웨이로(한도 · 처분제한 · 동결 철회) ──────────────
  const kycAfter = (r: Resp) => (r.body.kyc as { after: { accountState: string; whitelisted: boolean; maxBalance: string | null; restricted: boolean | null }; changes?: string[] });
  await step('kyc-limit-b', 'investor-b 수신 한도 100주', 'POST', '/v1/kyc/limit', {
    ok: true, hasSignature: true, check: (r) => kycAfter(r).after.maxBalance === '100' ? null : JSON.stringify(kycAfter(r).after),
  }, { key: k('limit-b'), body: { mint, wallet: 'investor-b', maxBalance: 100 } });
  await step('transfer-over-limit', '한도 초과 issuer → investor-b 60주(전송 뒤 110 > 100) → Hook 거부', 'POST', '/v1/transfers', {
    ok: false, hasSignature: true, layer: 'hook', code: 'RECIPIENT_LIMIT_EXCEEDED',
    check: (r) => /max_balance=100/.test(String((r.body.error as { hookLog?: string }).hookLog)) ? null : 'hookLog 에 max_balance 없음',
  }, { key: k('t-over-limit'), body: { mint, from: 'issuer', to: 'investor-b', amount: 60 } });
  await step('kyc-limit-b-off', 'investor-b 한도 해제(0)', 'POST', '/v1/kyc/limit', {
    ok: true, hasSignature: true, check: (r) => kycAfter(r).after.maxBalance === '0' ? null : 'maxBalance',
  }, { key: k('limit-b-off'), body: { mint, wallet: 'investor-b', maxBalance: 0 } });
  await step('limit-not-whitelisted', '화이트리스트 밖 지갑에 한도 → 409', 'POST', '/v1/kyc/limit', { status: 409, ok: false, code: 'NOT_WHITELISTED' },
    { key: k('limit-x'), body: { mint, wallet: 'investor-x', maxBalance: 10 } });
  await step('kyc-restrict-a', 'investor-a 처분제한 켜기', 'POST', '/v1/kyc/restriction', {
    ok: true, hasSignature: true, check: (r) => kycAfter(r).after.restricted === true ? null : 'restricted',
  }, { key: k('restrict-a'), body: { mint, wallet: 'investor-a', restricted: true } });
  await step('transfer-restricted', '처분제한 investor-a → investor-b 10주 → Hook 거부', 'POST', '/v1/transfers', {
    ok: false, hasSignature: true, layer: 'hook', code: 'SENDER_RESTRICTED',
  }, { key: k('t-restricted'), body: { mint, from: 'investor-a', to: 'investor-b', amount: 10 } });
  await step('kyc-unrestrict-a', 'investor-a 처분제한 끄기', 'POST', '/v1/kyc/restriction', {
    ok: true, hasSignature: true, check: (r) => kycAfter(r).after.restricted === false ? null : 'restricted',
  }, { key: k('unrestrict-a'), body: { mint, wallet: 'investor-a', restricted: false } });
  await step('kyc-revoke-b-freeze', 'investor-b KYC 철회 + 동결(freeze: true)', 'POST', '/v1/kyc/revoke', {
    ok: true, hasSignature: true,
    check: (r) => {
      const kyc = kycAfter(r);
      return kyc.changes?.join(',') === 'whitelist-remove,freeze' && kyc.after.accountState === 'frozen' && !kyc.after.whitelisted ? null : JSON.stringify(kyc);
    },
  }, { key: k('revoke-b-freeze'), body: { mint, wallet: 'investor-b', freeze: true } });
  await step('transfer-revoked-frozen', '동결 철회된 investor-b → investor-a 10주 → Token-2022 거부(보내는 계정 동결)', 'POST', '/v1/transfers', {
    ok: false, hasSignature: true, layer: 'token-2022', code: 'ACCOUNT_FROZEN',
    check: (r) => (r.body.error as unknown as { frozen?: { sender: boolean } }).frozen?.sender ? null : 'frozen.sender',
  }, { key: k('t-revoked-frozen'), body: { mint, from: 'investor-b', to: 'investor-a', amount: 10 } });
  await step('kyc-reapprove-b', 'investor-b 재승인(동결 해제 + 화이트리스트)', 'POST', '/v1/kyc/approve', {
    ok: true, hasSignature: true,
    check: (r) => kycAfter(r).changes?.join(',') === 'thaw,whitelist-add' && kycAfter(r).after.accountState === 'initialized' ? null : JSON.stringify(kycAfter(r)),
  }, { key: k('kyc-b-re'), body: { mint, wallet: 'investor-b' } });

  // ── T12 분배 ─────────────────────────────────────────────
  const st = await call('GET', '/v1/status');
  const payout = st.body.payoutToken as { mint: string; decimals: number } | null;
  const walletPk = (l: string) => new PublicKey((st.body.wallets as { label: string; publicKey: string }[]).find((w) => w.label === l)!.publicKey);
  steps.push({ id: 'status-t12', what: '상태 — 분배 프로그램 배포 · 가상 원화 mint', request: { method: 'GET', path: '/v1/status', auth: true },
    expect: { ok: true }, matched: !!payout && (st.body.distributionProgram as { deployed: boolean }).deployed,
    mismatch: payout ? null : 'payoutToken 없음', response: st, ms: 0 });
  console.log(`[${payout ? 'PASS' : 'MISMATCH'}] status-t12 — payout=${payout?.mint} dist=${JSON.stringify(st.body.distributionProgram)}`);
  const conn = connect();
  const payoutBal = async (labels: string[]) => {
    const pm = new PublicKey(payout!.mint);
    const res = await conn.getMultipleParsedAccounts(labels.map((l) => sec.ata(pm, walletPk(l))), { commitment: 'confirmed' });
    return Object.fromEntries(labels.map((l, i) => {
      const d = res.value[i]?.data as { parsed?: { info: { tokenAmount: { amount: string } } } } | undefined;
      return [l, BigInt(d?.parsed?.info.tokenAmount.amount ?? '0')];
    }));
  };
  const LABELS = ['issuer', 'investor-a', 'investor-b', 'treasury'];
  const before = await payoutBal(LABELS);
  const distBody = { mint, totalAmount: DIST_TOTAL, funding: 'mint' };
  await step('distribution-no-key', '멱등 키 없이 분배 → 400', 'POST', '/v1/distributions', { status: 400, ok: false, code: 'IDEMPOTENCY_KEY_REQUIRED' }, { body: distBody });
  type DistHolder = { label: string; balance: string; amount: string; paid: boolean; signature: string | null };
  type DistView = { complete: boolean; status: string; address: string; totalAmount: string; snapshotSupply: string; dust: string; paidAmount: string;
    holderCount: number; holders: DistHolder[]; check: Record<string, boolean> };
  const distOut = await step('distribution', `정산 분배 — 가상 원화 ${DIST_TOTAL} 을 보유 비율대로(보유자별 지급 서명)`, 'POST', '/v1/distributions', {
    ok: true, hasSignature: true,
    check: (r) => {
      const d = r.body.distribution as DistView;
      const total = BigInt(d.totalAmount);
      const supply = BigInt(d.snapshotSupply);
      const wrong = d.holders.filter((h) => BigInt(h.amount) !== (total * BigInt(h.balance)) / supply || !h.paid || !h.signature);
      const sum = d.holders.reduce((s, h) => s + BigInt(h.amount), 0n);
      const p: string[] = [];
      if (!d.complete || d.status !== 'closed') p.push(`status ${d.status} complete=${d.complete}`);
      if (d.holderCount !== 3) p.push(`holders ${d.holderCount}`);
      if (wrong.length) p.push(`wrong ${JSON.stringify(wrong)}`);
      if (sum + BigInt(d.dust) !== total || BigInt(d.paidAmount) !== sum) p.push(`sum ${sum} dust ${d.dust} paid ${d.paidAmount}`);
      if (!Object.values(d.check).every(Boolean)) p.push(`check ${JSON.stringify(d.check)}`);
      return p.length ? p.join('; ') : null;
    },
  }, { key: k('dist'), body: distBody });
  const dv = distOut.body.distribution as DistView;
  const afterBal = await payoutBal(LABELS);
  {
    const want: Record<string, bigint> = {};
    for (const h of dv.holders) want[h.label] = BigInt(h.amount);
    // treasury: +total(가상 정산 대금 발행) −total(금고로) +dust(환급) = +dust
    want.treasury = BigInt(dv.dust);
    const got = Object.fromEntries(LABELS.map((l) => [l, afterBal[l] - before[l]]));
    const same = LABELS.every((l) => got[l] === (want[l] ?? 0n));
    steps.push({ id: 'distribution-balances', what: '가상 원화 잔고 변화(RPC) = 지급액, treasury = 단수', request: { method: 'RPC', path: 'getMultipleParsedAccounts', auth: false },
      expect: { ok: true }, matched: same, mismatch: same ? null : `got ${JSON.stringify(got, (_, v) => typeof v === 'bigint' ? v.toString() : v)}`,
      response: { status: 0, body: { ok: same, delta: Object.fromEntries(Object.entries(got).map(([l, v]) => [l, v.toString()])) } }, ms: 0 });
    console.log(`[${same ? 'PASS' : 'MISMATCH'}] distribution-balances — ${LABELS.map((l) => `${l}+${got[l]}`).join(' ')}`);
  }
  await step('distribution-repeat', '같은 키로 분배 다시 → 같은 결과(체인에 쓰지 않음)', 'POST', '/v1/distributions', {
    ok: true, check: (r) => r.body.signature === distOut.body.signature && (r.body.idempotency as { repeated: boolean }).repeated ? null : 'not same',
  }, { key: k('dist'), body: distBody });
  await step('distribution-get', '분배 기록 조회(체인 Distribution 계정 + 지급 서명)', 'GET', `/v1/distributions/${dv.address}`, {
    ok: true,
    check: (r) => {
      const d = r.body.distribution as DistView;
      return d.status === 'closed' && d.holders.every((h, i) => h.signature === dv.holders[i].signature && h.paid) ? null : JSON.stringify(d).slice(0, 300);
    },
  });

  // ── T12 소각 ─────────────────────────────────────────────
  await step('kyc-revoke-a-freeze', 'investor-a 철회 + 동결(청산 동결 — 소각이 동결 계정도 처리하는지)', 'POST', '/v1/kyc/revoke', { ok: true, hasSignature: true },
    { key: k('revoke-a-freeze'), body: { mint, wallet: 'investor-a', freeze: true } });
  type BurnView = { complete: boolean; supplyBefore: string; supplyAfter: string; totalBurned: string; alreadyEmpty: boolean;
    holders: { label: string; amount: string; refrozen: boolean; signature: string | null }[] };
  const burnOut = await step('burn-all', 'PermanentDelegate 로 보유분 전량 소각 → 공급량 0', 'POST', '/v1/burns', {
    ok: true, hasSignature: true,
    check: (r) => {
      const b = r.body.burn as BurnView;
      const a = b.holders.find((h) => h.label === 'investor-a');
      return b.complete && b.supplyAfter === '0' && b.supplyBefore === '40000' && b.totalBurned === '40000' && b.holders.length === 3 && a?.refrozen
        ? null : JSON.stringify(b).slice(0, 400);
    },
  }, { key: k('burn'), body: { mint } });
  await step('burn-repeat', '같은 키로 소각 다시 → 같은 결과', 'POST', '/v1/burns', {
    ok: true, check: (r) => r.body.signature === burnOut.body.signature && (r.body.idempotency as { repeated: boolean }).repeated ? null : 'not same',
  }, { key: k('burn'), body: { mint } });
  await step('supply-zero', '소각 뒤 공급량 0', 'GET', `/v1/securities/${mint}/supply`, { ok: true, check: (r) => r.body.supply === '0' ? null : `supply ${r.body.supply}` });
  await step('holders-after-burn', '소각 뒤 보유자 잔고 모두 0, investor-a 는 다시 동결', 'GET', `/v1/securities/${mint}/holders`, {
    ok: true,
    check: (r) => {
      const hs = r.body.holders as { label: string; balance: string | null; accountState: string | null }[];
      const nonzero = hs.filter((h) => h.balance && h.balance !== '0');
      const a = hs.find((h) => h.label === 'investor-a');
      return nonzero.length === 0 && a?.accountState === 'frozen' ? null : JSON.stringify(hs);
    },
  });
  await step('burn-empty', '공급량 0 에서 소각(새 키) → 할 일 없음, 서명 없음', 'POST', '/v1/burns', {
    ok: true, hasSignature: false, check: (r) => (r.body.burn as BurnView).alreadyEmpty ? null : 'alreadyEmpty false',
  }, { key: k('burn-empty'), body: { mint } });
  await step('distribution-after-burn', '공급량 0 에서 분배(새 키) → 409', 'POST', '/v1/distributions', { status: 409, ok: false, code: 'NOTHING_TO_DISTRIBUTE' },
    { key: k('dist-empty'), body: distBody });
} catch (e) {
  aborted = e instanceof Error ? e.message : String(e);
  console.error(`중단: ${aborted}`);
}

const record = { task: 'gateway-e2e(T01 · T12)', cluster: CLUSTER, gateway: BASE, run: RUN, recordedAt: nowKst(), aborted, mint, steps };
const dir = CLUSTER === 'devnet' ? new URL('../records/', import.meta.url).pathname : new URL('../target/records/', import.meta.url).pathname;
mkdirSync(dir, { recursive: true });
const file = `${dir}${CLUSTER}-gateway-${record.recordedAt.replace(/[:+]/g, '').slice(0, 15)}.json`;
writeFileSync(file, JSON.stringify(record, null, 2) + '\n');
const bad = steps.filter((s) => !s.matched);
console.log(`mint=${mint}\nrecord: ${file}`);
console.log(bad.length === 0 && !aborted ? `ALL ${steps.length} STEPS MATCHED` : `MISMATCH: ${bad.map((s) => s.id).join(', ')} ${aborted ?? ''}`);
process.exit(bad.length === 0 && !aborted ? 0 : 1);
