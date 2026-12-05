// 체인 읽기 · 실패 분류. 분류는 체인 로그 · 오류를 그대로 옮기고, 덧붙이는 것은 layer · code · 기본 문구뿐이다.
import { ASSOCIATED_TOKEN_PROGRAM_ID, TOKEN_2022_PROGRAM_ID } from '@solana/spl-token';
import { type Connection, type ParsedAccountData, PublicKey, SystemProgram } from '@solana/web3.js';
import { DIST_PROGRAM_ID, distIdl } from '../../scripts/lib/distribution.ts';
import { HOOK_PROGRAM_ID, type HookClient, hookIdl } from '../../scripts/lib/hook.ts';
import { ata, describeMint } from '../../scripts/lib/security.ts';
import type { ChainError } from './store.ts';

const T22 = TOKEN_2022_PROGRAM_ID.toBase58();
const HOOK = HOOK_PROGRAM_ID.toBase58();
const DIST = DIST_PROGRAM_ID.toBase58();
const ATA_PROG = ASSOCIATED_TOKEN_PROGRAM_ID.toBase58();
const SYSTEM = SystemProgram.programId.toBase58();

/** Token-2022 TokenError 번호 → 코드(자주 만나는 것만, 나머지는 TOKEN_2022_ERROR_<n>). */
const TOKEN_ERRORS: Record<number, string> = {
  0: 'NOT_RENT_EXEMPT', 1: 'INSUFFICIENT_FUNDS', 2: 'INVALID_MINT', 3: 'MINT_MISMATCH', 4: 'OWNER_MISMATCH',
  5: 'FIXED_SUPPLY', 6: 'ALREADY_IN_USE', 9: 'UNINITIALIZED_STATE', 13: 'INVALID_STATE', 16: 'MINT_CANNOT_FREEZE',
  17: 'ACCOUNT_FROZEN', 18: 'MINT_DECIMALS_MISMATCH',
};

/** 화면 기본 문구(한국어). 화면 문구의 정본은 design.md — 백엔드 · 프런트가 code 로 바꿔 써도 된다. */
export const MESSAGES: Record<string, string> = {
  ACCOUNT_FROZEN: '토큰 계정이 동결되어 있습니다(KYC 승인 전). Token-2022 가 먼저 거부했습니다.',
  INSUFFICIENT_FUNDS: '보내는 지갑의 보유 수량이 모자랍니다.',
  SENDER_NOT_WHITELISTED: '보내는 지갑이 이 종목의 화이트리스트에 없습니다. Transfer Hook 이 거부했습니다.',
  RECIPIENT_NOT_WHITELISTED: '받는 지갑이 이 종목의 화이트리스트에 없습니다. Transfer Hook 이 거부했습니다.',
  RECIPIENT_LIMIT_EXCEEDED: '받는 지갑의 보유 한도를 넘습니다. Transfer Hook 이 거부했습니다.',
  SENDER_RESTRICTED: '보내는 지갑의 보유분에 처분제한이 걸려 있습니다. Transfer Hook 이 거부했습니다.',
  NOT_TRANSFERRING: 'Token-2022 전송 밖에서 Hook 검사를 부르려 했습니다.',
  UNAUTHORIZED: '화이트리스트 권한자가 아닌 서명입니다.',
  SNAPSHOT_EXCEEDS_SUPPLY: '스냅샷 잔고 합이 공급량을 넘습니다. 분배 프로그램이 거부했습니다.',
  SUPPLY_CHANGED: '분배를 연 뒤 종목 공급량이 바뀌었습니다. 분배 프로그램이 거부했습니다.',
  DUPLICATE_HOLDER: '같은 보유자 계정을 두 번 기록하려 했습니다. 분배 프로그램이 거부했습니다.',
  ALREADY_PAID: '이미 지급한 보유자입니다. 분배 프로그램이 거부했습니다.',
  NOT_SEALED: '보유자 스냅샷이 끝나지 않아 지급할 수 없습니다. 분배 프로그램이 거부했습니다.',
  CANNOT_CLOSE: '모든 보유자에게 지급하기 전에는 분배를 닫을 수 없습니다.',
  NOT_LANDED: '트랜잭션이 유효 시간 안에 확정되지 않았습니다(체인에 없음). 다시 시도해도 됩니다.',
};

const snake = (name: string) => name.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toUpperCase();
const HOOK_ERRORS: Record<number, string> = Object.fromEntries(
  (hookIdl.errors ?? []).map((e: { code: number; name: string }) => [e.code, snake(e.name)]),
);
const DIST_ERRORS: Record<number, string> = Object.fromEntries(
  (distIdl.errors ?? []).map((e: { code: number; name: string }) => [e.code, snake(e.name)]),
);
/** Anchor 프레임워크 오류(제약 위반 등)는 IDL 에 없다 — 로그의 "Error Code: X" 를 쓴다. */
const anchorCode = (line: string | null) => {
  const m = line ? /Error Code: (\w+)/.exec(line) : null;
  return m ? snake(m[1]) : undefined;
};

