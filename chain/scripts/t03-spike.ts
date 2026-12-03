// T03 스파이크 — Token-2022 종목 mint(확장 4개) + Transfer Hook 화이트리스트를 끝까지 돌려 본다.
//
//   BUSTAR_CLUSTER=localnet node scripts/t03-spike.ts   # 로컬 validator(에어드롭으로 충전)
//   BUSTAR_CLUSTER=devnet   node scripts/t03-spike.ts   # devnet(지갑은 사용자 · authority 가 충전)
//
// 단계마다 기대(성공 · 실패와 실패 사유)를 적고, 체인이 돌려준 결과를 그대로 기록한다.
// 기대와 다르면 끝에 MISMATCH 로 표시하고 종료 코드 1. 기록은 devnet → chain/records/, localnet → target/records/.
import { mkdirSync, writeFileSync } from 'node:fs';
import { Keypair, LAMPORTS_PER_SOL, PublicKey, TransactionInstruction } from '@solana/web3.js';
import { CLUSTER, RPC_URL, assertCluster, connect, explorerAddress, loadKeypair, nowKst } from './lib/env.ts';
import { HOOK_PROGRAM_ID, HookClient, configPda, entryPda, keypairPubkeys, metaListPda } from './lib/hook.ts';
import * as sec from './lib/security.ts';
import { send, sleep, type TxRecord } from './lib/tx.ts';

const STEP_DELAY_MS = Number(process.env.BUSTAR_STEP_DELAY_MS ?? '1500');

const conn = connect();
const genesis = await assertCluster(conn);
const hook = new HookClient(conn);

const authority = loadKeypair('authority');
const issuer = loadKeypair('issuer');
const investorA = loadKeypair('investor-a');
const investorB = loadKeypair('investor-b');
const investorX = loadKeypair('investor-x');
const A = authority.publicKey;
const wallets = { authority, issuer, 'investor-a': investorA, 'investor-b': investorB, 'investor-x': investorX };

console.log(`cluster=${CLUSTER} rpc=${RPC_URL} genesis=${genesis}`);
console.log(`hook program=${HOOK_PROGRAM_ID.toBase58()}`);

if (CLUSTER === 'localnet') {
  for (const [name, kp] of Object.entries(wallets)) {
    const sol = name === 'authority' ? 50 : 1;
    const sig = await conn.requestAirdrop(kp.publicKey, sol * LAMPORTS_PER_SOL);
    await conn.confirmTransaction(sig, 'confirmed');
  }
}

const prog = await conn.getAccountInfo(HOOK_PROGRAM_ID);
if (!prog?.executable) throw new Error(`Hook 프로그램이 배포되어 있지 않음: ${HOOK_PROGRAM_ID.toBase58()}`);

const startLamports = await conn.getBalance(A, 'confirmed');

type Step = {
  id: string; what: string; expect: 'ok' | 'fail'; expectCode?: string; matched: boolean; tx: TxRecord;
};
const steps: Step[] = [];

async function step(
  id: string, what: string, expect: 'ok' | 'fail', expectCode: string | undefined,
  ixs: TransactionInstruction[] | Promise<TransactionInstruction[]>, signers: Keypair[] = [],
  feePayer: Keypair = authority,
): Promise<Step> {
  if (CLUSTER === 'devnet') await sleep(STEP_DELAY_MS);
  const tx = await send(conn, id, await ixs, feePayer, signers, { allowFailure: expect === 'fail' });
  const matched = expect === 'ok' ? tx.ok : !tx.ok && !!tx.signature && (!expectCode || tx.error?.code === expectCode);
  const s: Step = { id, what, expect, expectCode, matched, tx };
  steps.push(s);
  const mark = matched ? 'PASS' : 'MISMATCH';
  console.log(`[${mark}] ${id} — 기대 ${expect}${expectCode ? `(${expectCode})` : ''} / 실제 ${tx.ok ? 'ok' : `fail(${tx.error?.code})`} ${tx.signature ?? '(서명 없음)'}`);
  if (!tx.ok) console.log(`         사유: ${tx.error?.reason}`);
  if (!matched && expect === 'ok') {
    console.log(tx.logs.join('\n'));
    throw new Error(`준비 단계 실패: ${id}`);
  }
  return s;
}

