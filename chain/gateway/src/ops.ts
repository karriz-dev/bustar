// 쓰기 작업. 게이트웨이는 업무 규칙을 모른다 — 백엔드가 정한 값을 체인에 쓰고, 체인이 말한 결과를 그대로 돌려준다.
import { type Connection, Keypair, PublicKey, type TransactionInstruction } from '@solana/web3.js';
import { explorerAddress } from '../../scripts/lib/env.ts';
import type { DistributionClient } from '../../scripts/lib/distribution.ts';
import { type HookClient, entryPda, metaListPda } from '../../scripts/lib/hook.ts';
import * as sec from '../../scripts/lib/security.ts';
import { type MintInfo, type TokenAccountView, readMint, readTokenAccounts } from './chain.ts';
import type { Wallets } from './config.ts';
import { type Commitment, GatewayError, type Runner } from './runner.ts';
import type { OpRecord, Store, TxResult } from './store.ts';
import * as vault from './vault.ts';

export type Ctx = {
  conn: Connection;
  hook: HookClient;
  dist: DistributionClient;
  wallets: Wallets;
  runner: Runner;
  store: Store;
  op: OpRecord;
  waitFor: Commitment;
};

export type OpResult = { status: number; body: Record<string, unknown>; final: boolean };

type Body = Record<string, unknown>;
const U64_MAX = (1n << 64n) - 1n;

// ── 입력 확인 ─────────────────────────────────────────────

export function bad(field: string, message: string): never {
  throw new GatewayError(400, 'INVALID_REQUEST', message, { field });
}

function str(body: Body, field: string, opts: { optional?: boolean; max?: number } = {}): string | undefined {
  const v = body[field];
  if (v === undefined || v === null) {
    if (opts.optional) return undefined;
    bad(field, `${field} 가 필요합니다`);
  }
  if (typeof v !== 'string' || v.length === 0) bad(field, `${field} 는 빈 값이 아닌 문자열`);
  if (opts.max && Buffer.byteLength(v) > opts.max) bad(field, `${field} 는 ${opts.max} 바이트 이하`);
  return v;
}

/** 정수 수량(최소 단위). JSON 숫자(안전 정수) 또는 숫자 문자열. */
export function u64(body: Body, field: string, opts: { optional?: boolean; allowZero?: boolean } = {}): bigint | undefined {
  const v = body[field];
  if (v === undefined || v === null) {
    if (opts.optional) return undefined;
    bad(field, `${field} 가 필요합니다`);
  }
  let n: bigint;
  if (typeof v === 'number' && Number.isSafeInteger(v)) n = BigInt(v);
  else if (typeof v === 'string' && /^[0-9]{1,20}$/.test(v)) n = BigInt(v);
  else bad(field, `${field} 는 정수(숫자 또는 숫자 문자열)`);
  if (n < 0n || n > U64_MAX || (!opts.allowZero && n === 0n)) bad(field, `${field} 범위 밖: ${n}`);
  return n;
}

function bool(body: Body, field: string, dflt: boolean): boolean {
  const v = body[field];
  if (v === undefined || v === null) return dflt;
  if (typeof v !== 'boolean') bad(field, `${field} 는 true | false`);
  return v;
}

export type WalletRef = { label: string | null; pubkey: PublicKey };

/** 지갑 이름(chain-api.md §1.1: issuer · investor-a …) 또는 base58 공개키. */
export function resolveWallet(w: Wallets, v: unknown, field: string): WalletRef {
  if (typeof v !== 'string' || !v) bad(field, `${field} 는 지갑 이름 또는 공개키`);
  const kp = w.byLabel.get(v);
  if (kp) return { label: v, pubkey: kp.publicKey };
  let pk: PublicKey;
  try { pk = new PublicKey(v); } catch {
    throw new GatewayError(422, 'UNKNOWN_WALLET', `모르는 지갑: ${v}`, { field, knownLabels: [...w.byLabel.keys()] });
  }
  return { label: w.labelOf(pk), pubkey: pk };
}

/**
 * 보내는 지갑 — 게이트웨이가 키를 가진 이름 지갑, 또는 (2026-12-06) 사용자 지갑 공개키 + signer(암호문, §3.12).
 * signer 는 메모리에서만 풀고, 돌려준 wipe() 로 버퍼를 지운다.
 */
