// 읽기 전용 — 종목 mint 의 공급량 · 권한 · 확장과 데모 지갑의 보유 · 동결 · 화이트리스트 상태를 RPC 로 읽는다.
//   BUSTAR_CLUSTER=devnet node scripts/inspect-mint.ts <mint 주소>
// 키 파일은 공개키를 얻는 데만 쓴다(서명하지 않음, 비밀키를 출력하지 않음).
import { PublicKey } from '@solana/web3.js';
import { CLUSTER, assertCluster, connect, explorerAddress, loadKeypair } from './lib/env.ts';
import { HOOK_PROGRAM_ID, HookClient, metaListPda } from './lib/hook.ts';
import { ata, describeMint, tokenBalance } from './lib/security.ts';

const arg = process.argv[2];
if (!arg) throw new Error('사용법: node scripts/inspect-mint.ts <mint 주소>');
const mint = new PublicKey(arg);
const conn = connect();
const genesis = await assertCluster(conn);
const hook = new HookClient(conn);

const state = await describeMint(conn, mint);
const holders: Record<string, unknown> = {};
for (const name of ['issuer', 'investor-a', 'investor-b', 'investor-x', 'treasury']) {
  const wallet = loadKeypair(name).publicKey;
  const bal = await tokenBalance(conn, mint, wallet);
  const entry = await hook.fetchEntry(mint, wallet);
  holders[name] = {
    wallet: wallet.toBase58(),
    tokenAccount: ata(mint, wallet).toBase58(),
    balance: bal?.amount ?? null,
    accountState: bal?.state ?? null,
    whitelist: entry ? { maxBalance: entry.maxBalance.toString(), restricted: entry.restricted } : null,
  };
}
console.log(JSON.stringify({
  cluster: CLUSTER, genesis, mint: mint.toBase58(), explorer: explorerAddress(mint),
  hookProgram: HOOK_PROGRAM_ID.toBase58(), extraAccountMetaList: metaListPda(mint).toBase58(),
  ...state, holders,
}, null, 2));
