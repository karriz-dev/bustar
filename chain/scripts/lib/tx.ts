// 트랜잭션 보내기 · 결과 기록. 실패도 체인에 남긴다(skipPreflight) — 결과는 체인이 말한 그대로 적는다.
import {
  ComputeBudgetProgram,
  Connection,
  Keypair,
  SendTransactionError,
  Transaction,
  TransactionInstruction,
} from '@solana/web3.js';
import { explorerTx, nowKst } from './env.ts';

export type TxRecord = {
  label: string;
  ok: boolean;
  signature: string | null;
  explorerUrl: string | null;
  commitment: 'confirmed' | null;
  slot: number | null;
  error: { code: string; reason: string; raw: unknown } | null;
  logs: string[];
  at: string;
};

const PRIORITY_MICROLAMPORTS = Number(process.env.BUSTAR_PRIORITY_MICROLAMPORTS ?? '0');

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * confirmed 이상이 되면 상태를, blockhash 가 만료될 때까지 안 되면 null.
 * 웹소켓(confirmTransaction)을 쓰지 않고 getSignatureStatuses 를 폴링한다 — 공용 devnet RPC 가 웹소켓을 429 로 막는다.
 * 블록 높이는 heightEvery 번에 한 번만 본다(요청 수를 줄이려고).
 */
export async function waitConfirmed(
  conn: Connection, signature: string, lastValidBlockHeight: number,
  opts: { pollMs?: number; heightEvery?: number } = {},
) {
  const pollMs = opts.pollMs ?? 1000;
  const heightEvery = Math.max(1, opts.heightEvery ?? 1);
  for (let i = 0; ; i++) {
    const { value } = await conn.getSignatureStatuses([signature]);
    const st = value[0];
    if (st && (st.confirmationStatus === 'confirmed' || st.confirmationStatus === 'finalized')) return st;
    if (i % heightEvery === heightEvery - 1 && (await conn.getBlockHeight('confirmed')) > lastValidBlockHeight) {
      const again = (await conn.getSignatureStatuses([signature], { searchTransactionHistory: true })).value[0];
      return again && again.confirmationStatus !== 'processed' ? again : null;
    }
    await sleep(pollMs);
  }
}

/** 로그에서 거부 사유를 뽑는다 — Hook 의 BUSTAR_HOOK_REJECT 줄, Anchor 오류, Token-2022 오류 순. */
export function rejectReason(logs: string[], raw: unknown): { code: string; reason: string } {
  const hook = logs.find((l) => l.includes('BUSTAR_HOOK_REJECT'));
  const anchor = logs.find((l) => l.includes('AnchorError'));
  if (hook) {
    const code = /code=([A-Z_]+)/.exec(hook)?.[1] ?? 'HOOK_REJECT';
    return { code, reason: (anchor ?? hook).replace(/^Program log: /, '') };
  }
  if (anchor) {
    const code = /Error Code: (\w+)/.exec(anchor)?.[1] ?? 'ANCHOR_ERROR';
    return { code, reason: anchor.replace(/^Program log: /, '') };
  }
  const tokenErr = logs.find((l) => /Program log: Error: /.test(l));
  if (tokenErr) {
    const reason = tokenErr.replace(/^Program log: Error: /, '');
    const code = /frozen/i.test(reason) ? 'ACCOUNT_FROZEN' : 'TOKEN_PROGRAM_ERROR';
    return { code, reason };
  }
  const failed = [...logs].reverse().find((l) => l.includes(' failed: '));
  return { code: 'TRANSACTION_FAILED', reason: failed ?? JSON.stringify(raw) };
}

/**
 * 트랜잭션 하나를 보내고 확정(confirmed)을 기다린 뒤, 체인에 남은 결과(성공 · 실패 · 로그)를 돌려준다.
 * allowFailure=true 면 사전 시뮬레이션을 건너뛰어 실패 트랜잭션도 서명과 함께 체인에 남긴다.
 */
export async function send(
  conn: Connection,
  label: string,
  ixs: TransactionInstruction[],
  feePayer: Keypair,
  signers: Keypair[],
  opts: { allowFailure?: boolean } = {},
): Promise<TxRecord> {
  const all = PRIORITY_MICROLAMPORTS > 0
    ? [ComputeBudgetProgram.setComputeUnitPrice({ microLamports: PRIORITY_MICROLAMPORTS }), ...ixs]
    : ixs;
  const { blockhash, lastValidBlockHeight } = await conn.getLatestBlockhash('confirmed');
  const tx = new Transaction({ feePayer: feePayer.publicKey, blockhash, lastValidBlockHeight }).add(...all);
  const uniq = new Map([feePayer, ...signers].map((k) => [k.publicKey.toBase58(), k]));
  tx.sign(...uniq.values());

  let signature: string;
  try {
    signature = await conn.sendRawTransaction(tx.serialize(), {
      skipPreflight: !!opts.allowFailure,
      preflightCommitment: 'confirmed',
      maxRetries: 5,
    });
  } catch (e) {
    // 사전 시뮬레이션에서 막힘 — 체인에 남지 않았다(서명 없음).
    const logs = e instanceof SendTransactionError ? ((await e.getLogs(conn).catch(() => [])) ?? []) : [];
    const { code, reason } = rejectReason(logs, String(e));
    return {
      label, ok: false, signature: null, explorerUrl: null, commitment: null, slot: null,
      error: { code: `PREFLIGHT_${code}`, reason, raw: String(e) }, logs, at: nowKst(),
    };
  }

  // confirmTransaction(웹소켓)은 쓰지 않는다 — 공용 devnet RPC 가 웹소켓을 429 로 막고, 그때 web3.js 가
  // 실패 트랜잭션의 err 를 예외로 던진다. 상태를 직접 폴링한다.
  const status = await waitConfirmed(conn, signature, lastValidBlockHeight);
  if (!status) {
    return {
      label, ok: false, signature, explorerUrl: explorerTx(signature), commitment: null, slot: null,
      error: { code: 'NOT_LANDED', reason: 'blockhash 만료까지 확정되지 않음(체인에 없을 수 있음)', raw: null },
      logs: [], at: nowKst(),
    };
  }
  let detail = null;
  for (let i = 0; i < 10 && !detail; i++) {
    detail = await conn.getTransaction(signature, { commitment: 'confirmed', maxSupportedTransactionVersion: 0 });
    if (!detail) await new Promise((r) => setTimeout(r, 1000));
  }
  const logs = detail?.meta?.logMessages ?? [];
  const err = detail?.meta?.err ?? status.err ?? null;
  return {
    label,
    ok: err === null,
    signature,
    explorerUrl: explorerTx(signature),
    commitment: 'confirmed',
    slot: detail?.slot ?? null,
    error: err === null ? null : { ...rejectReason(logs, err), raw: err },
    logs,
    at: nowKst(),
  };
}