export function resolveSender(w: Wallets, body: Body, field = 'from'): { from: WalletRef & { kp: Keypair }; wipe: () => void } {
  if (body.signer === undefined || body.signer === null) return { from: resolveSigner(w, body[field], field), wipe: () => {} };
  const ref = resolveWallet(w, body[field], field);
  if (ref.label) bad('signer', `${field} 이 게이트웨이 지갑(${ref.label})이면 signer 를 넣지 않는다`);
  const spec = vault.parseSigner(body.signer);
  const { kp, wipe } = vault.openSigner(spec, ref.pubkey);
  return { from: { ...ref, kp }, wipe };
}

/** 서명이 필요한 지갑 — 게이트웨이가 키를 가진 지갑만. */
export function resolveSigner(w: Wallets, v: unknown, field: string): WalletRef & { kp: Keypair } {
  const ref = resolveWallet(w, v, field);
  const label = ref.label;
  const kp = label ? w.byLabel.get(label) : undefined;
  if (!kp) throw new GatewayError(422, 'SIGNER_NOT_HELD', `${field} 지갑의 키를 게이트웨이가 갖고 있지 않음`, { field, knownLabels: [...w.byLabel.keys()] });
  return { ...ref, kp };
}

const mintCache = new Map<string, { decimals: number }>();

/** BUSTAR 종목 mint 인지 확인(Token-2022 + 우리 Hook). decimals 는 바뀌지 않으므로 기억해 둔다. */
export async function requireMint(conn: Connection, v: unknown, field = 'mint'): Promise<{ mint: PublicKey; decimals: number; info?: MintInfo }> {
  if (typeof v !== 'string') bad(field, `${field} 는 mint 주소(base58)`);
  let mint: PublicKey;
  try { mint = new PublicKey(v); } catch { bad(field, `${field} 가 올바른 주소가 아님`); }
  const cached = mintCache.get(mint.toBase58());
  if (cached) return { mint, decimals: cached.decimals };
  const r = await readMint(conn, mint);
  if (!r.ok) {
    if (r.reason === 'NOT_FOUND') throw new GatewayError(404, 'MINT_NOT_FOUND', `mint 가 없음: ${mint.toBase58()}`, { mint: mint.toBase58() });
    throw new GatewayError(422, 'NOT_A_BUSTAR_SECURITY', `BUSTAR 종목 mint 가 아님(${r.reason})`, { mint: mint.toBase58(), reason: r.reason });
  }
  mintCache.set(mint.toBase58(), { decimals: r.info.decimals });
  return { mint, decimals: r.info.decimals, info: r.info };
}

// ── 응답 ──────────────────────────────────────────────────

/** 쓰기 응답의 공통 꼴. primary = 실패한 트랜잭션이 있으면 그것, 없으면 작업의 대표 트랜잭션. */
export function respond(operation: string, txs: TxResult[], mainStep: string | null, extra: Body): OpResult {
  const failed = txs.find((t) => !t.ok) ?? null;
  const primary = failed ?? txs.find((t) => t.step === mainStep) ?? txs[txs.length - 1] ?? null;
  const commitments = txs.filter((t) => t.commitment).map((t) => t.commitment);
  const preflightOnly = !!failed && failed.preflight;
  return {
    status: 200,
    // 사전 시뮬레이션에서 막힌 결과는 체인에 남지 않았으므로 멱등 기록으로 굳히지 않는다(다시 보내면 다시 시도).
    final: !preflightOnly,
    body: {
      ok: !failed,
      source: 'live',
      operation,
      signature: primary?.signature ?? null,
      explorerUrl: primary?.explorerUrl ?? null,
      commitment: commitments.length === 0 ? null : (commitments.every((c) => c === 'finalized') ? 'finalized' : 'confirmed'),
      slot: primary?.slot ?? null,
      error: failed?.error ?? null,
      logs: primary?.logs ?? [],
      transactions: txs.map((t) => ({ ...t, logs: undefined, logCount: t.logs.length })),
      ...extra,
    },
  };
}

export const walletOut = (mint: PublicKey, w: WalletRef) => ({
  label: w.label, wallet: w.pubkey.toBase58(), tokenAccount: sec.ata(mint, w.pubkey).toBase58(),
});

