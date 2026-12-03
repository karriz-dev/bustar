// 트랜잭션 단계 실행기 — 보내기 전에 서명을 기록해 두고(멱등 · 재시작 뒤 이어 하기), 확정은 getSignatureStatuses 폴링.
// 웹소켓(confirmTransaction · onSignature)을 쓰지 않는다 — 공용 devnet RPC 가 웹소켓을 429 로 막는다.
import { utils } from '@anchor-lang/core';
import {
  type Connection,
  type Keypair,
  SendTransactionError,
  Transaction,
  type TransactionInstruction,
} from '@solana/web3.js';
import { explorerTx } from '../../scripts/lib/env.ts';
import { sleep, waitConfirmed } from '../../scripts/lib/tx.ts';
import { classifyFailure } from './chain.ts';
import { FINALIZE_TIMEOUT_MS, HEIGHT_EVERY, POLL_MS, SEND_GAP_MS } from './config.ts';
import type { OpRecord, Store, TxResult } from './store.ts';

export type Commitment = 'confirmed' | 'finalized';

export class GatewayError extends Error {
  status: number;
  code: string;
  details: Record<string, unknown> | undefined;
  layer: 'gateway' | 'rpc';
  constructor(status: number, code: string, message: string, details?: Record<string, unknown>, layer: 'gateway' | 'rpc' = 'gateway') {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
    this.layer = layer;
  }
}

export type Built = { ixs: TransactionInstruction[]; signers?: Keypair[]; skipPreflight: boolean };

export class Runner {
  conn: Connection;
  payer: Keypair;
  store: Store;
  private lastSendAt = 0;

  constructor(conn: Connection, payer: Keypair, store: Store) {
    this.conn = conn;
    this.payer = payer;
    this.store = store;
  }

  /**
   * 단계 하나. 이미 체인에 남은 단계면 기록을 그대로, 보냈지만 결과를 모르는 단계면 서명 상태를 먼저 확인한다
   * (blockhash 가 만료되었고 체인에 없으면 그때만 다시 만들어 보낸다 — 두 번 실행되지 않는다).
   */
  async step(op: OpRecord, name: string, build: () => Promise<Built>, waitFor: Commitment): Promise<TxResult> {
    const prev = op.steps.find((s) => s.name === name);
    if (prev?.state === 'landed' && prev.result) return prev.result;
    if (prev?.state === 'sent') {
      const st = await this.conn.getSignatureStatuses([prev.signature], { searchTransactionHistory: true });
      const s = st.value[0];
      if (s && s.confirmationStatus !== 'processed') return this.finish(op, name, prev.signature, waitFor);
      const status = await waitConfirmed(this.conn, prev.signature, prev.lastValidBlockHeight, { pollMs: POLL_MS, heightEvery: HEIGHT_EVERY });
      if (status) return this.finish(op, name, prev.signature, waitFor);
      op.steps = op.steps.filter((x) => x.name !== name); // 만료 · 체인에 없음 → 다시 보내도 안전
      this.store.saveOp(op);
    }

    const built = await build();
    const gap = this.lastSendAt + SEND_GAP_MS - Date.now();
    if (gap > 0) await sleep(gap);

    const { blockhash, lastValidBlockHeight } = await this.conn.getLatestBlockhash('confirmed');
    const tx = new Transaction({ feePayer: this.payer.publicKey, blockhash, lastValidBlockHeight }).add(...built.ixs);
    const uniq = new Map([this.payer, ...(built.signers ?? [])].map((k) => [k.publicKey.toBase58(), k]));
    tx.sign(...uniq.values());
    const signature = utils.bytes.bs58.encode(tx.signature!);

    // 보내기 전에 서명을 남긴다 — 응답을 받기 전에 게이트웨이가 죽어도 다음 요청이 이 서명부터 확인한다.
    op.steps = op.steps.filter((x) => x.name !== name);
    op.steps.push({ name, state: 'sent', signature, lastValidBlockHeight, sentAt: new Date().toISOString() });
    this.store.saveOp(op);

    this.lastSendAt = Date.now();
    try {
      await this.conn.sendRawTransaction(tx.serialize(), {
        skipPreflight: built.skipPreflight,
        preflightCommitment: 'confirmed',
        maxRetries: 5,
      });
    } catch (e) {
      if (e instanceof SendTransactionError) {
        // 사전 시뮬레이션에서 막힘 — 체인에 보내지 않았다(이 서명은 체인에 없다).
        const logs = (await e.getLogs(this.conn).catch(() => [])) ?? [];
        op.steps = op.steps.filter((x) => x.name !== name);
        this.store.saveOp(op);
        const simErr = (e as unknown as { transactionError?: { message?: string } }).transactionError?.message ?? e.message;
        return {
          step: name, ok: false, signature: null, explorerUrl: null, commitment: null, slot: null, blockTime: null,
          feeLamports: null, preflight: true,
          error: { ...classifyFailure(logs, simErr), preflight: true }, logs,
        };
      }
      // 보냈는지 모른다(RPC 불통) — 'sent' 를 남겨 두고, 같은 키로 다시 오면 서명부터 확인한다.
      throw e;
    }

    const status = await waitConfirmed(this.conn, signature, lastValidBlockHeight, { pollMs: POLL_MS, heightEvery: HEIGHT_EVERY });
    if (!status) {
      op.steps = op.steps.filter((x) => x.name !== name);
      this.store.saveOp(op);
      throw new GatewayError(503, 'NOT_LANDED', 'blockhash 유효 시간 안에 확정되지 않음 — 체인에 없다. 같은 멱등 키로 다시 보내면 새로 보낸다.', {
        step: name, signature, explorerUrl: explorerTx(signature), retryable: true,
      }, 'rpc');
    }
    return this.finish(op, name, signature, waitFor);
  }

