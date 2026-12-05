// 사용자 지갑(수탁형) · 지갑 잔고 · 배정분 일괄 전송. 계약: docs/chain-api.md §3.5 · §3.12.
// 게이트웨이는 업무 규칙을 모른다 — 누구에게 지갑을 주고 얼마를 배정하는지는 백엔드가 정한다.
import { TOKEN_2022_PROGRAM_ID } from '@solana/spl-token';
import { type Connection, LAMPORTS_PER_SOL, type ParsedAccountData, PublicKey, type TransactionInstruction } from '@solana/web3.js';
import { CLUSTER, explorerAddress } from '../../scripts/lib/env.ts';
import { HOOK_PROGRAM_ID, type HookClient, entryPda } from '../../scripts/lib/hook.ts';
import { configuredPayoutMint } from '../../scripts/lib/payout.ts';
import * as sec from '../../scripts/lib/security.ts';
import { readTokenAccounts } from './chain.ts';
import { type Wallets, redact } from './config.ts';
import {
  type Ctx, type OpResult, type WalletRef, bad, hasStep, holdingView, readEntryPair, requireMint, resolveSigner, resolveWallet,
  respond, u64, viewOf, walletOut,
} from './ops.ts';
import { GatewayError } from './runner.ts';
import type { Store, TxResult } from './store.ts';
import * as vault from './vault.ts';

type Body = Record<string, unknown>;

// ── 지갑 만들기 ───────────────────────────────────────────

/**
 * POST /v1/wallets — 키쌍을 만들고 시드를 싸서 돌려준다(평문 · 암호문은 남기지 않는다 — 응답의 암호문은 main 이 메모리에서 붙인다).
 * 선택 mint: 그 종목의 토큰 계정을 만든다(DefaultAccountState 로 동결 상태). 토큰 계정이 실패해도 지갑은 만들어졌다(200).
 */
