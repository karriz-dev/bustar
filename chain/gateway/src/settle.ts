// 정산 뒤 작업 — 분배(bustar_distribution) · 소각(PermanentDelegate). 계약: docs/chain-api.md §3.5.
// 게이트웨이는 정산액을 계산하지 않는다 — 백엔드가 정한 totalAmount 를 체인에 쓰고, 보유 비율 계산 · 지급은
// 분배 프로그램이 강제한다. 소각은 백엔드가 부를 때만 한다(분배가 끝났는지는 백엔드가 판단).
import { randomBytes } from 'node:crypto';
import { PublicKey, type TransactionInstruction } from '@solana/web3.js';
import { CLUSTER, explorerAddress, explorerTx } from '../../scripts/lib/env.ts';
import { DIST_PROGRAM_ID, type DistributionRec, distributionPda } from '../../scripts/lib/distribution.ts';
import { configuredPayoutMint, payoutMintToIx } from '../../scripts/lib/payout.ts';
import * as sec from '../../scripts/lib/security.ts';
import { readMint, readTokenAccounts, readWhitelist } from './chain.ts';
import {
  type Ctx, type OpResult, bad, hasStep, nothingToDo, requireMint, resolveWallet, respond, u64,
} from './ops.ts';
import { GatewayError } from './runner.ts';
import type { OpRecord, TxResult } from './store.ts';

type Body = Record<string, unknown>;

/** 열기 트랜잭션에 함께 넣는 보유자 수(트랜잭션 크기 1,232 B 안), 그 뒤 스냅샷 트랜잭션마다 보유자 수. */
const SNAPSHOT_FIRST = 10;
const SNAPSHOT_MORE = 20;
/** 프로그램의 MAX_HOLDERS 와 같다. */
const MAX_HOLDERS = 64;
/** 소각 트랜잭션 하나에 넣는 보유자 수(동결 해제 · 소각 · 다시 동결 = 명령 최대 3개씩). */
const BURN_BATCH = 8;

export type Holding = { wallet: string; tokenAccount: string; balance: bigint; state: 'initialized' | 'frozen' | null };

/**
 * 이 종목의 보유자(잔고 > 0) — 화이트리스트 지갑 ∪ 게이트웨이 지갑 ∪ 게이트웨이가 이 종목으로 건드린 지갑의 토큰 계정.
 * GET /holders 와 같은 대상(getTokenLargestAccounts 는 공용 devnet RPC 가 429 로 막는다). 빠진 보유자가 있으면
 * 분배는 잔고 합 ≠ 공급량으로 드러나고(체인도 봉인을 거부), 소각은 supplyAfter ≠ 0 으로 드러난다.
 */
export async function discoverHoldings(ctx: Ctx, mint: PublicKey): Promise<Holding[]> {
  const entries = await readWhitelist(ctx.conn, ctx.hook, mint);
  const owners = new Map<string, PublicKey>();
  const add = (w: PublicKey) => owners.set(w.toBase58(), w);
  for (const e of entries) add(new PublicKey(e.wallet));
  for (const kp of ctx.wallets.byLabel.values()) add(kp.publicKey);
  for (const w of ctx.store.walletsOf(mint.toBase58())) add(new PublicKey(w));
  const list = [...owners.values()];
  const { views } = await readTokenAccounts(ctx.conn, list.map((w) => sec.ata(mint, w)));
  return views
    .map((v, i) => ({ wallet: list[i].toBase58(), tokenAccount: v.tokenAccount, balance: BigInt(v.balance ?? '0'), state: v.state }))
    .filter((h) => h.balance > 0n)
    .sort((a, b) => (b.balance > a.balance ? 1 : b.balance < a.balance ? -1 : a.wallet.localeCompare(b.wallet)));
}

let payoutCache: { mint: PublicKey; decimals: number; symbol: string | null; name: string | null } | null = null;