export async function readEntryPair(ctx: Ctx, mint: PublicKey, wallets: PublicKey[]) {
  const infos = await ctx.conn.getMultipleAccountsInfo(wallets.map((w) => entryPda(mint, w)), 'confirmed');
  return infos.map((acc) => {
    if (!acc || !acc.owner.equals(ctx.hook.program.programId)) return null;
    const e = ctx.hook.program.coder.accounts.decode('whitelistEntry', acc.data) as { maxBalance: { toString(): string }; restricted: boolean };
    return { maxBalance: e.maxBalance.toString(), restricted: e.restricted };
  });
}

export async function holdingView(ctx: Ctx, mint: PublicKey, owner: PublicKey) {
  const [{ views: [acc] }, [entry]] = await Promise.all([
    readTokenAccounts(ctx.conn, [sec.ata(mint, owner)]),
    readEntryPair(ctx, mint, [owner]),
  ]);
  return {
    tokenAccountExists: acc.exists,
    accountState: acc.state,
    balance: acc.balance,
    whitelisted: !!entry,
    maxBalance: entry?.maxBalance ?? null,
    restricted: entry?.restricted ?? null,
  };
}

/** 이미 보낸 단계가 있으면(이어 하기) 계획을 다시 세우지 않고 그 단계부터 확인한다. */
export const hasStep = (op: OpRecord, name: string) => op.steps.some((s) => s.name === name);

export function nothingToDo(): never {
  throw new GatewayError(409, 'STATE_CHANGED', '보내려던 사이에 체인 상태가 바뀌어 할 일이 없어졌다 — 상태를 다시 읽고 새 멱등 키로 요청하라');
}

// ── KYC · 화이트리스트 ─────────────────────────────────────

type Plan = { ixs: TransactionInstruction[]; changes: string[] };

async function planApprove(ctx: Ctx, mint: PublicKey, owner: PublicKey, maxBalance: bigint | undefined): Promise<Plan> {
  const A = ctx.wallets.authority.publicKey;
  const [{ views: [acc] }, entry] = await Promise.all([
    readTokenAccounts(ctx.conn, [sec.ata(mint, owner)]),
    ctx.hook.fetchEntry(mint, owner),
  ]);
  const ixs: TransactionInstruction[] = [];
  const changes: string[] = [];
  if (!acc.exists) { ixs.push(sec.createAtaIx(A, mint, owner)); changes.push('create-token-account'); }
  if (!acc.exists || acc.state === 'frozen') { ixs.push(sec.thawIx(A, mint, owner)); changes.push('thaw'); }
  if (!entry) {
    ixs.push(await ctx.hook.addToWhitelist(A, mint, owner, maxBalance ?? 0n)); changes.push('whitelist-add');
  } else if (maxBalance !== undefined && entry.maxBalance !== maxBalance) {
    ixs.push(await ctx.hook.setLimit(A, mint, owner, maxBalance)); changes.push('set-limit');
  }
  return { ixs, changes };
}

/** POST /v1/kyc/approve — 동결 해제 + 화이트리스트 등록(한 트랜잭션). 이미 되어 있으면 체인에 쓰지 않는다. */
export async function kycApprove(ctx: Ctx, body: Body): Promise<OpResult> {
  const { mint } = await requireMint(ctx.conn, body.mint);
  const w = resolveWallet(ctx.wallets, body.wallet, 'wallet');
  const maxBalance = u64(body, 'maxBalance', { optional: true, allowZero: true });
  return approveFlow(ctx, mint, w, maxBalance, 'kyc-approve', 'kyc.approve');
}

async function approveFlow(ctx: Ctx, mint: PublicKey, w: WalletRef, maxBalance: bigint | undefined, step: string, operation: string): Promise<OpResult> {
  ctx.store.noteWallets(mint.toBase58(), [w.pubkey.toBase58()]);
  let changes = ctx.op.context[`${step}.changes`] ? JSON.parse(ctx.op.context[`${step}.changes`]) as string[] : null;
  const txs: TxResult[] = [];
  if (!hasStep(ctx.op, step)) {
    const plan = await planApprove(ctx, mint, w.pubkey, maxBalance);
    changes = plan.changes;
    ctx.op.context[`${step}.changes`] = JSON.stringify(changes);
  }
  if (changes && changes.length > 0) {
    txs.push(await ctx.runner.step(ctx.op, step, async () => {
      const plan = await planApprove(ctx, mint, w.pubkey, maxBalance);
      if (plan.ixs.length === 0) nothingToDo();
      return { ixs: plan.ixs, skipPreflight: false };
    }, ctx.waitFor));
  }
  const after = await holdingView(ctx, mint, w.pubkey);
  return respond(operation, txs, step, {
    kyc: {
      mint: mint.toBase58(), ...walletOut(mint, w), whitelistEntry: entryPda(mint, w.pubkey).toBase58(),
      changes: changes ?? [], alreadyApproved: (changes ?? []).length === 0, after,
    },
  });
}