export async function createWallet(ctx: Ctx, body: Body): Promise<OpResult> {
  const walletRef = body.walletRef;
  if (typeof walletRef !== 'string' || !vault.WALLET_REF_RE.test(walletRef)) bad('walletRef', 'walletRef 는 [A-Za-z0-9._:-] 1~128자(백엔드의 지갑 id)');
  vault.assertConfigured();
  const mintInfo = body.mint === undefined || body.mint === null ? null : await requireMint(ctx.conn, body.mint);

  let publicKey: string;
  if (ctx.op.context.publicKey) {
    // 이 멱등 키로 이미 키를 만든 적이 있다(중간에 끊김) — 암호문이 메모리에 있어야만 이어 한다.
    publicKey = ctx.op.context.publicKey;
    if (!vault.recall(walletRef)) {
      throw new GatewayError(409, 'WALLET_SECRET_NOT_RETAINED', '이 요청으로 만든 지갑의 암호문이 더는 메모리에 없다 — 새 walletRef · 새 멱등 키로 다시 만든다', { walletRef, publicKey });
    }
  } else {
    const issued = ctx.store.listIssuedWallets();
    const existing = issued.find((w) => w.walletRef === walletRef);
    if (existing) {
      const r = vault.recall(walletRef);
      if (r && r.publicKey === existing.publicKey && r.response.wallet) {
        return { status: 200, final: true, body: { ...r.response, wallet: { ...(r.response.wallet as Body), existing: true } } };
      }
      throw new GatewayError(409, 'WALLET_REF_EXISTS', '이 walletRef 로 이미 지갑을 만들었다 — 새 walletRef 로 다시 만든다', {
        walletRef, publicKey: existing.publicKey, createdAt: existing.createdAt,
      });
    }
    const day = vault.kstDay();
    const issuedToday = issued.filter((w) => w.day === day).length;
    if (issuedToday >= vault.DAILY_LIMIT) {
      throw new GatewayError(429, 'WALLET_DAILY_LIMIT', `오늘(KST) 지갑 생성 상한 ${vault.DAILY_LIMIT}개에 닿았다`, {
        limit: vault.DAILY_LIMIT, issuedToday, resetsAt: vault.resetsAt(),
      });
    }
    const k = vault.issueKeypair(walletRef);
    publicKey = k.publicKey;
    const createdAt = new Date().toISOString();
    ctx.op.context.publicKey = publicKey;
    ctx.op.context.walletRef = walletRef;
    ctx.op.context.keyVersion = String(k.keyVersion);
    ctx.op.context.createdAt = createdAt;
    ctx.store.addIssuedWallet({ walletRef, publicKey, keyVersion: k.keyVersion, createdAt, day, idempotencyKey: ctx.op.key });
    ctx.store.saveOp(ctx.op);
    vault.retain(walletRef, publicKey, k.encryptedSecret, {});
  }
  const owner = new PublicKey(publicKey);
  const keyVersion = Number(ctx.op.context.keyVersion ?? vault.CURRENT_VERSION);

  // 선택: 종목 토큰 계정(기본 동결)
  const txs: TxResult[] = [];
  let tokenAccount: Body | null = null;
  if (mintInfo) {
    const mint = mintInfo.mint;
    ctx.store.noteWallets(mint.toBase58(), [publicKey]);
    const base = { mint: mint.toBase58(), tokenAccount: sec.ata(mint, owner).toBase58() };
    try {
      let needed = true;
      if (!hasStep(ctx.op, 'token-account')) {
        const { views: [acc] } = await readTokenAccounts(ctx.conn, [sec.ata(mint, owner)]);
        needed = !acc.exists;
      }
      if (needed) {
        txs.push(await ctx.runner.step(ctx.op, 'token-account', async () => ({
          ixs: [sec.createAtaIx(ctx.wallets.authority.publicKey, mint, owner)], skipPreflight: false,
        }), ctx.waitFor));
      }
      const t = txs[0] ?? null;
      tokenAccount = {
        ...base, prepared: !t || t.ok, changes: t?.ok ? ['create-token-account'] : [],
        after: await holdingView(ctx, mint, owner),
        signature: t?.signature ?? null, explorerUrl: t?.explorerUrl ?? null, error: t?.error ?? null,
      };
    } catch (e) {
      // 지갑은 이미 만들어졌다 — 토큰 계정만 못 만든 것으로 돌려준다(나중에 /v1/token-accounts 나 KYC 승인이 만든다).
      const ge = e instanceof GatewayError ? e
        : new GatewayError(503, 'RPC_UNAVAILABLE', redact(e instanceof Error ? e.message : String(e)), { retryable: true }, 'rpc');
      tokenAccount = { ...base, prepared: false, changes: [], after: null, signature: null, explorerUrl: null,
        error: { layer: ge.layer, code: ge.code, message: ge.message } };
    }
  }

  const issued = ctx.store.listIssuedWallets();
  const day = vault.kstDay();
  const issuedToday = issued.filter((w) => w.day === day).length;
  const res = respond('wallet.create', txs, 'token-account', {
    wallet: {
      walletRef, publicKey, explorerUrl: explorerAddress(owner), custodial: true,
      keyVersion, alg: vault.ALG, secretFormat: vault.SECRET_FORMAT, encoding: vault.ENCODING,
      aad: vault.aadOf(keyVersion, walletRef, publicKey), createdAt: ctx.op.context.createdAt,
    },
    tokenAccount,
    limit: { daily: vault.DAILY_LIMIT, issuedToday, remainingToday: Math.max(0, vault.DAILY_LIMIT - issuedToday), resetsAt: vault.resetsAt() },
  });
  // 지갑은 만들어졌다 — 토큰 계정 결과와 상관없이 ok · 굳힘. 토큰 계정 실패는 tokenAccount.error 에.
  res.body.ok = true;
  res.body.error = null;
  res.final = true;
  const r = vault.recall(walletRef);
  if (r) vault.retain(walletRef, publicKey, r.encryptedSecret, res.body);
  return res;
}

/** 응답에 암호문을 메모리에서 붙인다(main 이 HTTP 응답 직전에만). 없으면 409. */
export function attachSecret(body: Body): Body {
  const w = body.wallet as Body | undefined;
  if (!w || typeof w.walletRef !== 'string') return body;
  const r = vault.recall(w.walletRef);
  if (!r || r.publicKey !== w.publicKey) {
    throw new GatewayError(409, 'WALLET_SECRET_NOT_RETAINED', '이 지갑의 암호문이 더는 메모리에 없다(10분 지남 · 게이트웨이 재시작) — 새 walletRef · 새 멱등 키로 다시 만든다', {
      walletRef: w.walletRef, publicKey: w.publicKey,
    });
  }
  return { ...body, wallet: { ...w, encryptedSecret: r.encryptedSecret } };
}

