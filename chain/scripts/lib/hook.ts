// bustar_hook 프로그램 클라이언트 — PDA 와 명령 만들기(서명 · 전송은 tx.ts).
import { readFileSync } from 'node:fs';
import { AnchorProvider, BN, Program, type Idl } from '@anchor-lang/core';
import {
  Connection,
  Keypair,
  PublicKey,
  SystemProgram,
  TransactionInstruction,
} from '@solana/web3.js';

const IDL_PATH = process.env.BUSTAR_HOOK_IDL ?? new URL('../../target/idl/bustar_hook.json', import.meta.url).pathname;
export const hookIdl = JSON.parse(readFileSync(IDL_PATH, 'utf8')) as Idl & { address: string };
export const HOOK_PROGRAM_ID = new PublicKey(hookIdl.address);

const BPF_LOADER_UPGRADEABLE = new PublicKey('BPFLoaderUpgradeab1e11111111111111111111111');
const enc = new TextEncoder();

export const configPda = () =>
  PublicKey.findProgramAddressSync([enc.encode('config')], HOOK_PROGRAM_ID)[0];
export const metaListPda = (mint: PublicKey) =>
  PublicKey.findProgramAddressSync([enc.encode('extra-account-metas'), mint.toBuffer()], HOOK_PROGRAM_ID)[0];
export const entryPda = (mint: PublicKey, wallet: PublicKey) =>
  PublicKey.findProgramAddressSync([enc.encode('whitelist'), mint.toBuffer(), wallet.toBuffer()], HOOK_PROGRAM_ID)[0];
export const programDataPda = () =>
  PublicKey.findProgramAddressSync([HOOK_PROGRAM_ID.toBuffer()], BPF_LOADER_UPGRADEABLE)[0];

export type WhitelistEntry = { mint: PublicKey; wallet: PublicKey; maxBalance: bigint; restricted: boolean };

export class HookClient {
  readonly program: Program;
  readonly conn: Connection;
  constructor(conn: Connection) {
    this.conn = conn;
    // 명령 만들기 · 계정 읽기만 — 서명은 하지 않으므로 지갑 없는 provider.
    const provider = new AnchorProvider(conn, { publicKey: PublicKey.default } as never, { commitment: 'confirmed' });
    this.program = new Program(hookIdl, provider);
  }

  initializeConfig(authority: PublicKey): Promise<TransactionInstruction> {
    return this.program.methods.initializeConfig().accountsStrict({
      authority,
      config: configPda(),
      program: HOOK_PROGRAM_ID,
      programData: programDataPda(),
      systemProgram: SystemProgram.programId,
    }).instruction();
  }

  initializeExtraAccountMetaList(authority: PublicKey, mint: PublicKey): Promise<TransactionInstruction> {
    return this.program.methods.initializeExtraAccountMetaList().accountsStrict({
      authority,
      config: configPda(),
      extraAccountMetaList: metaListPda(mint),
      mint,
      systemProgram: SystemProgram.programId,
    }).instruction();
  }

  addToWhitelist(authority: PublicKey, mint: PublicKey, wallet: PublicKey, maxBalance: bigint = 0n) {
    return this.program.methods.addToWhitelist(wallet, new BN(maxBalance.toString())).accountsStrict({
      authority,
      config: configPda(),
      mint,
      entry: entryPda(mint, wallet),
      systemProgram: SystemProgram.programId,
    }).instruction();
  }

  setLimit(authority: PublicKey, mint: PublicKey, wallet: PublicKey, maxBalance: bigint) {
    return this.program.methods.setLimit(new BN(maxBalance.toString())).accountsStrict({
      authority, config: configPda(), entry: entryPda(mint, wallet),
    }).instruction();
  }

  setRestriction(authority: PublicKey, mint: PublicKey, wallet: PublicKey, restricted: boolean) {
    return this.program.methods.setRestriction(restricted).accountsStrict({
      authority, config: configPda(), entry: entryPda(mint, wallet),
    }).instruction();
  }

  removeFromWhitelist(authority: PublicKey, mint: PublicKey, wallet: PublicKey) {
    return this.program.methods.removeFromWhitelist().accountsStrict({
      authority, config: configPda(), entry: entryPda(mint, wallet),
    }).instruction();
  }

  /** Execute 를 Token-2022 를 거치지 않고 직접 부르는 명령 — 거부(NotTransferring)를 확인하는 시험용. */
  directExecute(sourceToken: PublicKey, mint: PublicKey, destToken: PublicKey, owner: PublicKey,
    sourceOwner: PublicKey, destOwner: PublicKey, amount: bigint) {
    return this.program.methods.execute(new BN(amount.toString())).accountsStrict({
      sourceToken, mint, destinationToken: destToken, authority: owner,
      extraAccountMetaList: metaListPda(mint),
      senderEntry: entryPda(mint, sourceOwner),
      recipientEntry: entryPda(mint, destOwner),
    }).instruction();
  }

  async fetchConfig(): Promise<{ authority: PublicKey } | null> {
    const acc = await this.conn.getAccountInfo(configPda());
    if (!acc) return null;
    return this.program.coder.accounts.decode('config', acc.data) as { authority: PublicKey };
  }

  async fetchEntry(mint: PublicKey, wallet: PublicKey): Promise<WhitelistEntry | null> {
    const acc = await this.conn.getAccountInfo(entryPda(mint, wallet));
    if (!acc) return null;
    const e = this.program.coder.accounts.decode('whitelistEntry', acc.data) as {
      mint: PublicKey; wallet: PublicKey; maxBalance: BN; restricted: boolean;
    };
    return { mint: e.mint, wallet: e.wallet, maxBalance: BigInt(e.maxBalance.toString()), restricted: e.restricted };
  }
}

export function keypairPubkeys(k: Record<string, Keypair>): Record<string, string> {
  return Object.fromEntries(Object.entries(k).map(([n, kp]) => [n, kp.publicKey.toBase58()]));
}