/** POST /v1/kyc/revoke — 화이트리스트 제거(+ 선택: 토큰 계정 다시 동결). */
export async function kycRevoke(ctx: Ctx, body: Body): Promise<OpResult> {
  const { mint } = await requireMint(ctx.conn, body.mint);
  const w = resolveWallet(ctx.wallets, body.wallet, 'wallet');
  const freeze = bool(body, 'freeze', false);
  ctx.store.noteWallets(mint.toBase58(), [w.pubkey.toBase58()]);
  const A = ctx.wallets.authority.publicKey;
  const plan = async (): Promise<Plan> => {
    const [{ views: [acc] }, entry] = await Promise.all([
      readTokenAccounts(ctx.conn, [sec.ata(mint, w.pubkey)]),
      ctx.hook.fetchEntry(mint, w.pubkey),
    ]);
    const ixs: TransactionInstruction[] = [];
    const changes: string[] = [];
    if (entry) { ixs.push(await ctx.hook.removeFromWhitelist(A, mint, w.pubkey)); changes.push('whitelist-remove'); }
    if (freeze && acc.exists && acc.state === 'initialized') { ixs.push(sec.freezeIx(A, mint, w.pubkey)); changes.push('freeze'); }
    return { ixs, changes };
  };
  let changes = ctx.op.context.changes ? JSON.parse(ctx.op.context.changes) as string[] : null;
  const txs: TxResult[] = [];
  if (!hasStep(ctx.op, 'kyc-revoke')) {
    changes = (await plan()).changes;
    ctx.op.context.changes = JSON.stringify(changes);
  }
  if (changes && changes.length > 0) {
    txs.push(await ctx.runner.step(ctx.op, 'kyc-revoke', async () => {
      const p = await plan();
      if (p.ixs.length === 0) nothingToDo();
      return { ixs: p.ixs, skipPreflight: false };
    }, ctx.waitFor));
  }
  const after = await holdingView(ctx, mint, w.pubkey);
  return respond('kyc.revoke', txs, 'kyc-revoke', {
    kyc: {
      mint: mint.toBase58(), ...walletOut(mint, w), whitelistEntry: entryPda(mint, w.pubkey).toBase58(),
      changes: changes ?? [], alreadyRevoked: (changes ?? []).length === 0, after,
    },
  });
}

/** POST /v1/kyc/limit — 수신 한도(토큰 수량, 0 = 없음). 화이트리스트에 있어야 한다. */
export async function kycLimit(ctx: Ctx, body: Body): Promise<OpResult> {
  const { mint } = await requireMint(ctx.conn, body.mint);
  const w = resolveWallet(ctx.wallets, body.wallet, 'wallet');
  const maxBalance = u64(body, 'maxBalance', { allowZero: true })!;
  if (!hasStep(ctx.op, 'kyc-limit') && !(await ctx.hook.fetchEntry(mint, w.pubkey))) {
    throw new GatewayError(409, 'NOT_WHITELISTED', '화이트리스트에 없는 지갑 — 먼저 /v1/kyc/approve', { wallet: w.pubkey.toBase58() });
  }
  const A = ctx.wallets.authority.publicKey;
  const tx = await ctx.runner.step(ctx.op, 'kyc-limit', async () => ({
    ixs: [await ctx.hook.setLimit(A, mint, w.pubkey, maxBalance)], skipPreflight: false,
  }), ctx.waitFor);
  return respond('kyc.limit', [tx], 'kyc-limit', {
    kyc: { mint: mint.toBase58(), ...walletOut(mint, w), maxBalance: maxBalance.toString(), after: await holdingView(ctx, mint, w.pubkey) },
  });
}