  /** 확정된 서명의 결과(성공 · 실패 · 로그)를 체인에서 읽어 기록한다. */
  private async finish(op: OpRecord, name: string, signature: string, waitFor: Commitment): Promise<TxResult> {
    let commitment: Commitment = 'confirmed';
    if (waitFor === 'finalized') {
      const until = Date.now() + FINALIZE_TIMEOUT_MS;
      while (Date.now() < until) {
        const s = (await this.conn.getSignatureStatuses([signature])).value[0];
        if (s?.confirmationStatus === 'finalized') { commitment = 'finalized'; break; }
        await sleep(Math.max(POLL_MS, 2000));
      }
    }
    let detail = null;
    for (let i = 0; i < 10 && !detail; i++) {
      detail = await this.conn.getTransaction(signature, { commitment, maxSupportedTransactionVersion: 0 });
      if (!detail) await sleep(1000);
    }
    if (!detail) {
      throw new GatewayError(503, 'TX_DETAIL_UNAVAILABLE', '확정은 되었으나 트랜잭션 내용을 아직 읽지 못함 — 같은 멱등 키로 다시 요청하면 이어서 읽는다.', {
        step: name, signature, explorerUrl: explorerTx(signature), retryable: true,
      }, 'rpc');
    }
    const logs = detail.meta?.logMessages ?? [];
    const err = detail.meta?.err ?? null;
    const result: TxResult = {
      step: name,
      ok: err === null,
      signature,
      explorerUrl: explorerTx(signature),
      commitment,
      slot: detail.slot,
      blockTime: detail.blockTime ?? null,
      feeLamports: detail.meta?.fee ?? null,
      preflight: false,
      error: err === null ? null : classifyFailure(logs, err),
      logs,
    };
    const rec = op.steps.find((x) => x.name === name);
    if (rec) {
      rec.state = 'landed';
      rec.result = result;
    } else {
      op.steps.push({ name, state: 'landed', signature, lastValidBlockHeight: 0, sentAt: new Date().toISOString(), result });
    }
    this.store.saveOp(op);
    return result;
  }
}
