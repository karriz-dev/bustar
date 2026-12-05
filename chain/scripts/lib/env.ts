// 클러스터 · 키 · 탐색기 — 스크립트 공용. 개인키는 메모리에만 두고 출력하지 않는다.
import { readFileSync } from 'node:fs';
import { Connection, Keypair, PublicKey } from '@solana/web3.js';

export type Cluster = 'devnet' | 'localnet';

const GENESIS = {
  devnet: 'EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG',
  testnet: '4uhcVJyU9pJkvQyS88uRDiswHXSCkY3zQawwpjk2NsNY',
  mainnet: '5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d',
} as const;

export const CLUSTER: Cluster = (() => {
  const c = process.env.BUSTAR_CLUSTER ?? 'devnet';
  if (c !== 'devnet' && c !== 'localnet') throw new Error(`BUSTAR_CLUSTER 는 devnet | localnet 만: ${c}`);
  return c;
})();

// 빈 값(SOLANA_RPC_URL=)도 기본 RPC 로 — chain.env 에 자리만 두는 경우.
export const RPC_URL =
  process.env.SOLANA_RPC_URL || (CLUSTER === 'devnet' ? 'https://api.devnet.solana.com' : 'http://127.0.0.1:8899');

export const KEYS_DIR = process.env.BUSTAR_KEYS_DIR ?? '/keys';

export function connect(): Connection {
  return new Connection(RPC_URL, { commitment: 'confirmed' });
}

/** 연결한 RPC 의 genesis 가 기대한 클러스터인지 확인한다. mainnet-beta 면 즉시 멈춘다. */
export async function assertCluster(conn: Connection): Promise<string> {
  const genesis = await conn.getGenesisHash();
  if (genesis === GENESIS.mainnet) throw new Error('mainnet-beta RPC 에 연결됨 — 중단');
  if (CLUSTER === 'devnet' && genesis !== GENESIS.devnet) {
    throw new Error(`devnet genesis 가 아님: ${genesis}`);
  }
  if (CLUSTER === 'localnet' && (Object.values(GENESIS) as string[]).includes(genesis)) {
    throw new Error(`localnet 이라면서 공용 클러스터 genesis: ${genesis}`);
  }
  return genesis;
}

/** 키 파일에서 키쌍을 읽는다. 내용 · 비밀키는 어디에도 출력하지 않는다. */
export function loadKeypair(name: string): Keypair {
  const raw = JSON.parse(readFileSync(`${KEYS_DIR}/${name}.json`, 'utf8')) as number[];
  return Keypair.fromSecretKey(Uint8Array.from(raw));
}

function clusterParam(): string {
  return CLUSTER === 'devnet'
    ? 'cluster=devnet'
    : `cluster=custom&customUrl=${encodeURIComponent(RPC_URL)}`;
}

export function explorerTx(signature: string): string {
  return `https://explorer.solana.com/tx/${signature}?${clusterParam()}`;
}

export function explorerAddress(address: PublicKey | string): string {
  return `https://explorer.solana.com/address/${address.toString()}?${clusterParam()}`;
}

export function nowKst(): string {
  return new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Seoul' }).replace(' ', 'T') + '+09:00';
}
