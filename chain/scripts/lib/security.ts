// 종목 mint(Token-2022 + 확장 4개)와 토큰 계정 작업 — 명령만 만든다(서명 · 전송은 tx.ts).
import {
  AccountState,
  ExtensionType,
  LENGTH_SIZE,
  TOKEN_2022_PROGRAM_ID,
  TYPE_SIZE,
  createAssociatedTokenAccountIdempotentInstruction,
  createBurnCheckedInstruction,
  createFreezeAccountInstruction,
  createInitializeDefaultAccountStateInstruction,
  createInitializeMetadataPointerInstruction,
  createInitializeMint2Instruction,
  createInitializePermanentDelegateInstruction,
  createInitializeTransferHookInstruction,
  createMintToCheckedInstruction,
  createThawAccountInstruction,
  createTransferCheckedInstruction,
  createTransferCheckedWithTransferHookInstruction,
  getAssociatedTokenAddressSync,
  getMintLen,
} from '@solana/spl-token';
import {
  createInitializeInstruction,
  createUpdateFieldInstruction,
  pack,
  type TokenMetadata,
} from '@solana/spl-token-metadata';
import { Connection, PublicKey, SystemProgram, TransactionInstruction } from '@solana/web3.js';
import { HOOK_PROGRAM_ID, HookClient, entryPda, metaListPda } from './hook.ts';

export const SECURITY_EXTENSIONS = [
  ExtensionType.TransferHook,
  ExtensionType.DefaultAccountState,
  ExtensionType.MetadataPointer,
  ExtensionType.PermanentDelegate,
];

export type SecuritySpec = {
  name: string;
  symbol: string;
  uri: string; // 공시 링크
  additional: [string, string][];
  decimals: number;
};

/**
 * 종목 mint 를 만드는 명령 두 묶음.
 * 1) 계정 생성 + TransferHook · DefaultAccountState(Frozen) · MetadataPointer(자기 자신) · PermanentDelegate
 *    + InitializeMint2(민트 · 동결 권한 = authority) + TokenMetadata 초기화
 * 2) 메타데이터 추가 필드 + Hook 의 ExtraAccountMetaList
 * 모든 권한(mint · freeze · hook · metadata pointer · metadata update · permanent delegate)은 authority.
 */
export async function createSecurityMintIxs(
  conn: Connection,
  hook: HookClient,
  authority: PublicKey,
  mint: PublicKey,
  spec: SecuritySpec,
): Promise<{ create: TransactionInstruction[]; finish: TransactionInstruction[]; mintLen: number; totalLen: number }> {
  const mintLen = getMintLen(SECURITY_EXTENSIONS);
  const metadata: TokenMetadata = {
    mint,
    updateAuthority: authority,
    name: spec.name,
    symbol: spec.symbol,
    uri: spec.uri,
    additionalMetadata: spec.additional,
  };
  const totalLen = mintLen + TYPE_SIZE + LENGTH_SIZE + pack(metadata).length;
  const lamports = await conn.getMinimumBalanceForRentExemption(totalLen);
  const P = TOKEN_2022_PROGRAM_ID;

  const create = [
    SystemProgram.createAccount({ fromPubkey: authority, newAccountPubkey: mint, space: mintLen, lamports, programId: P }),
    createInitializeTransferHookInstruction(mint, authority, HOOK_PROGRAM_ID, P),
    createInitializeDefaultAccountStateInstruction(mint, AccountState.Frozen, P),
    createInitializeMetadataPointerInstruction(mint, authority, mint, P),
    createInitializePermanentDelegateInstruction(mint, authority, P),
    createInitializeMint2Instruction(mint, spec.decimals, authority, authority, P),
    createInitializeInstruction({
      programId: P, metadata: mint, updateAuthority: authority, mint, mintAuthority: authority,
      name: spec.name, symbol: spec.symbol, uri: spec.uri,
    }),
  ];
  const finish = [
    ...spec.additional.map(([field, value]) =>
      createUpdateFieldInstruction({ programId: P, metadata: mint, updateAuthority: authority, field, value })),
    await hook.initializeExtraAccountMetaList(authority, mint),
  ];
  return { create, finish, mintLen, totalLen };
}

export const ata = (mint: PublicKey, owner: PublicKey) =>
  getAssociatedTokenAddressSync(mint, owner, false, TOKEN_2022_PROGRAM_ID);

export const createAtaIx = (payer: PublicKey, mint: PublicKey, owner: PublicKey) =>
  createAssociatedTokenAccountIdempotentInstruction(payer, ata(mint, owner), owner, mint, TOKEN_2022_PROGRAM_ID);

export const thawIx = (authority: PublicKey, mint: PublicKey, owner: PublicKey) =>
  createThawAccountInstruction(ata(mint, owner), mint, authority, [], TOKEN_2022_PROGRAM_ID);

