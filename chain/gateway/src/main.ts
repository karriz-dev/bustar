// BUSTAR 체인 게이트웨이 — 백엔드만 부르는 내부 HTTP 서비스. 계약: docs/chain-api.md §3.
//   node gateway/src/main.ts      (Node 24 타입 제거로 바로 돈다)
// 지갑 키를 가진 유일한 곳. 개인키 · 내부 토큰 · 유료 RPC 키를 출력 · 응답 · 로그에 싣지 않는다.
import { createHash, timingSafeEqual } from 'node:crypto';
import { type IncomingMessage, type ServerResponse, createServer } from 'node:http';
import { CLUSTER, connect } from '../../scripts/lib/env.ts';
import { DistributionClient } from '../../scripts/lib/distribution.ts';
import { HookClient } from '../../scripts/lib/hook.ts';
import { CHAIN_TOKEN, DATA_DIR, PORT, VERSION, loadWallets, redact, rpcLabel } from './config.ts';
import * as ops from './ops.ts';
import * as reads from './reads.ts';
import * as settle from './settle.ts';
import * as vault from './vault.ts';
import * as walletOps from './wallets.ts';
import { type Commitment, GatewayError, Runner } from './runner.ts';
import { type OpRecord, Store, requestHash } from './store.ts';

if (CHAIN_TOKEN.length < 32) {
  console.error('BUSTAR_CHAIN_TOKEN 이 없거나 짧음(32자 이상) — 게이트웨이를 띄우지 않는다');
  process.exit(1);
}
if (CLUSTER !== 'devnet' && CLUSTER !== 'localnet') process.exit(1);

const conn = connect();
const hook = new HookClient(conn);
const dist = new DistributionClient(conn);
const wallets = loadWallets();
const store = new Store(DATA_DIR);
const runner = new Runner(conn, wallets.authority, store);
const tokenDigest = createHash('sha256').update(CHAIN_TOKEN).digest();

// ── 쓰기 줄 세우기 · 멱등 ──────────────────────────────────
// 체인 쓰기는 한 번에 하나(같은 계정을 동시에 건드려 서로 깨지지 않게, 공용 RPC 429 도 피한다).
let queue: Promise<unknown> = Promise.resolve();
let queued = 0;
function serialize<T>(fn: () => Promise<T>): Promise<T> {
  queued++;
  const run = queue.then(fn, fn);
  queue = run.catch(() => undefined).finally(() => { queued--; });
  return run;
}
const inflight = new Map<string, { hash: string; p: Promise<ops.OpResult> }>();

type Handler = (ctx: ops.Ctx, body: Record<string, unknown>) => Promise<ops.OpResult>;

async function write(req: IncomingMessage, opName: string, body: Record<string, unknown>, handler: Handler) {
  const key = String(req.headers['idempotency-key'] ?? '');
  if (!/^[A-Za-z0-9._:\-]{1,200}$/.test(key)) {
    throw new GatewayError(400, 'IDEMPOTENCY_KEY_REQUIRED', 'Idempotency-Key 머리가 필요하다(영숫자 . _ : - 1~200자, 백엔드의 요청 번호)');
  }
  const waitFor = (body.commitment ?? 'confirmed') as Commitment;
  if (waitFor !== 'confirmed' && waitFor !== 'finalized') {
    throw new GatewayError(400, 'INVALID_REQUEST', 'commitment 는 confirmed | finalized', { field: 'commitment' });
  }
  // signer 의 암호문은 멱등 비교에서 뺀다(walletRef · publicKey · keyVersion 만) — 다시 쌌다고 다른 요청이 되지 않게.
  const hash = requestHash(opName, body.signer !== undefined ? { ...body, signer: vault.signerHashView(body.signer) } : body);

  const running = inflight.get(key);
  if (running) {
    if (running.hash !== hash) throw conflict(key);
    const r = await running.p;
    return withIdem(r, key, true, null);
  }
  const prev = store.getOp(key);
  if (prev && prev.requestHash !== hash) throw conflict(key);
  if (prev?.status === 'done') {
    return withIdem({ status: prev.httpStatus ?? 200, body: prev.response!, final: true }, key, true, prev.createdAt);
  }

  const p = serialize(async () => {
    const now = new Date().toISOString();
    const op: OpRecord = store.getOp(key) ?? {
      key, op: opName, requestHash: hash, status: 'pending', createdAt: now, updatedAt: now, context: {}, steps: [],
    };
    let r: ops.OpResult;
    try {
      r = await handler({ conn, hook, dist, wallets, runner, store, op, waitFor }, body);
    } finally {
      // 체인에 썼을 수 있다 — 지갑 잔고 캐시를 비운다(쓴 직후 읽기는 새 값).
      walletOps.invalidateWalletCache();
    }
    if (r.final) {
      op.status = 'done';
      op.httpStatus = r.status;
      op.response = r.body;
    }
    if (r.final || op.steps.length > 0 || Object.keys(op.context).length > 0) store.saveOp(op);
    return r;
  });
  inflight.set(key, { hash, p });
  try {
    const r = await p;
    return withIdem(r, key, !!prev, prev?.createdAt ?? null);
  } finally {
    inflight.delete(key);
  }
}