/** POST /v1/kyc/restriction — 처분제한 켜기 · 끄기. */
export async function kycRestriction(ctx: Ctx, body: Body): Promise<OpResult> {
  const { mint } = await requireMint(ctx.conn, body.mint);
  const w = resolveWallet(ctx.wallets, body.wallet, 'wallet');
  if (typeof body.restricted !== 'boolean') bad('restricted', 'restricted 는 true | false');
  const restricted = body.restricted as boolean;
  if (!hasStep(ctx.op, 'kyc-restriction') && !(await ctx.hook.fetchEntry(mint, w.pubkey))) {
    throw new GatewayError(409, 'NOT_WHITELISTED', '화이트리스트에 없는 지갑 — 먼저 /v1/kyc/approve', { wallet: w.pubkey.toBase58() });
  }
  const A = ctx.wallets.authority.publicKey;
  const tx = await ctx.runner.step(ctx.op, 'kyc-restriction', async () => ({
    ixs: [await ctx.hook.setRestriction(A, mint, w.pubkey, restricted)], skipPreflight: false,
  }), ctx.waitFor);
  return respond('kyc.restriction', [tx], 'kyc-restriction', {
    kyc: { mint: mint.toBase58(), ...walletOut(mint, w), restricted, after: await holdingView(ctx, mint, w.pubkey) },
  });
}

/**
 * POST /v1/token-accounts — 토큰 계정 열기(+ 선택: 동결만 해제, 화이트리스트는 건드리지 않음).
 * 시연용: "동결은 풀렸지만 화이트리스트에 없는 지갑"(investor-x)을 만들어야 Transfer Hook 거부가 보인다
 * (동결된 계정이면 Token-2022 가 먼저 ACCOUNT_FROZEN 으로 거부한다).
 */
export async function openTokenAccount(ctx: Ctx, body: Body): Promise<OpResult> {
  const { mint } = await requireMint(ctx.conn, body.mint);
  const w = resolveWallet(ctx.wallets, body.wallet, 'wallet');
  const thaw = bool(body, 'thaw', false);
  ctx.store.noteWallets(mint.toBase58(), [w.pubkey.toBase58()]);
  const A = ctx.wallets.authority.publicKey;
  const plan = async (): Promise<Plan> => {
    const { views: [acc] } = await readTokenAccounts(ctx.conn, [sec.ata(mint, w.pubkey)]);
    const ixs: TransactionInstruction[] = [];
    const changes: string[] = [];
    if (!acc.exists) { ixs.push(sec.createAtaIx(A, mint, w.pubkey)); changes.push('create-token-account'); }
    if (thaw && (!acc.exists || acc.state === 'frozen')) { ixs.push(sec.thawIx(A, mint, w.pubkey)); changes.push('thaw'); }
    return { ixs, changes };
  };
  let changes = ctx.op.context.changes ? JSON.parse(ctx.op.context.changes) as string[] : null;
  const txs: TxResult[] = [];
  if (!hasStep(ctx.op, 'token-account')) {
    changes = (await plan()).changes;
    ctx.op.context.changes = JSON.stringify(changes);
  }
  if (changes && changes.length > 0) {
    txs.push(await ctx.runner.step(ctx.op, 'token-account', async () => {
      const p = await plan();
      if (p.ixs.length === 0) nothingToDo();
      return { ixs: p.ixs, skipPreflight: false };
    }, ctx.waitFor));
  }
  return respond('token-account.open', txs, 'token-account', {
    tokenAccount: { mint: mint.toBase58(), ...walletOut(mint, w), changes: changes ?? [], after: await holdingView(ctx, mint, w.pubkey) },
  });
}

// ── 전송 ──────────────────────────────────────────────────

/**
 * POST /v1/transfers — TransferChecked(+ Hook 추가 계정). 사전 시뮬레이션을 건너뛰어 거부도 체인에 남긴다.
 * 받는 토큰 계정이 없으면 같은 트랜잭션에서 만든다(createRecipientAccount, 기본 true) — 새 계정은 기본 동결이라
 * KYC 전 지갑으로 보내면 Token-2022 가 ACCOUNT_FROZEN 으로 거부하고, 실패하면 계정 생성도 함께 취소된다.
 */
export async function transfer(ctx: Ctx, body: Body): Promise<OpResult> {
  const { mint, decimals } = await requireMint(ctx.conn, body.mint);
  const { from, wipe } = resolveSender(ctx.wallets, body);
  try {
    return await transferWith(ctx, body, mint, decimals, from);
  } finally {
    wipe();
  }
}

