// Hook Config 가 없으면 만든다(업그레이드 권한자 = authority 만 가능). 로컬 validator 준비용 — devnet 은 이미 있다.
//   BUSTAR_CLUSTER=localnet node scripts/hook-config.ts
import { assertCluster, connect, loadKeypair } from './lib/env.ts';
import { HookClient } from './lib/hook.ts';
import { send } from './lib/tx.ts';

const conn = connect();
await assertCluster(conn);
const hook = new HookClient(conn);
const authority = loadKeypair('authority');
const cfg = await hook.fetchConfig();
if (cfg) {
  console.log(`config 있음 authority=${cfg.authority.toBase58()}`);
} else {
  const r = await send(conn, 'hook-config', [await hook.initializeConfig(authority.publicKey)], authority, []);
  console.log(`config 생성 ok=${r.ok} ${r.signature} ${r.error ? `${r.error.code}: ${r.error.reason}` : ""}`);
  if (!r.ok) console.log(r.logs.join("\n"));
  if (!r.ok) process.exit(1);
}