function conflict(key: string) {
  return new GatewayError(409, 'IDEMPOTENCY_CONFLICT', '같은 Idempotency-Key 로 다른 요청이 이미 왔다', { idempotencyKey: key });
}

function withIdem(r: ops.OpResult, key: string, repeated: boolean, firstAt: string | null): ops.OpResult {
  return { ...r, body: { ...r.body, idempotency: { key, repeated, firstRequestedAt: firstAt, stored: r.final } } };
}

// ── HTTP ─────────────────────────────────────────────────

function send(res: ServerResponse, status: number, body: unknown) {
  const json = JSON.stringify(body);
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(json);
}

function authorized(req: IncomingMessage): boolean {
  const h = req.headers.authorization ?? '';
  const m = /^Bearer (.+)$/.exec(h);
  if (!m) return false;
  return timingSafeEqual(createHash('sha256').update(m[1]).digest(), tokenDigest);
}

async function readBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const c of req) {
    size += (c as Buffer).length;
    if (size > 64 * 1024) throw new GatewayError(413, 'BODY_TOO_LARGE', '본문은 64KB 이하');
    chunks.push(c as Buffer);
  }
  if (size === 0) return {};
  let v: unknown;
  try { v = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch {
    throw new GatewayError(400, 'INVALID_JSON', '본문이 JSON 이 아님');
  }
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw new GatewayError(400, 'INVALID_JSON', '본문은 JSON 객체');
  return v as Record<string, unknown>;
}

const WRITES: Record<string, [string, Handler]> = {
  '/v1/securities': ['security.create', ops.createSecurity],
  '/v1/kyc/approve': ['kyc.approve', ops.kycApprove],
  '/v1/kyc/revoke': ['kyc.revoke', ops.kycRevoke],
  '/v1/kyc/limit': ['kyc.limit', ops.kycLimit],
  '/v1/kyc/restriction': ['kyc.restriction', ops.kycRestriction],
  '/v1/token-accounts': ['token-account.open', ops.openTokenAccount],
  '/v1/transfers': ['transfer', ops.transfer],
  '/v1/distributions': ['distribution', settle.distribute],
  '/v1/burns': ['burn', settle.burn],
  '/v1/wallets': ['wallet.create', walletOps.createWallet],
  '/v1/transfers/batch': ['transfer.batch', walletOps.transferBatch],
};
const NOT_YET: Record<string, string> = {};

async function route(req: IncomingMessage): Promise<{ status: number; body: unknown; meta?: Record<string, unknown> }> {
  const url = new URL(req.url ?? '/', 'http://gateway');
  const path = url.pathname.replace(/\/+$/, '') || '/';
  const method = req.method ?? 'GET';

  if (method === 'GET' && path === '/v1/health') {
    return { status: 200, body: { ok: true, service: 'bustar-chain', version: VERSION, cluster: CLUSTER, startedAt: reads.startedAt } };
  }
  if (!authorized(req)) throw new GatewayError(401, 'UNAUTHORIZED', 'Authorization: Bearer <BUSTAR_CHAIN_TOKEN> 이 필요하다');

  if (method === 'POST' && WRITES[path]) {
    const [opName, handler] = WRITES[path];
    const body = await readBody(req);
    const r = await write(req, opName, body, handler);
    let b = r.body as Record<string, unknown>;
    // 지갑 만들기: 암호문은 멱등 기록 · 디스크에 두지 않는다 — 메모리(10분)에서 HTTP 응답에만 붙인다.
    if (path === '/v1/wallets' && r.status === 200) b = walletOps.attachSecret(b);
    return { status: r.status, body: b, meta: { op: opName, sig: b.signature, ok: b.ok, code: (b.error as { code?: string } | null)?.code } };
  }
  if (method === 'POST' && NOT_YET[path]) {
    throw new GatewayError(501, 'NOT_IMPLEMENTED', `아직 없음(${NOT_YET[path]})`, { task: NOT_YET[path] });
  }
  if (method === 'GET') {
    if (path === '/v1/status') return { status: 200, body: await reads.status(conn, hook, wallets, store, () => queued) };
    const wm = /^\/v1\/wallets\/([1-9A-HJ-NP-Za-km-z]{32,44})$/.exec(path);
    if (wm) return { status: 200, body: await walletOps.readWallet(conn, hook, wallets, store, wm[1], url.searchParams.get('mint')) };
    if (path === '/v1/securities') return { status: 200, body: { ok: true, securities: reads.listSecurities(store) } };
    if (path === '/v1/replays') return { status: 200, body: reads.replayList() };
    let m = /^\/v1\/replays\/([a-z0-9-]+)$/.exec(path);
    if (m) return { status: 200, body: reads.replay(m[1]) };
    m = /^\/v1\/distributions\/([1-9A-HJ-NP-Za-km-z]+)$/.exec(path);
    if (m) return { status: 200, body: await reads.distribution(conn, dist, wallets, store, m[1]) };
    m = /^\/v1\/tx\/([1-9A-HJ-NP-Za-km-z]+)$/.exec(path);
    if (m) return { status: 200, body: await reads.txStatus(conn, m[1]) };
    m = /^\/v1\/securities\/([1-9A-HJ-NP-Za-km-z]+)(\/supply|\/holders)?$/.exec(path);
    if (m) {
      if (m[2] === '/supply') return { status: 200, body: await reads.supply(conn, m[1]) };
      if (m[2] === '/holders') return { status: 200, body: await reads.holders(conn, hook, wallets, store, m[1]) };
      return { status: 200, body: await reads.security(conn, m[1]) };
    }
  }
  throw new GatewayError(404, 'NOT_FOUND', `없는 주소: ${method} ${path}`);
}

