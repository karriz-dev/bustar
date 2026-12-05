// 분배용 devnet 가상 원화 토큰(vKRW) — Token-2022 + MetadataPointer + TokenMetadata. 실제 원화가 아니다.
// 이름 · 메타데이터에 "가상"을 박아 둔다. mint 권한 = authority(정산 대금 입금을 흉내 내려고 발행), 동결 권한 없음.
import { readFileSync } from 'node:fs';
import {
  ExtensionType,
  LENGTH_SIZE,
  TOKEN_2022_PROGRAM_ID,
  TYPE_SIZE,
  createInitializeMetadataPointerInstruction,
  createInitializeMint2Instruction,
  createMintToCheckedInstruction,
  getMintLen,
} from '@solana/spl-token';
import { createInitializeInstruction, createUpdateFieldInstruction, pack, type TokenMetadata } from '@solana/spl-token-metadata';
import { type Connection, PublicKey, SystemProgram, type TransactionInstruction } from '@solana/web3.js';
import { ata } from './security.ts';

export const PAYOUT_SPEC = {
  name: 'BUSTAR 가상 원화 (devnet · 가상)',
  symbol: 'vKRW',
  uri: '',
  decimals: 0,
  additional: [
    ['notice', '가상 토큰 — 실제 원화 아님 · 가치 없음 · devnet 시연용'],
    ['unit', '1 vKRW = 1원(가상)'],
    ['purpose', 'BUSTAR 정산 분배 시연(bustar_distribution)'],
  ] as [string, string][],
};

export async function createPayoutMintIxs(conn: Connection, authority: PublicKey, mint: PublicKey): Promise<TransactionInstruction[]> {
  const P = TOKEN_2022_PROGRAM_ID;
  const mintLen = getMintLen([ExtensionType.MetadataPointer]);
  const metadata: TokenMetadata = {
    mint, updateAuthority: authority, name: PAYOUT_SPEC.name, symbol: PAYOUT_SPEC.symbol, uri: PAYOUT_SPEC.uri,
    additionalMetadata: PAYOUT_SPEC.additional,
  };
  const totalLen = mintLen + TYPE_SIZE + LENGTH_SIZE + pack(metadata).length;
  const lamports = await conn.getMinimumBalanceForRentExemption(totalLen);
  return [
    SystemProgram.createAccount({ fromPubkey: authority, newAccountPubkey: mint, space: mintLen, lamports, programId: P }),
    createInitializeMetadataPointerInstruction(mint, authority, mint, P),
    createInitializeMint2Instruction(mint, PAYOUT_SPEC.decimals, authority, null, P),
    createInitializeInstruction({
      programId: P, metadata: mint, updateAuthority: authority, mint, mintAuthority: authority,
      name: PAYOUT_SPEC.name, symbol: PAYOUT_SPEC.symbol, uri: PAYOUT_SPEC.uri,
    }),
    ...PAYOUT_SPEC.additional.map(([field, value]) =>
      createUpdateFieldInstruction({ programId: P, metadata: mint, updateAuthority: authority, field, value })),
  ];
}

export const payoutMintToIx = (authority: PublicKey, mint: PublicKey, owner: PublicKey, amount: bigint, decimals: number) =>
  createMintToCheckedInstruction(mint, ata(mint, owner), authority, amount, decimals, [], TOKEN_2022_PROGRAM_ID);

/** 게이트웨이가 쓰는 가상 원화 mint — BUSTAR_PAYOUT_MINT(로컬 시험) 또는 gateway/payout-token.json 의 클러스터 값. */
export function configuredPayoutMint(cluster: string): { mint: PublicKey; from: 'env' | 'file' } | null {
  const env = process.env.BUSTAR_PAYOUT_MINT;
  if (env) return { mint: new PublicKey(env), from: 'env' };
  const file = process.env.BUSTAR_PAYOUT_TOKEN_FILE ?? new URL('../../gateway/payout-token.json', import.meta.url).pathname;
  try {
    const j = JSON.parse(readFileSync(file, 'utf8')) as Record<string, { mint?: string }>;
    const m = j[cluster]?.mint;
    return m ? { mint: new PublicKey(m), from: 'file' } : null;
  } catch {
    return null;
  }
}