const stripLog = (l: string) => l.replace(/^Program log: /, '');

/**
 * 실패한 트랜잭션의 meta.err · 로그 → 누가(layer) 무엇 때문에(code) 거부했는지.
 * 가장 먼저 실패한 프로그램(가장 깊은 호출)을 거부한 쪽으로 본다 — Hook 이 거부하면 Token-2022 도 같은 오류로
 * 실패하지만, 로그에는 Hook 의 실패가 먼저 찍힌다.
 */
export function classifyFailure(logs: string[], err: unknown): ChainError {
  const failLine = logs.find((l) => /^Program \w+ failed: /.test(l)) ?? null;
  const failMatch = failLine ? /^Program (\w+) failed: (.*)$/.exec(failLine) : null;
  const program = failMatch?.[1] ?? null;
  const failMsg = failMatch?.[2] ?? null;

  let customCode: number | null = null;
  const ie = (err as { InstructionError?: [number, unknown] } | null)?.InstructionError;
  if (ie && typeof ie[1] === 'object' && ie[1] && 'Custom' in (ie[1] as object)) {
    customCode = Number((ie[1] as { Custom: number }).Custom);
  } else if (failMsg) {
    const m = /custom program error: 0x([0-9a-f]+)/i.exec(failMsg);
    if (m) customCode = parseInt(m[1], 16);
  }

  const hookLine = logs.find((l) => l.includes('BUSTAR_HOOK_REJECT')) ?? null;
  const anchorLine = logs.find((l) => l.includes('AnchorError')) ?? null;
  const base = { program, customCode, hookLog: hookLine ? stripLog(hookLine) : null, raw: err ?? null };

  if (program === HOOK) {
    const code = (hookLine && /code=([A-Z_]+)/.exec(hookLine)?.[1])
      ?? (customCode !== null ? HOOK_ERRORS[customCode] : undefined)
      ?? anchorCode(anchorLine)
      ?? `HOOK_ERROR_${customCode ?? 'UNKNOWN'}`;
    const reason = anchorLine ? stripLog(anchorLine) : (hookLine ? stripLog(hookLine) : failLine ?? '');
    return { layer: 'hook', code, reason, message: MESSAGES[code] ?? 'Transfer Hook 이 거부했습니다.', ...base };
  }
  if (program === DIST) {
    const code = (customCode !== null ? DIST_ERRORS[customCode] : undefined)
      ?? anchorCode(anchorLine)
      ?? `DISTRIBUTION_ERROR_${customCode ?? 'UNKNOWN'}`;
    const reason = anchorLine ? stripLog(anchorLine) : failLine ?? '';
    const message = code === 'UNAUTHORIZED' ? '종목 운영 권한자가 아닌 서명입니다. 분배 프로그램이 거부했습니다.' : MESSAGES[code];
    return { layer: 'distribution', code, reason, message: message ?? '분배 프로그램이 거부했습니다.', ...base };
  }
  if (program === T22) {
    const code = (customCode !== null ? TOKEN_ERRORS[customCode] : undefined) ?? `TOKEN_2022_ERROR_${customCode ?? 'UNKNOWN'}`;
    const errLine = logs.find((l) => /^Program log: Error: /.test(l));
    const reason = errLine ? errLine.replace(/^Program log: Error: /, '') : failMsg ?? '';
    return { layer: 'token-2022', code, reason, message: MESSAGES[code] ?? 'Token-2022 가 거부했습니다.', ...base };
  }
  if (program === ATA_PROG || program === SYSTEM) {
    const layer = program === ATA_PROG ? 'associated-token' : 'system';
    return { layer, code: `${snake(layer).replace(/-/g, '_')}_ERROR`, reason: failMsg ?? '', message: '계정 생성 단계에서 실패했습니다.', ...base };
  }
  // 명령 밖의 실패(수수료 부족 · blockhash 등) 또는 알 수 없는 프로그램
  const name = err && typeof err === 'object' ? Object.keys(err as object)[0] : null;
  const code = name && name !== 'InstructionError' && /^[A-Za-z]+$/.test(name) ? snake(name) : 'TRANSACTION_FAILED';
  const reason = failLine ?? (typeof err === 'string' ? err.split('\n')[0] : JSON.stringify(err));
  return { layer: 'runtime', code, reason, message: '트랜잭션이 실패했습니다.', ...base };
}

