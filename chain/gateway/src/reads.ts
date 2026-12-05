// 읽기 — 상태 · 종목 · 공급량 · 보유자 · 트랜잭션 · 대체 기록. 모두 RPC confirmed 기준(탐색기와 같은 원천).
import { readFileSync } from 'node:fs';
import { type Connection, LAMPORTS_PER_SOL, PublicKey } from '@solana/web3.js';
import { CLUSTER, explorerAddress, explorerTx } from '../../scripts/lib/env.ts';
import { DIST_PROGRAM_ID, type DistributionClient, distProgramDataPda } from '../../scripts/lib/distribution.ts';
import { HOOK_PROGRAM_ID, type HookClient, configPda, programDataPda } from '../../scripts/lib/hook.ts';
import { configuredPayoutMint } from '../../scripts/lib/payout.ts';
import { ata } from '../../scripts/lib/security.ts';
import { classifyFailure, readMint, readTokenAccounts, readWhitelist } from './chain.ts';
import { VERSION, type Wallets, rpcLabel } from './config.ts';
import { distributionView } from './settle.ts';
import { GatewayError } from './runner.ts';
import type { SecurityRec, Store } from './store.ts';
import * as vault from './vault.ts';

const KNOWN_MINTS = new URL('../known-mints.json', import.meta.url).pathname;
const REPLAYS = new URL('../replays.json', import.meta.url).pathname;

export const startedAt = new Date().toISOString();

let statusCache: { at: number; body: Record<string, unknown> } | null = null;
let genesisCache: string | null = null;

/** GET /v1/status — 지갑 잔액 · 프로그램 · Config · RPC. 공용 RPC 를 아끼려고 10초 동안 같은 값을 돌려준다. */
export async function status(conn: Connection, hook: HookClient, wallets: Wallets, store: Store, queueDepth: () => number) {
  if (statusCache && Date.now() - statusCache.at < 10_000) {
    return { ...statusCache.body, cachedAt: new Date(statusCache.at).toISOString(), walletVault: walletVault(store), gateway: gatewayInfo(queueDepth) };
  }
  const t0 = Date.now();
  genesisCache ??= await conn.getGenesisHash();
  const labels = [...wallets.byLabel.keys()];
  const payoutCfg = configuredPayoutMint(CLUSTER);
  const treasuryKp = wallets.byLabel.get('treasury');
  const keys = [...labels.map((l) => wallets.byLabel.get(l)!.publicKey), HOOK_PROGRAM_ID, configPda(), programDataPda(),
    DIST_PROGRAM_ID, distProgramDataPda()];
  const [slot, infos] = await Promise.all([conn.getSlot('confirmed'), conn.getMultipleAccountsInfo(keys, 'confirmed')]);
  const latencyMs = Date.now() - t0;
  const prog = infos[labels.length];
  const cfg = infos[labels.length + 1];
  const pd = infos[labels.length + 2];
  let configAuthority: string | null = null;
  if (cfg) configAuthority = (hook.program.coder.accounts.decode('config', cfg.data) as { authority: PublicKey }).authority.toBase58();
  // ProgramData: [4 바이트 enum][8 바이트 slot][1 바이트 Option][32 바이트 업그레이드 권한]
  const upgradeAuthorityOf = (acc: typeof pd) =>
    acc && acc.data.length >= 45 && acc.data[12] === 1 ? new PublicKey(acc.data.subarray(13, 45)).toBase58() : null;
  const upgradeAuthority = upgradeAuthorityOf(pd);
  const distProg = infos[labels.length + 3];
  const distPd = infos[labels.length + 4];
  let payoutToken: Record<string, unknown> | null = null;
  if (payoutCfg) {
    const [m, t] = await Promise.all([
      conn.getParsedAccountInfo(payoutCfg.mint, 'confirmed'),
      treasuryKp ? readTokenAccounts(conn, [ata(payoutCfg.mint, treasuryKp.publicKey)]) : Promise.resolve(null),
    ]);
    const parsed = m.value?.data && 'parsed' in m.value.data ? m.value.data.parsed.info as { supply: string; decimals: number; extensions?: { extension: string; state: { name?: string; symbol?: string } }[] } : null;
    const meta = parsed?.extensions?.find((e) => e.extension === 'tokenMetadata')?.state;
    payoutToken = {
      mint: payoutCfg.mint.toBase58(), exists: !!parsed, symbol: meta?.symbol ?? null, name: meta?.name ?? null,
      decimals: parsed?.decimals ?? null, supply: parsed?.supply ?? null, virtual: true, explorerUrl: explorerAddress(payoutCfg.mint),
      treasury: treasuryKp && t ? { label: 'treasury', wallet: treasuryKp.publicKey.toBase58(), tokenAccount: t.views[0].tokenAccount, balance: t.views[0].balance } : null,
    };
  }

  const body = {
    ok: true,
    cluster: CLUSTER,
    genesisHash: genesisCache,
    rpc: { ...rpcLabel(), slot, latencyMs },
    hookProgram: {
      programId: HOOK_PROGRAM_ID.toBase58(),
      deployed: !!prog?.executable,
      upgradeAuthority,
      config: configPda().toBase58(),
      configAuthority,
      explorerUrl: explorerAddress(HOOK_PROGRAM_ID),
    },
    distributionProgram: {
      programId: DIST_PROGRAM_ID.toBase58(),
      deployed: !!distProg?.executable,
      upgradeAuthority: upgradeAuthorityOf(distPd),
      explorerUrl: explorerAddress(DIST_PROGRAM_ID),
      note: null,
    },
    payoutToken,
    wallets: labels.map((label, i) => ({
      label,
      publicKey: wallets.byLabel.get(label)!.publicKey.toBase58(),
      lamports: infos[i]?.lamports ?? 0,
      sol: (infos[i]?.lamports ?? 0) / LAMPORTS_PER_SOL,
      explorerUrl: explorerAddress(wallets.byLabel.get(label)!.publicKey),
    })),
    securities: listSecurities(store),
    checkedAt: new Date().toISOString(),
  };
  statusCache = { at: Date.now(), body };
  return { ...body, cachedAt: null, walletVault: walletVault(store), gateway: gatewayInfo(queueDepth) };
}