async function transferWith(ctx: Ctx, body: Body, mint: PublicKey, decimals: number, from: WalletRef & { kp: Keypair }): Promise<OpResult> {
  const to = resolveWallet(ctx.wallets, body.to, 'to');
  const amount = u64(body, 'amount')!;
  const createRecipient = bool(body, 'createRecipientAccount', true);
  if (from.pubkey.equals(to.pubkey)) bad('to', 'from 과 to 가 같음');
  ctx.store.noteWallets(mint.toBase58(), [from.pubkey.toBase58(), to.pubkey.toBase58()]);

  const src = sec.ata(mint, from.pubkey);
  const dst = sec.ata(mint, to.pubkey);
  let before = ctx.op.context.before ? JSON.parse(ctx.op.context.before) as Record<string, ReturnType<typeof viewOf>> : null;
  if (!hasStep(ctx.op, 'transfer') || !before) {
    const [{ views: [s, d] }, [se, re]] = await Promise.all([
      readTokenAccounts(ctx.conn, [src, dst]),
      readEntryPair(ctx, mint, [from.pubkey, to.pubkey]),
    ]);
    before = { from: viewOf(s, se), to: viewOf(d, re) };
    ctx.op.context.before = JSON.stringify(before);
    ctx.op.context.createRecipient = String(createRecipient && !d.exists);
  }
  const willCreate = ctx.op.context.createRecipient === 'true';

  const tx = await ctx.runner.step(ctx.op, 'transfer', async () => {
    const ixs: TransactionInstruction[] = [];
    if (willCreate) ixs.push(sec.createAtaIx(ctx.wallets.authority.publicKey, mint, to.pubkey));
    ixs.push(sec.transferIxDirect(mint, from.pubkey, to.pubkey, amount, decimals));
    return { ixs, signers: [from.kp], skipPreflight: true };
  }, ctx.waitFor);

  const { views: [s2, d2] } = await readTokenAccounts(ctx.conn, [src, dst]);
  const after = { from: { balance: s2.balance, accountState: s2.state }, to: { tokenAccountExists: d2.exists, balance: d2.balance, accountState: d2.state } };
  const res = respond('transfer', [tx], 'transfer', {
    transfer: {
      mint: mint.toBase58(), from: walletOut(mint, from), to: walletOut(mint, to), amount: amount.toString(), decimals,
      recipientAccountCreated: willCreate && tx.ok,
    },
    before,
    after,
  });
  const err = res.body.error as Record<string, unknown> | null;
  if (err && err.code === 'ACCOUNT_FROZEN') {
    // 어느 쪽 계정이 동결이었는지(보내기 전 상태로 판단). 새로 만든 받는 계정은 기본 동결이다.
    err.frozen = { sender: before.from.accountState === 'frozen', recipient: willCreate || before.to.accountState === 'frozen' };
  }
  return res;
}

export function viewOf(acc: TokenAccountView, entry: { maxBalance: string; restricted: boolean } | null) {
  return {
    tokenAccountExists: acc.exists,
    accountState: acc.state,
    balance: acc.balance,
    whitelisted: !!entry,
    maxBalance: entry?.maxBalance ?? null,
    restricted: entry?.restricted ?? null,
  };
}

// ── 종목 발행 ─────────────────────────────────────────────

/**
 * POST /v1/securities — 종목 mint 발행. 트랜잭션 4개:
 *   mint-create(계정 + 확장 4개 + InitializeMint2 + TokenMetadata) → mint-finish(추가 필드 + Hook 메타 목록)
 *   → kyc-issuer(발행인 동결 해제 + 화이트리스트) → mint-to(발행량을 발행인에게)
 * 중간에 끊기면 같은 멱등 키로 다시 보내면 남은 단계부터 이어 한다(mint 키쌍은 생성에만 쓰고 버린다).
 */
