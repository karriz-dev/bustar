// 분배용 가상 원화 토큰(vKRW) mint 를 한 번 만든다 + treasury 의 vKRW 토큰 계정. 이미 있으면 아무것도 보내지 않는다.
//
//   BUSTAR_CLUSTER=devnet node scripts/setup-payout-token.ts      → gateway/payout-token.json 의 devnet 값
//   BUSTAR_CLUSTER=localnet node scripts/setup-payout-token.ts    → target/payout-token-localnet.json(출력: mint)
//
// mint 키쌍은 생성 트랜잭션에만 쓰고 버린다(모든 권한이 authority). 개인키는 출력하지 않는다.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { Keypair, PublicKey } from '@solana/web3.js';
import { CLUSTER, assertCluster, connect, explorerAddress, loadKeypair, nowKst } from './lib/env.ts';
import { PAYOUT_SPEC, createPayoutMintIxs } from './lib/payout.ts';
import { ata, createAtaIx, describeMint } from './lib/security.ts';
import { send } from './lib/tx.ts';

const conn = connect();
await assertCluster(conn);
const authority = loadKeypair('authority');
const treasury = loadKeypair('treasury');

const file = CLUSTER === 'devnet'
  ? new URL('../gateway/payout-token.json', import.meta.url).pathname
  : new URL('../target/payout-token-localnet.json', import.meta.url).pathname;
const all = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) as Record<string, Record<string, unknown>> : {};
const have = all[CLUSTER]?.mint as string | undefined;

let mint: PublicKey;
const sigs: Record<string, string | null> = {};
if (have && (await conn.getAccountInfo(new PublicKey(have)))) {
  mint = new PublicKey(have);
  console.log(`이미 있음: ${mint.toBase58()}`);
} else {
  const kp = Keypair.generate();
  mint = kp.publicKey;
  const r = await send(conn, 'payout-mint-create', await createPayoutMintIxs(conn, authority.publicKey, mint), authority, [kp]);
  if (!r.ok) throw new Error(`vKRW mint 생성 실패: ${r.error?.code} ${r.error?.reason} sig=${r.signature}`);
  sigs.mintCreate = r.signature;
  console.log(`vKRW mint ${mint.toBase58()} sig=${r.signature}`);
}

if (!(await conn.getAccountInfo(ata(mint, treasury.publicKey)))) {
  const r = await send(conn, 'treasury-ata', [createAtaIx(authority.publicKey, mint, treasury.publicKey)], authority, []);
  if (!r.ok) throw new Error(`treasury 토큰 계정 생성 실패: ${r.error?.code} sig=${r.signature}`);
  sigs.treasuryAccount = r.signature;
  console.log(`treasury vKRW 계정 ${ata(mint, treasury.publicKey).toBase58()} sig=${r.signature}`);
}

const d = await describeMint(conn, mint);
const ext = d.extensions.map((e) => e.extension);
const prev = all[CLUSTER] ?? {};
all[CLUSTER] = {
  ...prev,
  mint: mint.toBase58(),
  symbol: PAYOUT_SPEC.symbol,
  name: PAYOUT_SPEC.name,
  decimals: d.decimals,
  mintAuthority: d.mintAuthority,
  freezeAuthority: d.freezeAuthority,
  extensions: ext,
  treasury: treasury.publicKey.toBase58(),
  treasuryTokenAccount: ata(mint, treasury.publicKey).toBase58(),
  explorerUrl: explorerAddress(mint),
  notice: '가상 토큰 — 실제 원화 아님 · 가치 없음 · devnet 시연용',
  createdAt: (prev.createdAt as string | undefined) ?? nowKst(),
  signatures: { ...(prev.signatures as Record<string, string> | undefined), ...Object.fromEntries(Object.entries(sigs).filter(([, v]) => v)) },
};
mkdirSync(new URL('.', `file://${file}`).pathname, { recursive: true });
writeFileSync(file, JSON.stringify(all, null, 2) + '\n');
console.log(`decimals=${d.decimals} supply=${d.supply} mintAuthority=${d.mintAuthority} freezeAuthority=${d.freezeAuthority} ext=${ext.join(',')}`);
console.log(`file: ${file}`);
console.log(`PAYOUT_MINT=${mint.toBase58()}`);