/** 분배용 가상 원화 mint(gateway/payout-token.json 의 클러스터 값 또는 BUSTAR_PAYOUT_MINT). */
export async function payoutToken(ctx: Pick<Ctx, 'conn'>) {
  const cfg = configuredPayoutMint(CLUSTER);
  if (!cfg) {
    throw new GatewayError(503, 'PAYOUT_TOKEN_NOT_CONFIGURED', '분배용 가상 원화 mint 가 설정되지 않았다(gateway/payout-token.json · BUSTAR_PAYOUT_MINT)');
  }
  if (payoutCache?.mint.equals(cfg.mint)) return payoutCache;
  let d: Awaited<ReturnType<typeof sec.describeMint>>;
  try { d = await sec.describeMint(ctx.conn, cfg.mint); } catch (e) {
    if (e instanceof Error && e.message.startsWith('mint 를 읽지 못함')) {
      throw new GatewayError(503, 'PAYOUT_TOKEN_NOT_CONFIGURED', `설정된 가상 원화 mint 가 체인에 없다: ${cfg.mint.toBase58()}`);
    }
    throw e;
  }
  const meta = d.extensions.find((e) => e.extension === 'tokenMetadata')?.state as { symbol?: string; name?: string } | undefined;
  payoutCache = { mint: cfg.mint, decimals: d.decimals, symbol: meta?.symbol ?? null, name: meta?.name ?? null };
  return payoutCache;
}

const sigOf = (op: OpRecord, name: string) => op.steps.find((s) => s.name === name)?.result?.signature ?? null;

// ── 분배 ──────────────────────────────────────────────────

/**
 * POST /v1/distributions — 정산액(totalAmount, 가상 원화 최소 단위)을 종목 보유 비율대로.
 *   distribution-open(가상 정산 대금 발행 → treasury, 분배 열기 = 금고로 이동 + 공급량 기록, 스냅샷 첫 묶음)
 *   → [distribution-snapshot-N] → distribution-pay-<n>(보유자마다 한 트랜잭션, payBatchSize 로 묶음) → distribution-close(단수 환급)
 * 중간에 끊기면 같은 멱등 키로 다시 보내 남은 단계부터 한다.
 */