export async function createSecurity(ctx: Ctx, body: Body): Promise<OpResult> {
  const symbol = str(body, 'symbol', { max: 32 })!;
  const name = str(body, 'name', { max: 128 })!;
  const uri = str(body, 'uri', { max: 200 })!;
  const supply = u64(body, 'supply')!;
  const decimals = body.decimals === undefined ? 0 : Number(body.decimals);
  if (!Number.isInteger(decimals) || decimals < 0 || decimals > 9) bad('decimals', 'decimals 는 0~9');
  const issuer = resolveWallet(ctx.wallets, body.issuer ?? 'issuer', 'issuer');
  const issuerMaxBalance = u64(body, 'issuerMaxBalance', { optional: true, allowZero: true });
  const extra = body.additionalMetadata ?? {};
  if (typeof extra !== 'object' || Array.isArray(extra)) bad('additionalMetadata', 'additionalMetadata 는 {키: 문자열} 객체');
  const additional = Object.entries(extra as Record<string, unknown>).map(([k, v]) => {
    if (typeof v !== 'string') bad('additionalMetadata', `additionalMetadata.${k} 는 문자열`);
    return [k, v] as [string, string];
  });
  if (additional.length > 6) bad('additionalMetadata', 'additionalMetadata 는 6개 이하');
  const spec: sec.SecuritySpec = { name, symbol, uri, additional, decimals };
  const A = ctx.wallets.authority.publicKey;
  const txs: TxResult[] = [];
  const stop = () => respondSecurity(ctx, txs, spec, supply, issuer, false);

  // 1) mint 생성 — 이 단계만 새 mint 키쌍의 서명이 필요하다.
  txs.push(await ctx.runner.step(ctx.op, 'mint-create', async () => {
    const kp = Keypair.generate();
    ctx.op.context.mint = kp.publicKey.toBase58();
    const m = await sec.createSecurityMintIxs(ctx.conn, ctx.hook, A, kp.publicKey, spec);
    return { ixs: m.create, signers: [kp], skipPreflight: false };
  }, ctx.waitFor));
  if (!txs[0].ok) return stop();
  const mint = new PublicKey(ctx.op.context.mint);

  // 2) 메타데이터 추가 필드 + ExtraAccountMetaList
  txs.push(await ctx.runner.step(ctx.op, 'mint-finish', async () => {
    const m = await sec.createSecurityMintIxs(ctx.conn, ctx.hook, A, mint, spec);
    return { ixs: m.finish, skipPreflight: false };
  }, ctx.waitFor));
  if (!txs[1].ok) return stop();

  // 3) 발행인 KYC(동결 해제 + 화이트리스트)
  if (hasStep(ctx.op, 'kyc-issuer') || (await planApprove(ctx, mint, issuer.pubkey, issuerMaxBalance)).ixs.length > 0) {
    txs.push(await ctx.runner.step(ctx.op, 'kyc-issuer', async () => {
      const p = await planApprove(ctx, mint, issuer.pubkey, issuerMaxBalance);
      if (p.ixs.length === 0) nothingToDo();
      return { ixs: p.ixs, skipPreflight: false };
    }, ctx.waitFor));
    if (!txs[txs.length - 1].ok) return stop();
  }

  // 4) 발행
  txs.push(await ctx.runner.step(ctx.op, 'mint-to', async () => ({
    ixs: [sec.mintToIx(A, mint, issuer.pubkey, supply, decimals)], skipPreflight: false,
  }), ctx.waitFor));
  if (!txs[txs.length - 1].ok) return stop();

  ctx.store.addSecurity({
    symbol, name, mint: mint.toBase58(), decimals, supply: supply.toString(), issuer: issuer.pubkey.toBase58(),
    createdAt: new Date().toISOString(), origin: 'gateway', idempotencyKey: ctx.op.key,
    signatures: txs.map((t) => t.signature!).filter(Boolean),
  });
  return respondSecurity(ctx, txs, spec, supply, issuer, true);
}

async function respondSecurity(ctx: Ctx, txs: TxResult[], spec: sec.SecuritySpec, supply: bigint, issuer: WalletRef, complete: boolean) {
  const mintStr = ctx.op.context.mint ?? null;
  let state: Record<string, unknown> | null = null;
  if (mintStr && txs[0]?.ok) {
    const r = await readMint(ctx.conn, new PublicKey(mintStr));
    if (r.ok) {
      state = {
        supply: r.info.supply, decimals: r.info.decimals, mintAuthority: r.info.mintAuthority, freezeAuthority: r.info.freezeAuthority,
        extensions: r.info.extensions.map((e) => e.extension), metadata: r.info.metadata,
      };
    }
  }
  const mint = mintStr ? new PublicKey(mintStr) : null;
  return respond('security.create', txs, 'mint-create', {
    security: {
      complete,
      symbol: spec.symbol,
      name: spec.name,
      uri: spec.uri,
      mint: mintStr,
      mintExplorerUrl: mint ? explorerAddress(mint) : null,
      extraAccountMetaList: mint ? metaListPda(mint).toBase58() : null,
      decimals: spec.decimals,
      requestedSupply: supply.toString(),
      issuer: mint ? walletOut(mint, issuer) : { label: issuer.label, wallet: issuer.pubkey.toBase58() },
      onChain: state,
    },
  });
}