// ── 지갑 잔고(읽기) ───────────────────────────────────────

const CACHE_TTL_MS = Number(process.env.BUSTAR_WALLET_CACHE_MS ?? '5000');
const STALE_MS = 120_000;
const cache = new Map<string, { at: number; body: Body }>();

/** 게이트웨이가 체인에 쓰면 부른다 — 쓴 직후 읽기는 새 값. */
export function invalidateWalletCache() {
  cache.clear();
}

const isRpcError = (e: unknown) => {
  const s = e instanceof Error ? `${e.name} ${e.message} ${String((e as { cause?: unknown }).cause ?? '')}` : String(e);
  return /fetch failed|ECONN|ETIMEDOUT|ENOTFOUND|EAI_AGAIN|socket hang up|429|Too Many Requests|\b50[234]\b|failed to get|timed out|network/i.test(s);
};

const T22 = TOKEN_2022_PROGRAM_ID.toBase58();
const HOOK = HOOK_PROGRAM_ID.toBase58();

type MintView = { exists: boolean; bustar: boolean; owner: string | null; symbol: string | null; name: string | null; decimals: number | null; supply: string | null };

async function readMints(conn: Connection, mints: PublicKey[]): Promise<{ slot: number; views: Map<string, MintView> }> {
  const views = new Map<string, MintView>();
  let slot = 0;
  for (let i = 0; i < mints.length; i += 100) {
    const chunk = mints.slice(i, i + 100);
    const res = await conn.getMultipleParsedAccounts(chunk, { commitment: 'confirmed' });
    slot = Math.max(slot, res.context.slot);
    chunk.forEach((m, k) => {
      const acc = res.value[k];
      const data = acc?.data as ParsedAccountData | Buffer | undefined;
      if (!acc || !data || !('parsed' in data) || data.parsed.type !== 'mint') {
        views.set(m.toBase58(), { exists: !!acc, bustar: false, owner: acc?.owner.toBase58() ?? null, symbol: null, name: null, decimals: null, supply: null });
        return;
      }
      const info = data.parsed.info as { supply: string; decimals: number; extensions?: { extension: string; state: Record<string, unknown> }[] };
      const hook = info.extensions?.find((e) => e.extension === 'transferHook')?.state as { programId?: string } | undefined;
      const meta = info.extensions?.find((e) => e.extension === 'tokenMetadata')?.state as { name?: string; symbol?: string } | undefined;
      views.set(m.toBase58(), {
        exists: true, bustar: acc.owner.toBase58() === T22 && hook?.programId === HOOK, owner: acc.owner.toBase58(),
        symbol: meta?.symbol ?? null, name: meta?.name ?? null, decimals: info.decimals, supply: info.supply,
      });
    });
  }
  return { slot, views };
}

type AccRow = { tokenAccount: string; mint: string; exists: boolean; balance: string; state: 'initialized' | 'frozen' | null };

/** GET /v1/wallets/{publicKey}?mint=a,b — 종목 토큰 · vKRW · SOL(체인에서 읽음, 5초 캐시). */
export async function readWallet(conn: Connection, hook: HookClient, wallets: Wallets, store: Store, pk: string, mintParam: string | null) {
  let owner: PublicKey;
  try { owner = new PublicKey(pk); } catch {
    throw new GatewayError(400, 'INVALID_REQUEST', '공개키 꼴이 아니다', { field: 'publicKey' });
  }
  let filter: PublicKey[] = [];
  if (mintParam) {
    const parts = [...new Set(mintParam.split(',').map((s) => s.trim()).filter(Boolean))];
    if (parts.length > 20) throw new GatewayError(400, 'INVALID_REQUEST', 'mint 는 20개까지', { field: 'mint' });
    filter = parts.map((p) => {
      try { return new PublicKey(p); } catch { throw new GatewayError(400, 'INVALID_REQUEST', `mint 주소가 올바르지 않음: ${p}`, { field: 'mint' }); }
    });
  }
  const key = `${owner.toBase58()}|${filter.map((m) => m.toBase58()).sort().join(',')}`;
  const now = Date.now();
  const c = cache.get(key);
  if (c && now - c.at < CACHE_TTL_MS) return { ...c.body, cache: { hit: true, ageMs: now - c.at, ttlMs: CACHE_TTL_MS, stale: false } };
  try {
    const body = await readWalletLive(conn, hook, wallets, store, owner, filter);
    if (cache.size > 500) cache.delete(cache.keys().next().value as string);
    cache.set(key, { at: Date.now(), body });
    return { ...body, cache: { hit: false, ageMs: 0, ttlMs: CACHE_TTL_MS, stale: false } };
  } catch (e) {
    if (c && Date.now() - c.at < STALE_MS && isRpcError(e)) {
      return { ...c.body, cache: { hit: true, ageMs: Date.now() - c.at, ttlMs: CACHE_TTL_MS, stale: true } };
    }
    throw e;
  }
}

