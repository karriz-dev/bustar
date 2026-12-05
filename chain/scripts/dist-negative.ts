// bustar_distribution 프로그램이 스스로 강제하는 규칙을 게이트웨이 없이 직접 확인한다(거부도 체인에 남긴다).
//
//   BUSTAR_CLUSTER=localnet BUSTAR_PAYOUT_MINT=<로컬 vKRW> node scripts/dist-negative.ts
//   BUSTAR_CLUSTER=devnet node scripts/dist-negative.ts           (gateway/payout-token.json 의 vKRW)
//
// 시험용 종목은 확장 없는 Token-2022 mint(동결 권한 = authority, 공급 100 = issuer 70 · investor-a 30) — 분배 프로그램은
// 공급량 · 잔고 · 동결 권한자만 읽으므로 Hook 종목이 아니어도 규칙 시험에는 같다. 기록: devnet → chain/records/.
import { mkdirSync, writeFileSync } from 'node:fs';
import {
  TOKEN_2022_PROGRAM_ID, createInitializeMint2Instruction, createMintToCheckedInstruction, getMintLen,
} from '@solana/spl-token';
import { Keypair, PublicKey, SystemProgram, type TransactionInstruction } from '@solana/web3.js';
import { DistributionClient, distributionPda } from './lib/distribution.ts';
import { CLUSTER, assertCluster, connect, loadKeypair, nowKst } from './lib/env.ts';
import { configuredPayoutMint, payoutMintToIx } from './lib/payout.ts';
import { ata, createAtaIx } from './lib/security.ts';
import { type TxRecord, send, sleep } from './lib/tx.ts';

const conn = connect();
await assertCluster(conn);
const dist = new DistributionClient(conn);
const A = loadKeypair('authority');
const T = loadKeypair('treasury');
const issuer = loadKeypair('issuer');
const invA = loadKeypair('investor-a');
const invX = loadKeypair('investor-x');
const payoutCfg = configuredPayoutMint(CLUSTER);
if (!payoutCfg) throw new Error('가상 원화 mint 가 없음 — setup-payout-token.ts 먼저');
const P = payoutCfg.mint;
const GAP = CLUSTER === 'devnet' ? 1500 : 0;

type Rec = { id: string; what: string; expect: string; matched: boolean; tx: TxRecord };
const recs: Rec[] = [];
async function tx(id: string, what: string, ixs: TransactionInstruction[], signers: Keypair[], expect: 'ok' | string) {
  if (GAP) await sleep(GAP);
  const r = await send(conn, id, ixs, A, signers, { allowFailure: expect !== 'ok' });
  const code = r.logs.map((l) => /Error Code: (\w+)/.exec(l)?.[1]).find(Boolean) ?? null;
  const matched = expect === 'ok' ? r.ok : (!r.ok && code === expect && !!r.signature);
  recs.push({ id, what, expect, matched, tx: r });
  console.log(`[${matched ? 'PASS' : 'MISMATCH'}] ${id} — ok=${r.ok} code=${code ?? '-'} ${r.signature ?? ''}`);
  if (!matched && r.error) console.log(`         ${r.error.code}: ${r.error.reason}`);
  return r;
}
const rnd = () => BigInt(`0x${Buffer.from(Keypair.generate().publicKey.toBytes().subarray(0, 8)).toString('hex')}`);