/** 사용자 지갑(§3.12) — 열쇠가 있는지 · 하루 상한. 열쇠 값은 싣지 않는다(keyCheck 는 한 방향 8자). */
function walletVault(store: Store) {
  const v = vault.vaultInfo();
  const issued = store.listIssuedWallets();
  const day = vault.kstDay();
  return {
    configured: v.configured, alg: v.alg, keyVersion: v.keyVersion, keyCheck: v.keyCheck,
    dailyLimit: vault.DAILY_LIMIT, issuedToday: issued.filter((w) => w.day === day).length, issuedTotal: issued.length, resetsAt: vault.resetsAt(),
  };
}

function gatewayInfo(queueDepth: () => number) {
  return { version: VERSION, startedAt, writeQueue: queueDepth() };
}

/** 게이트웨이가 만든 종목 + 스크립트로 만든 종목(known-mints.json). 오래된 것부터. */
export function listSecurities(store: Store): SecurityRec[] {
  const known = JSON.parse(readFileSync(KNOWN_MINTS, 'utf8')) as SecurityRec[];
  const mine = store.listSecurities();
  const seen = new Set(mine.map((s) => s.mint));
  return [...known.filter((s) => !seen.has(s.mint)), ...mine].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

function parseMint(v: string): PublicKey {
  try { return new PublicKey(v); } catch {
    throw new GatewayError(400, 'INVALID_REQUEST', 'mint 주소가 올바르지 않음', { field: 'mint' });
  }
}

async function mintOr404(conn: Connection, v: string) {
  const mint = parseMint(v);
  const r = await readMint(conn, mint);
  if (!r.ok) {
    if (r.reason === 'NOT_FOUND') throw new GatewayError(404, 'MINT_NOT_FOUND', `mint 가 없음: ${v}`, { mint: v });
    throw new GatewayError(422, 'NOT_A_BUSTAR_SECURITY', `BUSTAR 종목 mint 가 아님(${r.reason})`, { mint: v, reason: r.reason });
  }
  return { mint, info: r.info };
}

/** GET /v1/securities/{mint} */
export async function security(conn: Connection, v: string) {
  const { mint, info } = await mintOr404(conn, v);
  return {
    ok: true,
    mint: mint.toBase58(),
    explorerUrl: explorerAddress(mint),
    supply: info.supply,
    decimals: info.decimals,
    mintAuthority: info.mintAuthority,
    freezeAuthority: info.freezeAuthority,
    hookProgramId: info.hookProgramId,
    extensions: info.extensions.map((e) => e.extension),
    extensionState: info.extensions,
    metadata: info.metadata,
    commitment: 'confirmed',
  };
}

/** GET /v1/securities/{mint}/supply */
export async function supply(conn: Connection, v: string) {
  const { mint, info } = await mintOr404(conn, v);
  return { ok: true, mint: mint.toBase58(), supply: info.supply, decimals: info.decimals, explorerUrl: explorerAddress(mint), commitment: 'confirmed' };
}

/**
 * GET /v1/securities/{mint}/holders — 보유자 · 수량 · 동결 · 화이트리스트.
 * 대상 = 화이트리스트 항목의 지갑(getProgramAccounts — Hook 프로그램) ∪ 게이트웨이 지갑 ∪ 게이트웨이가 이 mint 로 건드린 지갑.
 * getTokenLargestAccounts 는 쓰지 않는다 — 공용 devnet RPC 가 이 호출을 늘 429("Too many requests for a specific RPC call")로 막는다.
 * Hook 때문에 화이트리스트 밖 지갑은 받을 수 없으므로, 게이트웨이 밖에서 만든 보유자는 "철회된 뒤에도 잔고가 남은
 * 게이트웨이 밖 지갑"만 빠질 수 있다.
 */
export async function holders(conn: Connection, hook: HookClient, wallets: Wallets, store: Store, v: string) {
  const { mint, info } = await mintOr404(conn, v);
  const entries = await readWhitelist(conn, hook, mint);
  const accounts = new Map<string, PublicKey>();
  const add = (w: PublicKey) => { const t = ata(mint, w); accounts.set(t.toBase58(), t); };
  for (const e of entries) add(new PublicKey(e.wallet));
  for (const kp of wallets.byLabel.values()) add(kp.publicKey);
  for (const w of store.walletsOf(mint.toBase58())) add(new PublicKey(w));
  const { slot, views } = await readTokenAccounts(conn, [...accounts.values()]);
  const byWallet = new Map(entries.map((e) => [e.wallet, e]));
  const rows = views.filter((v) => v.exists && v.owner).map((v) => {
    const e = byWallet.get(v.owner!);
    byWallet.delete(v.owner!);
    return {
      label: wallets.labelOf(v.owner!), wallet: v.owner!, tokenAccount: v.tokenAccount, balance: v.balance, accountState: v.state,
      whitelisted: !!e, maxBalance: e?.maxBalance ?? null, restricted: e?.restricted ?? null,
    };
  });
  // 화이트리스트에는 있지만 토큰 계정이 없는 지갑
  for (const e of byWallet.values()) {
    rows.push({ label: wallets.labelOf(e.wallet), wallet: e.wallet, tokenAccount: ata(mint, new PublicKey(e.wallet)).toBase58(),
      balance: null, accountState: null, whitelisted: true, maxBalance: e.maxBalance, restricted: e.restricted });
  }
  rows.sort((a, b) => Number(BigInt(b.balance ?? '0') - BigInt(a.balance ?? '0')) || (a.label ?? '~').localeCompare(b.label ?? '~'));
  return {
    ok: true, mint: mint.toBase58(), supply: info.supply, decimals: info.decimals,
    holders: rows, whitelistCount: entries.length, asOf: { slot, commitment: 'confirmed' },
    note: '화이트리스트 지갑 + 게이트웨이 지갑 + 게이트웨이가 이 종목으로 건드린 지갑을 본다(데모 규모에서는 전부)',
  };
}

/** GET /v1/tx/{signature} — 서명의 지금 상태(확정 수준 · 성공/실패 · 로그 · 분류된 오류). */
export async function txStatus(conn: Connection, signature: string) {
  if (!/^[1-9A-HJ-NP-Za-km-z]{64,90}$/.test(signature)) {
    throw new GatewayError(400, 'INVALID_REQUEST', '서명 꼴이 아님', { field: 'signature' });
  }
  const st = (await conn.getSignatureStatuses([signature], { searchTransactionHistory: true })).value[0];
  if (!st) return { ok: true, signature, found: false, explorerUrl: explorerTx(signature) };
  const commitment = st.confirmationStatus === 'finalized' ? 'finalized' : 'confirmed';
  const detail = st.confirmationStatus === 'processed' ? null
    : await conn.getTransaction(signature, { commitment, maxSupportedTransactionVersion: 0 });
  const logs = detail?.meta?.logMessages ?? [];
  const err = detail?.meta?.err ?? st.err ?? null;
  return {
    ok: true,
    signature,
    found: true,
    explorerUrl: explorerTx(signature),
    confirmationStatus: st.confirmationStatus ?? null,
    slot: st.slot,
    blockTime: detail?.blockTime ?? null,
    txOk: err === null,
    error: err === null ? null : classifyFailure(logs, err),
    logs,
  };
}

// ── 대체 기록(replay) ─────────────────────────────────────

type ReplayFile = {
  generatedAt: string;
  note: string;
  scenes: Record<string, { title: string; recordedAt: string; verified: { at: string; confirmationStatus: string; matches: boolean }; response: Record<string, unknown> }>;
};

function loadReplays(): ReplayFile {
  return JSON.parse(readFileSync(REPLAYS, 'utf8')) as ReplayFile;
}

/** GET /v1/replays — 미리 실행한 장면 목록. */
export function replayList() {
  const f = loadReplays();
  return {
    ok: true,
    generatedAt: f.generatedAt,
    note: f.note,
    scenes: Object.entries(f.scenes).map(([scene, s]) => ({
      scene, title: s.title, recordedAt: s.recordedAt, txOk: s.response.ok, signature: s.response.signature,
      errorCode: (s.response.error as { code?: string } | null)?.code ?? null, verified: s.verified,
    })),
  };
}

/** GET /v1/replays/{scene} — 라이브와 같은 꼴, source: "replay" + recordedAt. 방금 실행한 것이 아니다. */
export function replay(scene: string) {
  const s = loadReplays().scenes[scene];
  if (!s) throw new GatewayError(404, 'REPLAY_NOT_FOUND', `대체 기록이 없는 장면: ${scene}`, { scene });
  return {
    ...s.response,
    source: 'replay',
    scene,
    title: s.title,
    recordedAt: s.recordedAt,
    verified: s.verified,
    notice: '미리 실행해 devnet 에 남긴 기록입니다 — 방금 실행한 결과가 아닙니다.',
  };
}

/** GET /v1/distributions/{address} — 체인의 분배 기록(Distribution 계정) + 게이트웨이가 남긴 보유자별 지급 서명. */
export async function distribution(conn: Connection, dist: DistributionClient, wallets: Wallets, store: Store, v: string) {
  let address: PublicKey;
  try { address = new PublicKey(v); } catch {
    throw new GatewayError(400, 'INVALID_REQUEST', '분배 주소가 올바르지 않음', { field: 'distribution' });
  }
  const rec = await dist.fetch(address);
  if (!rec) throw new GatewayError(404, 'DISTRIBUTION_NOT_FOUND', `분배 기록이 없음: ${v}`, { distribution: v });
  const mine = store.getDistribution(rec.address);
  return {
    ok: true,
    distribution: {
      address: rec.address,
      explorerUrl: explorerAddress(address),
      programId: DIST_PROGRAM_ID.toBase58(),
      securityMint: rec.securityMint,
      payoutMint: rec.payoutMint,
      funding: mine?.funding ?? null,
      idempotencyKey: mine?.idempotencyKey ?? null,
      openSignature: mine?.openSignature ?? null,
      closeSignature: mine?.closeSignature ?? null,
      ...distributionView({ wallets }, rec, mine?.paySignatures ?? {}),
    },
    commitment: 'confirmed',
  };
}