export const freezeIx = (authority: PublicKey, mint: PublicKey, owner: PublicKey) =>
  createFreezeAccountInstruction(ata(mint, owner), mint, authority, [], TOKEN_2022_PROGRAM_ID);

/**
 * Hook 추가 계정을 RPC 없이 붙인 transferChecked — BUSTAR Hook mint 전용.
 * 순서는 spl-token `addExtraAccountMetasForExecute` 와 같다:
 *   [source, mint, destination, owner] + [송신자 항목, 수신자 항목](ExtraAccountMetaList 순서) + [Hook 프로그램, 메타 목록]
 * 항목 PDA 시드 = ["whitelist", mint, 토큰 계정 소유자] 이고, 토큰 계정은 ATA 라 소유자 = 지갑이다.
 * 받는 토큰 계정이 아직 없어도(같은 트랜잭션에서 만들 때) 명령을 만들 수 있다 — RPC 로 푸는 도우미는 그때 실패한다.
 */
export function transferIxDirect(
  mint: PublicKey, fromOwner: PublicKey, toOwner: PublicKey, amount: bigint, decimals: number,
): TransactionInstruction {
  const ix = createTransferCheckedInstruction(
    ata(mint, fromOwner), mint, ata(mint, toOwner), fromOwner, amount, decimals, [], TOKEN_2022_PROGRAM_ID,
  );
  ix.keys.push(
    { pubkey: entryPda(mint, fromOwner), isSigner: false, isWritable: false },
    { pubkey: entryPda(mint, toOwner), isSigner: false, isWritable: false },
    { pubkey: HOOK_PROGRAM_ID, isSigner: false, isWritable: false },
    { pubkey: metaListPda(mint), isSigner: false, isWritable: false },
  );
  return ix;
}

/** KYC 승인 한 흐름: 토큰 계정(없으면 생성) → 동결 해제 → 화이트리스트 등록. 한 트랜잭션이라 함께 성공하거나 함께 취소된다. */
export async function kycApproveIxs(
  hook: HookClient, authority: PublicKey, mint: PublicKey, owner: PublicKey, maxBalance = 0n,
): Promise<TransactionInstruction[]> {
  return [
    createAtaIx(authority, mint, owner),
    thawIx(authority, mint, owner),
    await hook.addToWhitelist(authority, mint, owner, maxBalance),
  ];
}

export const mintToIx = (authority: PublicKey, mint: PublicKey, owner: PublicKey, amount: bigint, decimals: number) =>
  createMintToCheckedInstruction(mint, ata(mint, owner), authority, amount, decimals, [], TOKEN_2022_PROGRAM_ID);

/** Hook 의 추가 계정을 RPC 로 풀어 붙인 transferChecked. */
export const transferIx = (
  conn: Connection, mint: PublicKey, fromOwner: PublicKey, toOwner: PublicKey, amount: bigint, decimals: number,
) =>
  createTransferCheckedWithTransferHookInstruction(
    conn, ata(mint, fromOwner), mint, ata(mint, toOwner), fromOwner, amount, decimals, [], 'confirmed', TOKEN_2022_PROGRAM_ID,
  );

/** PermanentDelegate(authority)가 보유자 서명 없이 소각. */
export const burnByDelegateIx = (
  delegate: PublicKey, mint: PublicKey, owner: PublicKey, amount: bigint, decimals: number,
) => createBurnCheckedInstruction(ata(mint, owner), mint, delegate, amount, decimals, [], TOKEN_2022_PROGRAM_ID);

/** RPC jsonParsed 로 mint 의 공급량 · 권한 · 확장을 읽는다(탐색기와 같은 원천). */
export async function describeMint(conn: Connection, mint: PublicKey) {
  const res = await conn.getParsedAccountInfo(mint, 'confirmed');
  const data = res.value?.data;
  if (!data || !('parsed' in data)) throw new Error(`mint 를 읽지 못함: ${mint.toBase58()}`);
  const info = data.parsed.info as {
    supply: string; decimals: number; mintAuthority: string | null; freezeAuthority: string | null;
    extensions?: { extension: string; state: Record<string, unknown> }[];
  };
  return {
    owner: res.value!.owner.toBase58(),
    supply: info.supply,
    decimals: info.decimals,
    mintAuthority: info.mintAuthority,
    freezeAuthority: info.freezeAuthority,
    extensions: info.extensions ?? [],
  };
}

export async function tokenBalance(conn: Connection, mint: PublicKey, owner: PublicKey) {
  const res = await conn.getParsedAccountInfo(ata(mint, owner), 'confirmed');
  const data = res.value?.data;
  if (!data || !('parsed' in data)) return null;
  const info = data.parsed.info as { tokenAmount: { amount: string }; state: string };
  return { amount: info.tokenAmount.amount, state: info.state };
}