// 시험 종목: 공급 100 (issuer 70 · investor-a 30)
const mintKp = Keypair.generate();
const S = mintKp.publicKey;
const len = getMintLen([]);
await tx('setup-mint', '시험 종목 mint(확장 없음, 동결 권한 = authority)', [
  SystemProgram.createAccount({ fromPubkey: A.publicKey, newAccountPubkey: S, space: len, lamports: await conn.getMinimumBalanceForRentExemption(len), programId: TOKEN_2022_PROGRAM_ID }),
  createInitializeMint2Instruction(S, 0, A.publicKey, A.publicKey, TOKEN_2022_PROGRAM_ID),
], [mintKp], 'ok');
const mintTo = (w: PublicKey, n: bigint) => createMintToCheckedInstruction(S, ata(S, w), A.publicKey, n, 0, [], TOKEN_2022_PROGRAM_ID);
await tx('setup-holders', 'issuer 70 · investor-a 30 발행 + vKRW 5,000 → treasury', [
  createAtaIx(A.publicKey, S, issuer.publicKey), createAtaIx(A.publicKey, S, invA.publicKey),
  mintTo(issuer.publicKey, 70n), mintTo(invA.publicKey, 30n),
  createAtaIx(A.publicKey, P, T.publicKey), payoutMintToIx(A.publicKey, P, T.publicKey, 5000n, 0),
  createAtaIx(A.publicKey, P, issuer.publicKey), createAtaIx(A.publicKey, P, invA.publicKey),
], [], 'ok');

const src = ata(P, T.publicKey);
const open = (authority: PublicKey, id: bigint, total: bigint, max: number) =>
  dist.open({ authority, funder: T.publicKey, securityMint: S, payoutMint: P, source: src, id, totalAmount: total, maxHolders: max });
const holdersOf = (...w: PublicKey[]) => w.map((x) => ata(S, x));