async function readWalletLive(conn: Connection, hook: HookClient, wallets: Wallets, store: Store, owner: PublicKey, filter: PublicKey[]): Promise<Body> {
  const payoutCfg = configuredPayoutMint(CLUSTER);
  const payoutMint = payoutCfg?.mint ?? null;
  let slot = 0;
  const rows: AccRow[] = [];
  let payoutRow: AccRow | null = null;

  if (filter.length > 0) {
    const targets = filter.filter((m) => !payoutMint || !m.equals(payoutMint));
    const accs = [...targets.map((m) => sec.ata(m, owner)), ...(payoutMint ? [sec.ata(payoutMint, owner)] : [])];
    const r = await readTokenAccounts(conn, accs);
    slot = r.slot;
    targets.forEach((m, i) => {
      const v = r.views[i];
      rows.push({ tokenAccount: v.tokenAccount, mint: m.toBase58(), exists: v.exists, balance: v.balance ?? '0', state: v.state });
    });
    if (payoutMint) {
      const v = r.views[targets.length];
      payoutRow = { tokenAccount: v.tokenAccount, mint: payoutMint.toBase58(), exists: v.exists, balance: v.balance ?? '0', state: v.state };
    }
  } else {
    const res = await conn.getParsedTokenAccountsByOwner(owner, { programId: TOKEN_2022_PROGRAM_ID }, 'confirmed');
    slot = res.context.slot;
    for (const { pubkey, account } of res.value) {
      const info = (account.data as ParsedAccountData).parsed?.info as { mint: string; state: string; tokenAmount: { amount: string } } | undefined;
      if (!info) continue;
      const row: AccRow = { tokenAccount: pubkey.toBase58(), mint: info.mint, exists: true, balance: info.tokenAmount.amount,
        state: info.state === 'frozen' ? 'frozen' : 'initialized' };
      if (payoutMint && info.mint === payoutMint.toBase58()) payoutRow = row;
      else rows.push(row);
    }
    if (payoutMint && !payoutRow) {
      payoutRow = { tokenAccount: sec.ata(payoutMint, owner).toBase58(), mint: payoutMint.toBase58(), exists: false, balance: '0', state: null };
    }
  }

  const mintKeys = [...new Set(rows.map((r) => r.mint))].map((m) => new PublicKey(m));
  const { slot: s2, views: mints } = await readMints(conn, mintKeys);
  slot = Math.max(slot, s2);
  if (filter.length > 0) {
    for (const m of mintKeys) {
      const v = mints.get(m.toBase58())!;
      if (!v.exists) throw new GatewayError(404, 'MINT_NOT_FOUND', `mint 가 없음: ${m.toBase58()}`, { mint: m.toBase58() });
      if (!v.bustar) throw new GatewayError(422, 'NOT_A_BUSTAR_SECURITY', `BUSTAR 종목 mint 가 아님: ${m.toBase58()}`, { mint: m.toBase58() });
    }
  }
  const secRows = rows.filter((r) => mints.get(r.mint)?.bustar);

  // 화이트리스트 항목 + 지갑 SOL(한 번에)
  const entryKeys = secRows.map((r) => entryPda(new PublicKey(r.mint), owner));
  const infos: Awaited<ReturnType<Connection['getMultipleAccountsInfo']>> = [];
  const keys = [owner, ...entryKeys];
  for (let i = 0; i < keys.length; i += 100) infos.push(...await conn.getMultipleAccountsInfo(keys.slice(i, i + 100), 'confirmed'));
  const lamports = infos[0]?.lamports ?? 0;

  const securities = secRows.map((r, i) => {
    const m = mints.get(r.mint)!;
    const acc = infos[i + 1];
    let entry: { maxBalance: string; restricted: boolean } | null = null;
    if (acc && acc.owner.equals(HOOK_PROGRAM_ID)) {
      const e = hook.program.coder.accounts.decode('whitelistEntry', acc.data) as { maxBalance: { toString(): string }; restricted: boolean };
      entry = { maxBalance: e.maxBalance.toString(), restricted: e.restricted };
    }
    return {
      mint: r.mint, symbol: m.symbol, name: m.name, decimals: m.decimals, supply: m.supply, mintExplorerUrl: explorerAddress(r.mint),
      tokenAccount: r.tokenAccount, tokenAccountExists: r.exists, tokenAccountExplorerUrl: explorerAddress(r.tokenAccount),
      balance: r.balance, accountState: r.state, frozen: r.state === 'frozen',
      whitelisted: !!entry, maxBalance: entry?.maxBalance ?? null, restricted: entry?.restricted ?? null,
    };
  });
  securities.sort((a, b) => Number(BigInt(b.balance) - BigInt(a.balance)) || (a.symbol ?? '').localeCompare(b.symbol ?? '') || a.mint.localeCompare(b.mint));

  const label = wallets.labelOf(owner);
  const issued = label ? null : store.listIssuedWallets().find((w) => w.publicKey === owner.toBase58()) ?? null;
  return {
    ok: true,
    source: 'live',
    wallet: {
      publicKey: owner.toBase58(), explorerUrl: explorerAddress(owner),
      kind: label ? 'demo' : issued ? 'user' : 'external', label, walletRef: issued?.walletRef ?? null,
      custodial: !!label || !!issued,
    },
    sol: { lamports, sol: lamports / LAMPORTS_PER_SOL },
    securities,
    payout: payoutRow ? {
      mint: payoutRow.mint, symbol: 'vKRW', virtual: true, note: '가상 원화(vKRW) — 실제 원화 아님 · devnet',
      tokenAccount: payoutRow.tokenAccount, tokenAccountExists: payoutRow.exists, balance: payoutRow.balance, explorerUrl: explorerAddress(payoutRow.tokenAccount),
    } : null,
    asOf: { slot, at: new Date().toISOString(), commitment: 'confirmed' },
  };
}