let aborted: string | null = null;
let mint = PublicKey.default;
try {
  // 0. Config(처음 한 번 — 업그레이드 권한자만)
  const cfg = await hook.fetchConfig();
  if (!cfg) {
    await step('hook-config', 'Hook Config 생성(업그레이드 권한자 확인)', 'ok', undefined, [await hook.initializeConfig(A)]);
  } else if (!cfg.authority.equals(A)) {
    throw new Error(`Config 권한자가 authority 가 아님: ${cfg.authority.toBase58()}`);
  } else {
    console.log(`hook config 있음 authority=${cfg.authority.toBase58()}`);
  }

  // 1. 종목 mint — 확장 4개 + 메타데이터(공시 링크)
  const mintKp = Keypair.generate(); // mint 키쌍은 생성에만 쓰고 버린다(모든 권한은 authority).
  mint = mintKp.publicKey;
  const DECIMALS = 0;
  const SUPPLY = 40_000n;
  const spec: sec.SecuritySpec = {
    name: 'WAVE-27 광안리 썸머 웨이브 페스티벌',
    symbol: 'WAVE-27',
    uri: process.env.BUSTAR_DISCLOSURE_URL ?? 'https://bustar.carl-lee.dev/disclosures/WAVE-27',
    additional: [
      ['disclosure', process.env.BUSTAR_DISCLOSURE_URL ?? 'https://bustar.carl-lee.dev/disclosures/WAVE-27'],
      ['notice', '가상 데이터 · 모의 연동 · 원금 비보장 (devnet 시연)'],
      ['unit', '1 token = 1주 = 10,000원'],
    ],
    decimals: DECIMALS,
  };
  const m = await sec.createSecurityMintIxs(conn, hook, A, mint, spec);
  console.log(`mint=${mint.toBase58()} mintLen=${m.mintLen} totalLen=${m.totalLen}`);
  await step('mint-create', 'mint 생성: TransferHook · DefaultAccountState(Frozen) · MetadataPointer · PermanentDelegate + TokenMetadata', 'ok', undefined, m.create, [mintKp]);
  await step('mint-finish', '메타데이터 추가 필드(공시 링크 · 가상 표시) + Hook ExtraAccountMetaList', 'ok', undefined, m.finish);

  // 2. 발행인 KYC(동결 해제 + 화이트리스트) → 40,000 발행
  const P = (k: Keypair) => k.publicKey;
  await step('kyc-issuer', 'issuer KYC 승인(토큰 계정 · 동결 해제 · 화이트리스트 한 트랜잭션)', 'ok', undefined, sec.kycApproveIxs(hook, A, mint, P(issuer)));
  await step('mint-to-issuer', `issuer 에게 ${SUPPLY} 발행`, 'ok', undefined, [sec.mintToIx(A, mint, P(issuer), SUPPLY, DECIMALS)]);

  // 3. 인가 전송: issuer → investor-a (KYC 완료)
  await step('kyc-investor-a', 'investor-a KYC 승인', 'ok', undefined, sec.kycApproveIxs(hook, A, mint, P(investorA)));
  await step('transfer-authorized', '인가 전송 issuer → investor-a 100주', 'ok', undefined,
    [await sec.transferIx(conn, mint, P(issuer), P(investorA), 100n, DECIMALS)], [issuer]);

  // 4. 비인가 전송: issuer → investor-x — 동결은 풀었지만 화이트리스트에 없는 지갑 → Hook 거부
  await step('open-investor-x-thaw-only', 'investor-x 토큰 계정 생성 + 동결만 해제(화이트리스트 미등록)', 'ok', undefined,
    [sec.createAtaIx(A, mint, P(investorX)), sec.thawIx(A, mint, P(investorX))]);
  await step('transfer-unauthorized', '비인가 전송 issuer → investor-x 10주 (Hook 거부 기대)', 'fail', 'RECIPIENT_NOT_WHITELISTED',
    [await sec.transferIx(conn, mint, P(issuer), P(investorX), 10n, DECIMALS)], [issuer]);

  // 5. Default Frozen: KYC 전 받기 실패 → 승인 뒤 성공 (investor-b)
  await step('open-investor-b', 'investor-b 토큰 계정만 생성(기본 동결 상태)', 'ok', undefined, [sec.createAtaIx(A, mint, P(investorB))]);
  await step('transfer-before-kyc', 'KYC 전 issuer → investor-b 50주 (동결 계정 — Token-2022 거부 기대)', 'fail', 'ACCOUNT_FROZEN',
    [await sec.transferIx(conn, mint, P(issuer), P(investorB), 50n, DECIMALS)], [issuer]);
  await step('kyc-investor-b', 'investor-b KYC 승인', 'ok', undefined, sec.kycApproveIxs(hook, A, mint, P(investorB)));
  await step('transfer-after-kyc', 'KYC 뒤 issuer → investor-b 50주', 'ok', undefined,
    [await sec.transferIx(conn, mint, P(issuer), P(investorB), 50n, DECIMALS)], [issuer]);

  // 6. 수신자 한도(토큰 수량): investor-b 한도 100 → 60주 더 받으면 110 > 100 → 거부
  await step('limit-set-b', 'investor-b 수신 한도 100주', 'ok', undefined, [await hook.setLimit(A, mint, P(investorB), 100n)]);
  await step('transfer-over-limit', 'issuer → investor-b 60주 (전송 뒤 110 > 한도 100 — Hook 거부 기대)', 'fail', 'RECIPIENT_LIMIT_EXCEEDED',
    [await sec.transferIx(conn, mint, P(issuer), P(investorB), 60n, DECIMALS)], [issuer]);
  await step('limit-clear-b', 'investor-b 한도 해제(0)', 'ok', undefined, [await hook.setLimit(A, mint, P(investorB), 0n)]);

  // 7. 처분제한: investor-a 처분제한 → 내보내기 거부 → 해제
  await step('restrict-a', 'investor-a 처분제한 켜기', 'ok', undefined, [await hook.setRestriction(A, mint, P(investorA), true)]);
  await step('transfer-restricted', 'investor-a → investor-b 10주 (처분제한 — Hook 거부 기대)', 'fail', 'SENDER_RESTRICTED',
    [await sec.transferIx(conn, mint, P(investorA), P(investorB), 10n, DECIMALS)], [investorA]);
  await step('unrestrict-a', 'investor-a 처분제한 끄기', 'ok', undefined, [await hook.setRestriction(A, mint, P(investorA), false)]);

  // 8. 송신자 화이트리스트: investor-a 를 빼면(KYC 철회) 보유분을 내보낼 수 없다 → 다시 등록
  await step('revoke-a', 'investor-a 화이트리스트 제거', 'ok', undefined, [await hook.removeFromWhitelist(A, mint, P(investorA))]);
  await step('transfer-sender-not-whitelisted', 'investor-a → investor-b 10주 (송신자 미등록 — Hook 거부 기대)', 'fail', 'SENDER_NOT_WHITELISTED',
    [await sec.transferIx(conn, mint, P(investorA), P(investorB), 10n, DECIMALS)], [investorA]);
  await step('readd-a', 'investor-a 화이트리스트 재등록', 'ok', undefined, [await hook.addToWhitelist(A, mint, P(investorA), 0n)]);

  // 9. 권한자 밖에서 화이트리스트 관리 시도 → 거부
  await step('whitelist-by-non-authority', 'investor-x 가 자기 자신을 화이트리스트에 넣으려 함 (Unauthorized 기대)', 'fail', 'Unauthorized',
    [await hook.addToWhitelist(P(investorX), mint, P(investorX), 0n)], [investorX], investorX);

  // 10. Token-2022 를 거치지 않고 Execute 를 직접 불러 검사를 흉내 내기 → 거부
  await step('direct-execute', 'Hook Execute 직접 호출 (NotTransferring 기대)', 'fail', 'NotTransferring',
    [await hook.directExecute(sec.ata(mint, P(issuer)), mint, sec.ata(mint, P(investorX)), P(issuer), P(issuer), P(investorX), 1n)]);

  // 11. PermanentDelegate 소각: authority 가 investor-a 의 서명 없이 1주 소각
  await step('burn-by-permanent-delegate', 'PermanentDelegate(authority)가 investor-a 보유분 1주 소각(보유자 서명 없음)', 'ok', undefined,
    [sec.burnByDelegateIx(A, mint, P(investorA), 1n, DECIMALS)]);
} catch (e) {
  aborted = e instanceof Error ? e.message : JSON.stringify(e);
  console.error(`중단: ${aborted}`);
}