export async function distribute(ctx: Ctx, body: Body): Promise<OpResult> {
  const { mint } = await requireMint(ctx.conn, body.mint);
  const total = u64(body, 'totalAmount')!;
  const funding = (body.funding ?? 'mint') as string;
  if (funding !== 'mint' && funding !== 'treasury') bad('funding', "funding 은 'mint'(가상 정산 대금을 발행해 넣음) | 'treasury'(treasury 잔고에서)");
  const payBatch = body.payBatchSize === undefined ? 1 : Number(body.payBatchSize);
  if (!Number.isInteger(payBatch) || payBatch < 1 || payBatch > 6) bad('payBatchSize', 'payBatchSize 는 1~6(지급 트랜잭션 하나에 넣는 보유자 수)');
  const payout = await payoutToken(ctx);
  const treasury = ctx.wallets.byLabel.get('treasury');
  if (!treasury) throw new GatewayError(503, 'TREASURY_KEY_MISSING', 'treasury 키가 없어 분배 원천을 쓸 수 없다');
  const A = ctx.wallets.authority.publicKey;
  const T = treasury.publicKey;
  const treasuryAccount = sec.ata(payout.mint, T);

  // 1) 계획 — 보유자 · 분배 id. 이어 하기면 기록해 둔 계획을 그대로 쓴다.
  if (!ctx.op.context.distId) {
    const info = await readMint(ctx.conn, mint);
    if (!info.ok) throw new GatewayError(404, 'MINT_NOT_FOUND', `mint 를 읽지 못함: ${mint.toBase58()}`);
    const supply = BigInt(info.info.supply);
    if (supply === 0n) throw new GatewayError(409, 'NOTHING_TO_DISTRIBUTE', '공급량이 0 — 분배할 보유자가 없다(소각 뒤?)', { supply: '0' });
    const found = await discoverHoldings(ctx, mint);
    const sum = found.reduce((s, h) => s + h.balance, 0n);
    if (sum !== supply) {
      throw new GatewayError(409, 'SNAPSHOT_INCOMPLETE', '찾은 보유자 잔고 합이 공급량과 다르다 — 체인에 쓰지 않았다', {
        supply: supply.toString(), found: sum.toString(), holders: found.map((h) => ({ wallet: h.wallet, balance: h.balance.toString() })),
      });
    }
    if (found.length > MAX_HOLDERS) throw new GatewayError(422, 'TOO_MANY_HOLDERS', `보유자 ${found.length}명 — 분배 한 건에 ${MAX_HOLDERS}명까지`);
    if (funding === 'treasury') {
      const { views: [t] } = await readTokenAccounts(ctx.conn, [treasuryAccount]);
      const bal = BigInt(t.balance ?? '0');
      if (bal < total) {
        throw new GatewayError(409, 'INSUFFICIENT_PAYOUT_FUNDS', 'treasury 의 가상 원화 잔고가 정산액보다 적다', { balance: bal.toString(), totalAmount: total.toString() });
      }
    }
    const id = BigInt(`0x${randomBytes(8).toString('hex')}`);
    ctx.op.context.distId = id.toString();
    ctx.op.context.distAddress = distributionPda(mint, id).toBase58();
    ctx.op.context.distPlan = JSON.stringify(found.map((h) => ({ wallet: h.wallet, tokenAccount: h.tokenAccount, balance: h.balance.toString() })));
    ctx.store.noteWallets(mint.toBase58(), found.map((h) => h.wallet));
  }
  const id = BigInt(ctx.op.context.distId);
  const distribution = new PublicKey(ctx.op.context.distAddress);
  const plan = JSON.parse(ctx.op.context.distPlan) as { wallet: string; tokenAccount: string; balance: string }[];
  const txs: TxResult[] = [];
  const out = (complete: boolean) => respondDistribution(ctx, txs, distribution, mint, payout, funding, payBatch, complete);

  // 2) 열기 + 스냅샷 첫 묶음(+ 가상 정산 대금 발행). 한 트랜잭션이라 함께 성공하거나 함께 취소된다.
  const first = plan.slice(0, SNAPSHOT_FIRST).map((h) => new PublicKey(h.tokenAccount));
  txs.push(await ctx.runner.step(ctx.op, 'distribution-open', async () => {
    const ixs: TransactionInstruction[] = [sec.createAtaIx(A, payout.mint, T)];
    if (funding === 'mint') ixs.push(payoutMintToIx(A, payout.mint, T, total, payout.decimals));
    ixs.push(await ctx.dist.open({
      authority: A, funder: T, securityMint: mint, payoutMint: payout.mint, source: treasuryAccount,
      id, totalAmount: total, maxHolders: plan.length,
    }));
    ixs.push(await ctx.dist.snapshot(A, distribution, mint, first));
    return { ixs, signers: [treasury], skipPreflight: false };
  }, ctx.waitFor));
  if (!txs[txs.length - 1].ok) return out(false);

  for (let i = SNAPSHOT_FIRST, n = 2; i < plan.length; i += SNAPSHOT_MORE, n++) {
    const batch = plan.slice(i, i + SNAPSHOT_MORE).map((h) => new PublicKey(h.tokenAccount));
    txs.push(await ctx.runner.step(ctx.op, `distribution-snapshot-${n}`, async () => ({
      ixs: [await ctx.dist.snapshot(A, distribution, mint, batch)], skipPreflight: false,
    }), ctx.waitFor));
    if (!txs[txs.length - 1].ok) return out(false);
  }

  // 3) 봉인 확인 — 잔고 합이 공급량과 같아야 체인이 봉인한다.
  let rec = await ctx.dist.fetch(distribution);
  if (!rec) throw new GatewayError(503, 'TX_DETAIL_UNAVAILABLE', '분배 계정을 아직 읽지 못함 — 같은 멱등 키로 다시', { distribution: distribution.toBase58(), retryable: true }, 'rpc');
  if (rec.status === 'open') {
    throw new GatewayError(409, 'SNAPSHOT_NOT_SEALED', '스냅샷 잔고 합이 공급량에 못 미쳐 봉인되지 않았다(사이에 보유가 바뀜?) — 금고의 정산액은 그대로다', {
      distribution: distribution.toBase58(), recordedBalance: rec.recordedBalance, snapshotSupply: rec.snapshotSupply,
    });
  }

  // 4) 지급 — 보유자마다(또는 payBatchSize 명씩) 한 트랜잭션. 받는 가상 원화 계정이 없으면 같은 트랜잭션에서 만든다.
  for (let start = 0; start < rec.holders.length; start += payBatch) {
    const name = `distribution-pay-${start + 1}`;
    const idxs = [...Array(Math.min(payBatch, rec.holders.length - start)).keys()].map((k) => start + k);
    if (!hasStep(ctx.op, name) && idxs.every((i) => rec!.holders[i].paid)) continue;
    txs.push(await ctx.runner.step(ctx.op, name, async () => {
      const cur = await ctx.dist.fetch(distribution);
      const todo = idxs.filter((i) => cur && !cur.holders[i].paid);
      if (todo.length === 0) nothingToDo();
      const ixs: TransactionInstruction[] = [];
      for (const i of todo) {
        const w = new PublicKey(cur!.holders[i].wallet);
        ixs.push(sec.createAtaIx(A, payout.mint, w));
        ixs.push(await ctx.dist.pay(A, distribution, payout.mint, sec.ata(payout.mint, w), i));
      }
      return { ixs, skipPreflight: false };
    }, ctx.waitFor));
    if (!txs[txs.length - 1].ok) return out(false);
  }

  // 5) 닫기 — 단수(나눗셈 나머지)를 treasury 로 돌려주고 금고를 닫는다. 분배 기록 계정은 남는다.
  rec = await ctx.dist.fetch(distribution);
  if (hasStep(ctx.op, 'distribution-close') || rec?.status === 'sealed') {
    txs.push(await ctx.runner.step(ctx.op, 'distribution-close', async () => ({
      ixs: [await ctx.dist.close(A, distribution, payout.mint, treasuryAccount)], skipPreflight: false,
    }), ctx.waitFor));
    if (!txs[txs.length - 1].ok) return out(false);
  }
  return out(true);
}

