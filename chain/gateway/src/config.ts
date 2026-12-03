// 게이트웨이 설정 · 지갑. 개인키는 메모리에만 두고 출력 · 응답 · 로그에 싣지 않는다.
import { existsSync } from 'node:fs';
import type { Keypair, PublicKey } from '@solana/web3.js';
import { CLUSTER, KEYS_DIR, RPC_URL, loadKeypair } from '../../scripts/lib/env.ts';

export const VERSION = '0.1.0';
export const PORT = Number(process.env.PORT ?? '8090');
export const DATA_DIR = process.env.BUSTAR_DATA_DIR ?? '/data';
/** 트랜잭션을 연달아 보낼 때 사이에 두는 간격(공용 devnet RPC 429 피하기). */
export const SEND_GAP_MS = Number(process.env.BUSTAR_STEP_DELAY_MS ?? (CLUSTER === 'devnet' ? '1500' : '0'));
/** 확정 폴링 간격 · 블록 높이를 몇 번에 한 번 볼지. */
export const POLL_MS = Number(process.env.BUSTAR_POLL_MS ?? '1000');
export const HEIGHT_EVERY = Number(process.env.BUSTAR_HEIGHT_EVERY ?? '4');
/** finalized 를 기다릴 최대 시간(그 안에 안 되면 confirmed 로 돌려준다). */
export const FINALIZE_TIMEOUT_MS = Number(process.env.BUSTAR_FINALIZE_TIMEOUT_MS ?? '45000');

/** 내부 토큰 — deploy/dev/.env 의 BUSTAR_CHAIN_TOKEN. 없거나 짧으면 게이트웨이를 띄우지 않는다. */
export const CHAIN_TOKEN = process.env.BUSTAR_CHAIN_TOKEN ?? '';

export const WALLET_LABELS = ['authority', 'issuer', 'investor-a', 'investor-b', 'investor-x', 'treasury'] as const;
export type WalletLabel = (typeof WALLET_LABELS)[number];

export type Wallets = {
  authority: Keypair;
  byLabel: Map<string, Keypair>;
  labelOf: (pk: PublicKey | string) => string | null;
};

export function loadWallets(): Wallets {
  const byLabel = new Map<string, Keypair>();
  for (const label of WALLET_LABELS) {
    if (existsSync(`${KEYS_DIR}/${label}.json`)) byLabel.set(label, loadKeypair(label));
  }
  const authority = byLabel.get('authority');
  if (!authority) throw new Error(`authority 키가 없음: ${KEYS_DIR}/authority.json`);
  const byPub = new Map([...byLabel].map(([l, k]) => [k.publicKey.toBase58(), l]));
  return {
    authority,
    byLabel,
    labelOf: (pk) => byPub.get(typeof pk === 'string' ? pk : pk.toBase58()) ?? null,
  };
}

const DEFAULT_RPC = CLUSTER === 'devnet' ? 'https://api.devnet.solana.com' : 'http://127.0.0.1:8899';

/** RPC 를 밝힐 때는 호스트만(유료 RPC 키가 경로 · 쿼리에 들어 있을 수 있다). */
export function rpcLabel(): { host: string; custom: boolean } {
  let host = 'invalid';
  try { host = new URL(RPC_URL).host; } catch { /* 그대로 */ }
  return { host, custom: RPC_URL !== DEFAULT_RPC };
}

/** 오류 문구에서 RPC 주소(키 포함 가능) · 키 꼴 값을 지운다. */
export function redact(s: string): string {
  let out = s;
  if (RPC_URL) out = out.split(RPC_URL).join(`<rpc:${rpcLabel().host}>`);
  try {
    const u = new URL(RPC_URL);
    if (u.pathname.length > 1) out = out.split(u.pathname).join('/<redacted>');
    if (u.search) out = out.split(u.search).join('?<redacted>');
  } catch { /* 그대로 */ }
  return out.replace(/((?:api[-_]?key|token|secret)=)[^&\s"']+/gi, '$1<redacted>');
}
