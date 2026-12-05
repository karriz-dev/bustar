// 멱등 기록 · 종목 목록 — 파일 저장(컨테이너 볼륨 /data). 원자적 쓰기(임시 파일 → rename).
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** 트랜잭션 한 건의 결과(체인이 말한 그대로). */
export type TxResult = {
  step: string;
  ok: boolean;
  signature: string | null;
  explorerUrl: string | null;
  commitment: 'confirmed' | 'finalized' | null;
  slot: number | null;
  blockTime: number | null;
  feeLamports: number | null;
  /** true = 사전 시뮬레이션에서 막혀 체인에 남지 않음(서명 없음). */
  preflight: boolean;
  error: ChainError | null;
  logs: string[];
};

export type ChainError = {
  /** 누가 거부했나: token-2022(동결 · 잔고 등) / hook(BUSTAR Transfer Hook) / runtime / gateway / rpc */
  layer: 'token-2022' | 'hook' | 'distribution' | 'associated-token' | 'system' | 'runtime' | 'gateway' | 'rpc';
  code: string;
  /** 체인 로그 그대로(영문) */
  reason: string;
  /** 화면 기본 문구(한국어) — 화면 문구의 정본은 design.md */
  message: string;
  program: string | null;
  customCode: number | null;
  /** Hook 의 BUSTAR_HOOK_REJECT 줄(있으면) */
  hookLog: string | null;
  raw: unknown;
  [k: string]: unknown;
};

export type StepRec = {
  name: string;
  state: 'sent' | 'landed';
  signature: string;
  lastValidBlockHeight: number;
  sentAt: string;
  result?: TxResult;
};

export type OpRecord = {
  key: string;
  op: string;
  requestHash: string;
  status: 'pending' | 'done';
  createdAt: string;
  updatedAt: string;
  /** 여러 단계 작업을 이어 하기 위한 값(예: 새 mint 주소). 비밀값은 넣지 않는다. */
  context: Record<string, string>;
  steps: StepRec[];
  httpStatus?: number;
  response?: Record<string, unknown>;
};

export type SecurityRec = {
  symbol: string;
  name: string;
  mint: string;
  decimals: number;
  supply: string;
  issuer: string;
  createdAt: string;
  origin: 'gateway' | 't03-script';
  idempotencyKey: string | null;
  signatures: string[];
};

/** 게이트웨이가 연 분배 — 체인 기록(Distribution 계정)에 없는 보유자별 지급 서명을 함께 둔다. */
export type DistributionStoreRec = {
  address: string;
  securityMint: string;
  idempotencyKey: string;
  createdAt: string;
  funding: string;
  /** 보유자 index → 그 보유자에게 지급한 트랜잭션 서명 */
  paySignatures: Record<string, string>;
  openSignature: string | null;
  closeSignature: string | null;
};

/** 게이트웨이가 만든 사용자 지갑(§3.12) — 하루 상한 · 중복 확인용. 비밀(평문 · 암호문)은 넣지 않는다. */
export type IssuedWallet = {
  walletRef: string;
  publicKey: string;
  keyVersion: number;
  createdAt: string;
  /** KST 날짜(YYYY-MM-DD) — 하루 상한 */
  day: string;
  idempotencyKey: string;
};

const sha = (s: string) => createHash('sha256').update(s).digest('hex');

function writeAtomic(path: string, data: unknown) {
  const tmp = `${path}.${process.pid}.${Date.now()}.tmp`;
  writeFileSync(tmp, JSON.stringify(data, null, 2) + '\n', { mode: 0o600 });
  renameSync(tmp, path);
}

/** 키 순서를 정렬한 JSON — 같은 요청인지 비교할 때 쓴다. */
export function canonical(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(canonical).join(',')}]`;
  if (v && typeof v === 'object') {
    return `{${Object.keys(v as object).sort()
      .map((k) => `${JSON.stringify(k)}:${canonical((v as Record<string, unknown>)[k])}`).join(',')}}`;
  }
  return JSON.stringify(v ?? null);
}

export const requestHash = (op: string, body: unknown) => sha(`${op}\n${canonical(body)}`);

export class Store {
  readonly dir: string;
  constructor(dir: string) {
    this.dir = dir;
    mkdirSync(join(dir, 'ops'), { recursive: true, mode: 0o700 });
  }

  private opPath(key: string) {
    return join(this.dir, 'ops', `${sha(key).slice(0, 40)}.json`);
  }

  getOp(key: string): OpRecord | null {
    const p = this.opPath(key);
    if (!existsSync(p)) return null;
    return JSON.parse(readFileSync(p, 'utf8')) as OpRecord;
  }

  saveOp(rec: OpRecord) {
    rec.updatedAt = new Date().toISOString();
    writeAtomic(this.opPath(rec.key), rec);
  }

  listSecurities(): SecurityRec[] {
    const p = join(this.dir, 'securities.json');
    return existsSync(p) ? (JSON.parse(readFileSync(p, 'utf8')) as SecurityRec[]) : [];
  }

  /** 이 mint 에 대해 게이트웨이가 건드린 지갑(보유자 조회용 — 공용 devnet RPC 는 getTokenLargestAccounts 를 429 로 막는다). */
  walletsOf(mint: string): string[] {
    const p = join(this.dir, `wallets-${mint}.json`);
    return existsSync(p) ? (JSON.parse(readFileSync(p, 'utf8')) as string[]) : [];
  }

  noteWallets(mint: string, wallets: string[]) {
    const have = this.walletsOf(mint);
    const add = wallets.filter((w) => !have.includes(w));
    if (add.length > 0) writeAtomic(join(this.dir, `wallets-${mint}.json`), [...have, ...add]);
  }

  getDistribution(address: string): DistributionStoreRec | null {
    const p = join(this.dir, 'distributions.json');
    if (!existsSync(p)) return null;
    return (JSON.parse(readFileSync(p, 'utf8')) as DistributionStoreRec[]).find((d) => d.address === address) ?? null;
  }

  addDistribution(rec: DistributionStoreRec) {
    const p = join(this.dir, 'distributions.json');
    const all = (existsSync(p) ? (JSON.parse(readFileSync(p, 'utf8')) as DistributionStoreRec[]) : []).filter((d) => d.address !== rec.address);
    all.push(rec);
    writeAtomic(p, all);
  }

  listIssuedWallets(): IssuedWallet[] {
    const p = join(this.dir, 'wallets-issued.json');
    return existsSync(p) ? (JSON.parse(readFileSync(p, 'utf8')) as IssuedWallet[]) : [];
  }

  addIssuedWallet(rec: IssuedWallet) {
    const all = this.listIssuedWallets().filter((w) => w.walletRef !== rec.walletRef);
    all.push(rec);
    writeAtomic(join(this.dir, 'wallets-issued.json'), all);
  }

  addSecurity(rec: SecurityRec) {
    const all = this.listSecurities().filter((s) => s.mint !== rec.mint);
    all.push(rec);
    writeAtomic(join(this.dir, 'securities.json'), all);
  }
}