async function respondDistribution(
  ctx: Ctx, txs: TxResult[], distribution: PublicKey, mint: PublicKey,
  payout: { mint: PublicKey; symbol: string | null }, funding: string, payBatch: number, complete: boolean,
): Promise<OpResult> {
  const rec = await ctx.dist.fetch(distribution);
  const paySignatures: Record<string, string> = {};
  if (rec) {
    rec.holders.forEach((_, i) => {
      const s = sigOf(ctx.op, `distribution-pay-${Math.floor(i / payBatch) * payBatch + 1}`);
      if (s) paySignatures[String(i)] = s;
    });
  }
  const view = rec ? distributionView(ctx, rec, paySignatures) : null;
  if (rec && complete) {
    ctx.store.addDistribution({
      address: rec.address, securityMint: mint.toBase58(), idempotencyKey: ctx.op.key, createdAt: new Date().toISOString(), funding,
      paySignatures, openSignature: sigOf(ctx.op, 'distribution-open'), closeSignature: sigOf(ctx.op, 'distribution-close'),
    });
  }
  return respond('distribution', txs, 'distribution-open', {
    distribution: {
      complete: complete && rec?.status === 'closed',
      address: distribution.toBase58(),
      explorerUrl: explorerAddress(distribution),
      programId: DIST_PROGRAM_ID.toBase58(),
      securityMint: mint.toBase58(),
      payoutMint: payout.mint.toBase58(),
      payoutSymbol: payout.symbol,
      funding,
      ...(view ?? { status: null, holders: [] }),
    },
  });
}