// ── 배정분 일괄 전송 ─────────────────────────────────────

const BATCH_MAX = 25;

/**
 * POST /v1/transfers/batch — 발행인 → 투자자 여럿. 받는 사람마다 트랜잭션 하나(사람마다 서명), 한 사람이 거부돼도 나머지는 보낸다.
 * 사전 시뮬레이션 없음(거부도 체인에 남김). 끊기면 같은 키로 다시 → 이미 보낸 사람은 건너뛴다(runner 의 단계 기록).
 */
export async function transferBatch(ctx: Ctx, body: Body): Promise<OpResult> {
  const { mint, decimals } = await requireMint(ctx.conn, body.mint);
  if (body.signer !== undefined) bad('signer', '일괄 전송은 게이트웨이 지갑(issuer)만 보낸다 — signer 를 넣지 않는다');
  const from = resolveSigner(ctx.wallets, body.from ?? 'issuer', 'from');
  const list = body.transfers;
  if (!Array.isArray(list) || list.length === 0 || list.length > BATCH_MAX) bad('transfers', `transfers 는 [{ to, amount, ref? }] 1~${BATCH_MAX}개`);
  const cr = body.createRecipientAccount;
  if (cr !== undefined && cr !== null && typeof cr !== 'boolean') bad('createRecipientAccount', 'createRecipientAccount 는 true | false');
  const createRecipient = cr !== false;
  const seen = new Set<string>();
  const items = (list as unknown[]).map((t, i) => {
    if (!t || typeof t !== 'object' || Array.isArray(t)) bad(`transfers[${i}]`, 'transfers 항목은 { to, amount, ref? }');
    const tb = t as Body;
    const to: WalletRef = resolveWallet(ctx.wallets, tb.to, `transfers[${i}].to`);
    const amount = u64(tb, 'amount')!;
    const ref = tb.ref === undefined || tb.ref === null ? null : tb.ref;
    if (ref !== null && (typeof ref !== 'string' || ref.length === 0 || ref.length > 128)) bad(`transfers[${i}].ref`, 'ref 는 1~128자 문자열');
    const k = to.pubkey.toBase58();
    if (seen.has(k)) bad(`transfers[${i}].to`, '같은 받는 지갑이 두 번');
    if (to.pubkey.equals(from.pubkey)) bad(`transfers[${i}].to`, 'from 과 to 가 같음');
    seen.add(k);
    return { to, amount, ref: ref as string | null };
  });
  ctx.store.noteWallets(mint.toBase58(), [from.pubkey.toBase58(), ...items.map((x) => x.to.pubkey.toBase58())]);

  const src = sec.ata(mint, from.pubkey);
  const dsts = items.map((x) => sec.ata(mint, x.to.pubkey));
  if (!ctx.op.context.batchBefore) {
    const [{ views }, entries] = await Promise.all([
      readTokenAccounts(ctx.conn, [src, ...dsts]),
      readEntryPair(ctx, mint, items.map((x) => x.to.pubkey)),
    ]);
    const balance = BigInt(views[0].balance ?? '0');
    const total = items.reduce((s, x) => s + x.amount, 0n);
    if (total > balance) {
      throw new GatewayError(409, 'INSUFFICIENT_TOKEN_BALANCE', '보내는 지갑 잔고가 수량 합보다 적다 — 체인에 쓰지 않았다', {
        balance: balance.toString(), total: total.toString(), from: from.pubkey.toBase58(),
      });
    }
    ctx.op.context.batchBefore = JSON.stringify(items.map((_, i) => viewOf(views[i + 1], entries[i])));
    ctx.op.context.batchCreate = JSON.stringify(items.map((_, i) => createRecipient && !views[i + 1].exists));
  }
  const before = JSON.parse(ctx.op.context.batchBefore) as ReturnType<typeof viewOf>[];
  const willCreate = JSON.parse(ctx.op.context.batchCreate) as boolean[];

  const txs: TxResult[] = [];
  for (let i = 0; i < items.length; i++) {
    const x = items[i];
    txs.push(await ctx.runner.step(ctx.op, `transfer-${i + 1}`, async () => {
      const ixs: TransactionInstruction[] = [];
      if (willCreate[i]) ixs.push(sec.createAtaIx(ctx.wallets.authority.publicKey, mint, x.to.pubkey));
      ixs.push(sec.transferIxDirect(mint, from.pubkey, x.to.pubkey, x.amount, decimals));
      return { ixs, signers: [from.kp], skipPreflight: true };
    }, ctx.waitFor));
  }

  const { views: after } = await readTokenAccounts(ctx.conn, [src, ...dsts]);
  const out = items.map((x, i) => {
    const t = txs[i];
    return {
      index: i, ref: x.ref, to: walletOut(mint, x.to), amount: x.amount.toString(),
      ok: t.ok, signature: t.signature, explorerUrl: t.explorerUrl, commitment: t.commitment, error: t.error,
      recipientAccountCreated: willCreate[i] && t.ok,
      before: before[i],
      after: { tokenAccountExists: after[i + 1].exists, balance: after[i + 1].balance, accountState: after[i + 1].state },
    };
  });
  const sent = out.filter((o) => o.ok).reduce((s, o) => s + BigInt(o.amount), 0n);
  return respond('transfer.batch', txs, 'transfer-1', {
    batch: {
      mint: mint.toBase58(), from: { ...walletOut(mint, from), after: { balance: after[0].balance, accountState: after[0].state } },
      count: out.length, okCount: out.filter((o) => o.ok).length, failedCount: out.filter((o) => !o.ok).length,
      requestedAmount: items.reduce((s, x) => s + x.amount, 0n).toString(), sentAmount: sent.toString(),
      items: out,
    },
  });
}