export type MintInfo = Awaited<ReturnType<typeof describeMint>> & {
  hookProgramId: string | null;
  metadata: { name: string; symbol: string; uri: string; additionalMetadata: [string, string][] } | null;
};

/** mint 를 읽고 BUSTAR 종목(Token-2022 + 우리 Hook)인지 본다. 아니면 null 대신 이유를 돌려준다. */
export async function readMint(conn: Connection, mint: PublicKey): Promise<
  { ok: true; info: MintInfo } | { ok: false; reason: 'NOT_FOUND' | 'NOT_TOKEN_2022' | 'NOT_BUSTAR_HOOK' }
> {
  let d: Awaited<ReturnType<typeof describeMint>>;
  try {
    d = await describeMint(conn, mint);
  } catch (e) {
    if (e instanceof Error && e.message.startsWith('mint 를 읽지 못함')) return { ok: false, reason: 'NOT_FOUND' };
    throw e;
  }
  if (d.owner !== T22) return { ok: false, reason: 'NOT_TOKEN_2022' };
  const hookExt = d.extensions.find((e) => e.extension === 'transferHook');
  const hookProgramId = (hookExt?.state as { programId?: string } | undefined)?.programId ?? null;
  const metaExt = d.extensions.find((e) => e.extension === 'tokenMetadata');
  const metadata = metaExt ? metaExt.state as MintInfo['metadata'] : null;
  const info: MintInfo = { ...d, hookProgramId, metadata };
  if (hookProgramId !== HOOK) return { ok: false, reason: 'NOT_BUSTAR_HOOK' };
  return { ok: true, info };
}

export type TokenAccountView = {
  tokenAccount: string;
  exists: boolean;
  owner: string | null;
  balance: string | null;
  state: 'initialized' | 'frozen' | null;
};

/** 토큰 계정 여러 개를 한 번에(getMultipleParsedAccounts). */
export async function readTokenAccounts(conn: Connection, accounts: PublicKey[]): Promise<{ slot: number; views: TokenAccountView[] }> {
  if (accounts.length === 0) return { slot: 0, views: [] };
  // getMultipleAccounts 는 한 번에 100개까지 — 나눠 읽는다(사용자 지갑이 늘면 화이트리스트가 100 을 넘을 수 있다).
  const values: Awaited<ReturnType<Connection['getMultipleParsedAccounts']>>['value'] = [];
  let slot = 0;
  for (let i = 0; i < accounts.length; i += 100) {
    const res = await conn.getMultipleParsedAccounts(accounts.slice(i, i + 100), { commitment: 'confirmed' });
    values.push(...res.value);
    slot = Math.max(slot, res.context.slot);
  }
  const views = accounts.map((pk, i) => {
    const acc = values[i];
    const data = acc?.data as ParsedAccountData | Buffer | undefined;
    if (!acc || !data || !('parsed' in data)) {
      return { tokenAccount: pk.toBase58(), exists: !!acc, owner: null, balance: null, state: null };
    }
    const info = data.parsed.info as { owner: string; tokenAmount: { amount: string }; state: string };
    return {
      tokenAccount: pk.toBase58(), exists: true, owner: info.owner, balance: info.tokenAmount.amount,
      state: info.state === 'frozen' ? 'frozen' as const : 'initialized' as const,
    };
  });
  return { slot, views };
}

export const tokenAccountOf = (mint: PublicKey, owner: PublicKey) => ata(mint, owner);

export type EntryView = { wallet: string; entry: string; maxBalance: string; restricted: boolean };

/** 이 mint 의 화이트리스트 항목 전부 — Hook 프로그램 계정 중 WhitelistEntry 판별자 + mint 로 거른다. */
export async function readWhitelist(conn: Connection, hook: HookClient, mint: PublicKey): Promise<EntryView[]> {
  const disc = (hookIdl.accounts ?? []).find((a: { name: string }) => a.name === 'WhitelistEntry')?.discriminator as number[];
  const res = await conn.getProgramAccounts(HOOK_PROGRAM_ID, {
    commitment: 'confirmed',
    filters: [
      { memcmp: { offset: 0, bytes: Buffer.from(disc).toString('base64'), encoding: 'base64' } },
      { memcmp: { offset: 8, bytes: mint.toBuffer().toString('base64'), encoding: 'base64' } },
    ],
  });
  return res.map(({ pubkey, account }) => {
    const e = hook.program.coder.accounts.decode('whitelistEntry', account.data) as {
      wallet: PublicKey; maxBalance: { toString(): string }; restricted: boolean;
    };
    return { wallet: e.wallet.toBase58(), entry: pubkey.toBase58(), maxBalance: e.maxBalance.toString(), restricted: e.restricted };
  });
}