/** 체인의 분배 기록(Distribution 계정) → 응답 꼴. 보유자별 지급 서명은 게이트웨이 기록에서 붙인다. */
export function distributionView(ctx: Pick<Ctx, 'wallets'>, rec: DistributionRec, paySignatures: Record<string, string>) {
  const total = BigInt(rec.totalAmount);
  const supply = BigInt(rec.snapshotSupply);
  const allocated = rec.holders.reduce((s, h) => s + BigInt(h.amount), 0n);
  const balances = rec.holders.reduce((s, h) => s + BigInt(h.balance), 0n);
  const payoutMint = new PublicKey(rec.payoutMint);
  return {
    status: rec.status,
    id: rec.id,
    authority: rec.authority,
    vault: rec.vault,
    refundTo: rec.refundTo,
    totalAmount: rec.totalAmount,
    snapshotSupply: rec.snapshotSupply,
    allocatedAmount: allocated.toString(),
    paidAmount: rec.paidAmount,
    dust: rec.dust,
    refunded: rec.refunded,
    holderCount: rec.holders.length,
    paidCount: rec.paidCount,
    holders: rec.holders.map((h, i) => {
      const sig = paySignatures[String(i)] ?? null;
      const bal = BigInt(h.balance);
      return {
        index: i,
        label: ctx.wallets.labelOf(h.wallet),
        wallet: h.wallet,
        tokenAccount: h.tokenAccount,
        balance: h.balance,
        /** 보유 비율(소수 6자리 문자열, 표시용 — 지급액 계산은 체인이 정수로 한다) */
        share: supply > 0n ? (Number((bal * 1_000_000_000n) / supply) / 1e9).toFixed(6) : '0',
        amount: h.amount,
        paid: h.paid,
        payoutTokenAccount: sec.ata(payoutMint, new PublicKey(h.wallet)).toBase58(),
        signature: sig,
        explorerUrl: sig ? explorerTx(sig) : null,
      };
    }),
    check: {
      /** 스냅샷 잔고 합 = 공급량(체인이 봉인 조건으로 강제) */
      balancesEqualSupply: balances === supply,
      /** 배정 합 + 단수 = 정산액 */
      allocatedPlusDustEqualsTotal: allocated + BigInt(rec.dust) === total,
      /** 지급 합 = 배정 합(모두 지급했을 때) */
      paidEqualsAllocated: BigInt(rec.paidAmount) === allocated,
    },
    slots: { created: rec.createdSlot, sealed: rec.sealedSlot || null, closed: rec.closedSlot || null },
  };
}

// ── 소각 ──────────────────────────────────────────────────

/**
 * POST /v1/burns — PermanentDelegate(authority)가 보유자 서명 없이 소각. Hook 을 거치지 않는다(소각은 전송이 아니다).
 *   본문에 burns 가 없으면 모든 보유자의 잔고 전부(공급량 0 이 목표), 있으면 그 지갑 · 수량만.
 * 동결된 계정(KYC 철회 + 동결)은 같은 트랜잭션에서 동결 해제 → 소각 → 다시 동결한다(Token-2022 는 동결 계정의 소각을 거부).
 */