/** RPC 불통으로 보이는 오류 — 503 으로(다시 시도할 수 있음). */
function isRpcError(e: unknown): boolean {
  const s = e instanceof Error ? `${e.name} ${e.message} ${String((e as { cause?: unknown }).cause ?? '')}` : String(e);
  return /fetch failed|ECONN|ETIMEDOUT|ENOTFOUND|EAI_AGAIN|socket hang up|429|Too Many Requests|\b50[234]\b|failed to get|timed out|network/i.test(s);
}

const server = createServer(async (req, res) => {
  const t0 = Date.now();
  let status = 500;
  let meta: Record<string, unknown> | undefined;
  try {
    const r = await route(req);
    status = r.status;
    meta = r.meta;
    send(res, r.status, r.body);
  } catch (e) {
    let ge: GatewayError;
    if (e instanceof GatewayError) ge = e;
    else if (isRpcError(e)) ge = new GatewayError(503, 'RPC_UNAVAILABLE', redact(e instanceof Error ? e.message : String(e)), { retryable: true, rpc: rpcLabel().host }, 'rpc');
    else {
      ge = new GatewayError(500, 'INTERNAL', redact(e instanceof Error ? e.message : String(e)));
      console.error(redact(e instanceof Error ? (e.stack ?? e.message) : String(e)));
    }
    status = ge.status;
    meta = { code: ge.code };
    send(res, ge.status, {
      ok: false, source: 'live',
      error: { layer: ge.layer, code: ge.code, message: ge.message, details: ge.details ?? null },
    });
  } finally {
    // 한 줄 기록 — 본문 · 머리(토큰) · 키는 싣지 않는다. 멱등 키는 백엔드의 요청 번호라 싣는다.
    // 헬스체크(15초마다) 성공은 남기지 않는다.
    const idem = req.headers['idempotency-key'];
    const p = (req.url ?? '').split('?')[0];
    if (!(p === '/v1/health' && status === 200)) {
      console.log(JSON.stringify({
        t: new Date().toISOString(), m: req.method, p, s: status, ms: Date.now() - t0,
        ...(idem ? { idem: String(idem).slice(0, 200) } : {}), ...(meta ?? {}),
      }));
    }
  }
});

server.requestTimeout = 300_000;
server.headersTimeout = 30_000;
server.listen(PORT, '0.0.0.0', () => {
  console.log(JSON.stringify({
    t: new Date().toISOString(), msg: 'bustar-chain listening', port: PORT, cluster: CLUSTER, rpc: rpcLabel(), version: VERSION,
    wallets: [...wallets.byLabel].map(([l, k]) => `${l}=${k.publicKey.toBase58()}`), data: DATA_DIR,
    walletVault: (() => { const v = vault.vaultInfo(); return { configured: v.configured, keyVersion: v.keyVersion, keyCheck: v.keyCheck, problems: v.problems, dailyLimit: vault.DAILY_LIMIT }; })(),
  }));
});

function shutdown(sig: string) {
  console.log(JSON.stringify({ t: new Date().toISOString(), msg: `${sig} — 새 요청을 받지 않고 진행 중인 쓰기를 마친다`, writeQueue: queued }));
  server.close();
  queue.finally(() => process.exit(0));
  setTimeout(() => process.exit(0), 55_000).unref();
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