// 결과 — RPC 로 다시 읽은 값
const mintState = mint.equals(PublicKey.default) ? null : await sec.describeMint(conn, mint);
const holders: Record<string, unknown> = {};
for (const [name, kp] of Object.entries(wallets)) {
  if (name === 'authority') continue;
  const bal = await sec.tokenBalance(conn, mint, kp.publicKey);
  const entry = await hook.fetchEntry(mint, kp.publicKey);
  holders[name] = {
    wallet: kp.publicKey.toBase58(),
    tokenAccount: sec.ata(mint, kp.publicKey).toBase58(),
    balance: bal?.amount ?? null,
    accountState: bal?.state ?? null,
    whitelist: entry ? { maxBalance: entry.maxBalance.toString(), restricted: entry.restricted } : null,
  };
}
const endLamports = await conn.getBalance(A, 'confirmed');

const record = {
  task: 'T03',
  cluster: CLUSTER,
  rpc: CLUSTER === 'devnet' ? RPC_URL : 'localnet',
  genesis,
  recordedAt: nowKst(),
  aborted,
  hookProgram: HOOK_PROGRAM_ID.toBase58(),
  hookConfig: configPda().toBase58(),
  mint: mint.toBase58(),
  mintExplorer: explorerAddress(mint),
  extraAccountMetaList: metaListPda(mint).toBase58(),
  whitelistEntries: Object.fromEntries(Object.entries(wallets).filter(([n]) => n !== 'authority')
    .map(([n, kp]) => [n, entryPda(mint, kp.publicKey).toBase58()])),
  wallets: keypairPubkeys(wallets),
  mintState,
  holders,
  authorityLamports: { start: startLamports, end: endLamports, spent: startLamports - endLamports },
  steps: steps.map((s) => ({
    id: s.id, what: s.what, expect: s.expect, expectCode: s.expectCode ?? null, matched: s.matched, ...s.tx,
  })),
};

const dir = CLUSTER === 'devnet'
  ? new URL('../records/', import.meta.url).pathname
  : new URL('../target/records/', import.meta.url).pathname;
mkdirSync(dir, { recursive: true });
const file = `${dir}${CLUSTER}-t03-${record.recordedAt.replace(/[:+]/g, '').slice(0, 15)}.json`;
writeFileSync(file, JSON.stringify(record, null, 2) + '\n');

console.log('\n== mint ==');
console.log(JSON.stringify({ mint: record.mint, supply: mintState?.supply, decimals: mintState?.decimals,
  extensions: mintState?.extensions.map((e) => e.extension) }, null, 0));
console.log('== holders ==');
console.log(JSON.stringify(holders, null, 0));
console.log(`authority spent ${(startLamports - endLamports) / LAMPORTS_PER_SOL} SOL`);
console.log(`record: ${file}`);
const bad = steps.filter((s) => !s.matched);
if (aborted) console.log(`ABORTED after ${steps.length} steps: ${aborted}`);
console.log(bad.length === 0 ? `ALL ${steps.length} STEPS MATCHED` : `MISMATCH: ${bad.map((s) => s.id).join(', ')}`);
process.exit(bad.length === 0 && !aborted ? 0 : 1);