export async function burn(ctx: Ctx, body: Body): Promise<OpResult> {
  const { mint, decimals } = await requireMint(ctx.conn, body.mint);
  const A = ctx.wallets.authority.publicKey;
  const partial = body.burns;
  if (!ctx.op.context.burnPlan) {
    const info = await readMint(ctx.conn, mint);
    if (!info.ok) throw new GatewayError(404, 'MINT_NOT_FOUND', `mint 를 읽지 못함: ${mint.toBase58()}`);
    let plan: { wallet: string; tokenAccount: string; amount: string }[];
    if (partial !== undefined) {
      if (!Array.isArray(partial) || partial.length === 0 || partial.length > MAX_HOLDERS) bad('burns', `burns 는 [{ wallet, amount }] 1~${MAX_HOLDERS}개`);
      const seen = new Set<string>();
      plan = (partial as unknown[]).map((p, i) => {
        if (!p || typeof p !== 'object') bad(`burns[${i}]`, 'burns 항목은 { wallet, amount }');
        const w = resolveWallet(ctx.wallets, (p as Body).wallet, `burns[${i}].wallet`);
        const amount = u64(p as Body, 'amount')!;
        if (seen.has(w.pubkey.toBase58())) bad(`burns[${i}].wallet`, '같은 지갑이 두 번');
        seen.add(w.pubkey.toBase58());
        return { wallet: w.pubkey.toBase58(), tokenAccount: sec.ata(mint, w.pubkey).toBase58(), amount: amount.toString() };
      });
      const { views } = await readTokenAccounts(ctx.conn, plan.map((p) => new PublicKey(p.tokenAccount)));
      views.forEach((v, i) => {
        if (!v.exists) throw new GatewayError(409, 'NO_TOKEN_ACCOUNT', `토큰 계정이 없는 지갑: ${plan[i].wallet}`, { wallet: plan[i].wallet });
      });
    } else {
      plan = (await discoverHoldings(ctx, mint)).map((h) => ({ wallet: h.wallet, tokenAccount: h.tokenAccount, amount: h.balance.toString() }));
    }
    ctx.op.context.burnPlan = JSON.stringify(plan);
    ctx.op.context.burnScope = partial !== undefined ? 'partial' : 'all';
    ctx.op.context.supplyBefore = info.info.supply;
    ctx.store.noteWallets(mint.toBase58(), plan.map((p) => p.wallet));
  }
  const plan = JSON.parse(ctx.op.context.burnPlan) as { wallet: string; tokenAccount: string; amount: string }[];
  const scope = ctx.op.context.burnScope;
  const txs: TxResult[] = [];
  const thawedAt: Record<string, boolean> = ctx.op.context.burnThawed ? JSON.parse(ctx.op.context.burnThawed) : {};

  for (let i = 0, n = 1; i < plan.length; i += BURN_BATCH, n++) {
    const batch = plan.slice(i, i + BURN_BATCH);
    txs.push(await ctx.runner.step(ctx.op, `burn-${n}`, async () => {
      const { views } = await readTokenAccounts(ctx.conn, batch.map((p) => new PublicKey(p.tokenAccount)));
      const ixs: TransactionInstruction[] = [];
      batch.forEach((p, k) => {
        const owner = new PublicKey(p.wallet);
        const frozen = views[k].state === 'frozen';
        thawedAt[p.wallet] = frozen;
        if (frozen) ixs.push(sec.thawIx(A, mint, owner));
        ixs.push(sec.burnByDelegateIx(A, mint, owner, BigInt(p.amount), decimals));
        if (frozen) ixs.push(sec.freezeIx(A, mint, owner));
      });
      ctx.op.context.burnThawed = JSON.stringify(thawedAt);
      return { ixs, skipPreflight: false };
    }, ctx.waitFor));
    if (!txs[txs.length - 1].ok) break;
  }

  const after = await readMint(ctx.conn, mint);
  const supplyAfter = after.ok ? after.info.supply : null;
  const burned = plan.reduce((s, p) => s + BigInt(p.amount), 0n);
  const ok = txs.every((t) => t.ok);
  const res = respond('burn', txs, 'burn-1', {
    burn: {
      mint: mint.toBase58(),
      explorerUrl: explorerAddress(mint),
      scope,
      holders: plan.map((p, i) => {
        const sig = sigOf(ctx.op, `burn-${Math.floor(i / BURN_BATCH) + 1}`);
        return {
          label: ctx.wallets.labelOf(p.wallet), wallet: p.wallet, tokenAccount: p.tokenAccount, amount: p.amount,
          refrozen: !!thawedAt[p.wallet], signature: sig, explorerUrl: sig ? explorerTx(sig) : null,
        };
      }),
      totalBurned: ok ? burned.toString() : '0',
      supplyBefore: ctx.op.context.supplyBefore,
      supplyAfter,
      /** scope all: 공급량이 0 이 됐는가. partial: 모든 소각 트랜잭션이 성공했는가 */
      complete: ok && (scope === 'all' ? supplyAfter === '0' : true),
      alreadyEmpty: plan.length === 0,
    },
  });
  return res;
}
