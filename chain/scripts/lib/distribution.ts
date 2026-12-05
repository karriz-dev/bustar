// bustar_distribution 프로그램 클라이언트 — PDA · 명령 만들기 · 기록 읽기(서명 · 전송은 tx.ts / 게이트웨이 runner).
import { readFileSync } from 'node:fs';
import { AnchorProvider, BN, Program, type Idl } from '@anchor-lang/core';
import { TOKEN_2022_PROGRAM_ID } from '@solana/spl-token';
import { type Connection, PublicKey, SystemProgram, type TransactionInstruction } from '@solana/web3.js';

const IDL_PATH = process.env.BUSTAR_DIST_IDL ?? new URL('../../target/idl/bustar_distribution.json', import.meta.url).pathname;
export const distIdl = JSON.parse(readFileSync(IDL_PATH, 'utf8')) as Idl & { address: string };
export const DIST_PROGRAM_ID = new PublicKey(distIdl.address);

const BPF_LOADER_UPGRADEABLE = new PublicKey('BPFLoaderUpgradeab1e11111111111111111111111');
const enc = new TextEncoder();

export const STATUS = ['open', 'sealed', 'closed', 'cancelled'] as const;
export type DistStatus = (typeof STATUS)[number];

function u64le(v: bigint): Uint8Array {
  const b = new Uint8Array(8);
  new DataView(b.buffer).setBigUint64(0, v, true);
  return b;
}

export const distributionPda = (securityMint: PublicKey, id: bigint) =>
  PublicKey.findProgramAddressSync([enc.encode('distribution'), securityMint.toBuffer(), u64le(id)], DIST_PROGRAM_ID)[0];
export const vaultPda = (distribution: PublicKey) =>
  PublicKey.findProgramAddressSync([enc.encode('vault'), distribution.toBuffer()], DIST_PROGRAM_ID)[0];
export const distProgramDataPda = () =>
  PublicKey.findProgramAddressSync([DIST_PROGRAM_ID.toBuffer()], BPF_LOADER_UPGRADEABLE)[0];

export type HolderRec = { wallet: string; tokenAccount: string; balance: string; amount: string; paid: boolean };
export type DistributionRec = {
  address: string;
  authority: string;
  securityMint: string;
  payoutMint: string;
  vault: string;
  refundTo: string;
  id: string;
  totalAmount: string;
  snapshotSupply: string;
  recordedBalance: string;
  paidAmount: string;
  dust: string;
  refunded: string;
  createdSlot: number;
  sealedSlot: number;
  closedSlot: number;
  maxHolders: number;
  paidCount: number;
  status: DistStatus;
  holders: HolderRec[];
};

type Raw = {
  authority: PublicKey; securityMint: PublicKey; payoutMint: PublicKey; vault: PublicKey; refundTo: PublicKey;
  id: BN; totalAmount: BN; snapshotSupply: BN; recordedBalance: BN; paidAmount: BN; dust: BN; refunded: BN;
  createdSlot: BN; sealedSlot: BN; closedSlot: BN; maxHolders: number; paidCount: number; status: number;
  holders: { wallet: PublicKey; tokenAccount: PublicKey; balance: BN; amount: BN; paid: boolean }[];
};

export class DistributionClient {
  readonly program: Program;
  readonly conn: Connection;
  constructor(conn: Connection) {
    this.conn = conn;
    const provider = new AnchorProvider(conn, { publicKey: PublicKey.default } as never, { commitment: 'confirmed' });
    this.program = new Program(distIdl, provider);
  }

  open(a: {
    authority: PublicKey; funder: PublicKey; securityMint: PublicKey; payoutMint: PublicKey; source: PublicKey;
    id: bigint; totalAmount: bigint; maxHolders: number;
  }): Promise<TransactionInstruction> {
    const distribution = distributionPda(a.securityMint, a.id);
    return this.program.methods
      .openDistribution(new BN(a.id.toString()), new BN(a.totalAmount.toString()), a.maxHolders)
      .accountsStrict({
        authority: a.authority,
        funder: a.funder,
        securityMint: a.securityMint,
        payoutMint: a.payoutMint,
        source: a.source,
        distribution,
        vault: vaultPda(distribution),
        tokenProgram: TOKEN_2022_PROGRAM_ID,
        systemProgram: SystemProgram.programId,
      })
      .instruction();
  }

  snapshot(authority: PublicKey, distribution: PublicKey, securityMint: PublicKey, holderTokenAccounts: PublicKey[]) {
    return this.program.methods.snapshot()
      .accountsStrict({ authority, distribution, securityMint })
      .remainingAccounts(holderTokenAccounts.map((pubkey) => ({ pubkey, isSigner: false, isWritable: false })))
      .instruction();
  }

  pay(authority: PublicKey, distribution: PublicKey, payoutMint: PublicKey, recipient: PublicKey, index: number) {
    return this.program.methods.pay(index).accountsStrict({
      authority, distribution, vault: vaultPda(distribution), payoutMint, recipient, tokenProgram: TOKEN_2022_PROGRAM_ID,
    }).instruction();
  }

  close(authority: PublicKey, distribution: PublicKey, payoutMint: PublicKey, refundTo: PublicKey) {
    return this.program.methods.closeDistribution().accountsStrict({
      authority, distribution, vault: vaultPda(distribution), payoutMint, refundTo, tokenProgram: TOKEN_2022_PROGRAM_ID,
    }).instruction();
  }

  decode(address: PublicKey, data: Buffer): DistributionRec {
    const r = this.program.coder.accounts.decode('distribution', data) as Raw;
    return {
      address: address.toBase58(),
      authority: r.authority.toBase58(),
      securityMint: r.securityMint.toBase58(),
      payoutMint: r.payoutMint.toBase58(),
      vault: r.vault.toBase58(),
      refundTo: r.refundTo.toBase58(),
      id: r.id.toString(),
      totalAmount: r.totalAmount.toString(),
      snapshotSupply: r.snapshotSupply.toString(),
      recordedBalance: r.recordedBalance.toString(),
      paidAmount: r.paidAmount.toString(),
      dust: r.dust.toString(),
      refunded: r.refunded.toString(),
      createdSlot: Number(r.createdSlot.toString()),
      sealedSlot: Number(r.sealedSlot.toString()),
      closedSlot: Number(r.closedSlot.toString()),
      maxHolders: r.maxHolders,
      paidCount: r.paidCount,
      status: STATUS[r.status] ?? 'open',
      holders: r.holders.map((h) => ({
        wallet: h.wallet.toBase58(), tokenAccount: h.tokenAccount.toBase58(), balance: h.balance.toString(),
        amount: h.amount.toString(), paid: h.paid,
      })),
    };
  }

  async fetch(address: PublicKey): Promise<DistributionRec | null> {
    const acc = await this.conn.getAccountInfo(address, 'confirmed');
    if (!acc || !acc.owner.equals(DIST_PROGRAM_ID)) return null;
    return this.decode(address, acc.data);
  }
}