// a) 권한자 아닌 서명으로 열기 → Unauthorized
{
  const id = rnd();
  await tx('open-unauthorized', 'investor-x 가 분배를 열려 함(종목 동결 권한자 아님)', [await open(invX.publicKey, id, 100n, 2)], [T, invX], 'Unauthorized');
}
// b) 같은 보유자 두 번 → DuplicateHolder (열기와 한 트랜잭션이라 열기도 취소)
{
  const id = rnd();
  const d = distributionPda(S, id);
  await tx('snapshot-duplicate', '스냅샷에 issuer 계정을 두 번', [
    await open(A.publicKey, id, 100n, 2), await dist.snapshot(A.publicKey, d, S, holdersOf(issuer.publicKey, issuer.publicKey)),
  ], [T], 'DuplicateHolder');
}
// c) 봉인 전 지급 → NotSealed, 그 뒤 취소(지급 0건) → 전액 환급
{
  const id = rnd();
  const d = distributionPda(S, id);
  await tx('open-partial', '열기 + issuer 만 스냅샷(70/100 — 봉인 안 됨)', [
    await open(A.publicKey, id, 1000n, 2), await dist.snapshot(A.publicKey, d, S, holdersOf(issuer.publicKey)),
  ], [T], 'ok');
  await tx('pay-before-seal', '봉인 전 지급', [await dist.pay(A.publicKey, d, P, ata(P, issuer.publicKey), 0)], [], 'NotSealed');
  await tx('cancel-refund', '지급 0건 상태에서 닫기 = 취소(1,000 전액 환급)', [await dist.close(A.publicKey, d, P, src)], [], 'ok');
  const rec = await dist.fetch(d);
  const ok = rec?.status === 'cancelled' && rec.refunded === '1000';
  recs.push({ id: 'cancel-state', what: '취소 기록: status cancelled · refunded 1000', expect: 'state', matched: ok, tx: { label: 'read', ok, signature: null, explorerUrl: null, commitment: null, slot: null, error: null, logs: [], at: nowKst() } });
  console.log(`[${ok ? 'PASS' : 'MISMATCH'}] cancel-state — ${rec?.status} refunded=${rec?.refunded}`);
}
// d) 정상 + 거부들: 받는 계정 틀림 · 두 번 지급 · 다 주기 전 닫기 · 봉인 뒤 스냅샷. 1,001 ÷ 100 → 700 · 300, 단수 1.
{
  const id = rnd();
  const d = distributionPda(S, id);
  await tx('open-sealed', '열기 + 스냅샷(issuer · investor-a = 100/100 → 봉인, 700 · 300 · 단수 1)', [
    await open(A.publicKey, id, 1001n, 2), await dist.snapshot(A.publicKey, d, S, holdersOf(issuer.publicKey, invA.publicKey)),
  ], [T], 'ok');
  await tx('snapshot-after-seal', '봉인 뒤 스냅샷 다시', [await dist.snapshot(A.publicKey, d, S, holdersOf(invA.publicKey))], [], 'NotOpen');
  await tx('pay-wrong-recipient', 'issuer 몫을 investor-a 계정으로', [await dist.pay(A.publicKey, d, P, ata(P, invA.publicKey), 0)], [], 'WrongRecipient');
  await tx('pay-0', 'issuer 에게 700', [await dist.pay(A.publicKey, d, P, ata(P, issuer.publicKey), 0)], [], 'ok');
  await tx('pay-0-again', 'issuer 에게 다시', [await dist.pay(A.publicKey, d, P, ata(P, issuer.publicKey), 0)], [], 'AlreadyPaid');
  await tx('close-early', '다 주기 전 닫기', [await dist.close(A.publicKey, d, P, src)], [], 'CannotClose');
  await tx('pay-1', 'investor-a 에게 300', [await dist.pay(A.publicKey, d, P, ata(P, invA.publicKey), 1)], [], 'ok');
  await tx('close', '닫기(단수 1 환급)', [await dist.close(A.publicKey, d, P, src)], [], 'ok');
  const rec = await dist.fetch(d);
  const ok = rec?.status === 'closed' && rec.paidAmount === '1000' && rec.dust === '1' && rec.refunded === '1'
    && rec.holders.map((h) => h.amount).join(',') === '700,300';
  recs.push({ id: 'closed-state', what: '기록: 700 · 300, 지급 1,000, 단수 1 환급', expect: 'state', matched: ok, tx: { label: 'read', ok, signature: null, explorerUrl: null, commitment: null, slot: null, error: null, logs: [], at: nowKst() } });
  console.log(`[${ok ? 'PASS' : 'MISMATCH'}] closed-state — ${JSON.stringify(rec && { status: rec.status, paid: rec.paidAmount, dust: rec.dust, refunded: rec.refunded, amounts: rec.holders.map((h) => h.amount) })}`);
}
// e) 연 뒤 공급량이 늘어 잔고 합이 기록한 공급량을 넘음 → SnapshotExceedsSupply, 그 뒤 취소
{
  const id = rnd();
  const d = distributionPda(S, id);
  await tx('open-empty', '열기(스냅샷 없음, 공급 100 기록)', [await open(A.publicKey, id, 100n, 2)], [T], 'ok');
  await tx('mint-more', 'issuer 에게 1주 더 발행(공급 101)', [mintTo(issuer.publicKey, 1n)], [], 'ok');
  await tx('snapshot-exceeds', '스냅샷 issuer 71 + investor-a 30 = 101 > 100', [await dist.snapshot(A.publicKey, d, S, holdersOf(issuer.publicKey, invA.publicKey))], [], 'SnapshotExceedsSupply');
  await tx('cancel-2', '취소(환급)', [await dist.close(A.publicKey, d, P, src)], [], 'ok');
}

const record = { task: 'T12-distribution-negative', cluster: CLUSTER, recordedAt: nowKst(), securityMint: S.toBase58(), payoutMint: P.toBase58(), steps: recs };
const dir = CLUSTER === 'devnet' ? new URL('../records/', import.meta.url).pathname : new URL('../target/records/', import.meta.url).pathname;
mkdirSync(dir, { recursive: true });
const file = `${dir}${CLUSTER}-dist-negative-${record.recordedAt.replace(/[:+]/g, '').slice(0, 15)}.json`;
writeFileSync(file, JSON.stringify(record, null, 2) + '\n');
const bad = recs.filter((r) => !r.matched);
console.log(`record: ${file}`);
console.log(bad.length === 0 ? `ALL ${recs.length} MATCHED` : `MISMATCH: ${bad.map((r) => r.id).join(', ')}`);
process.exit(bad.length === 0 ? 0 : 1);
