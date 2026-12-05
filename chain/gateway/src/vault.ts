// 사용자 지갑(수탁형) — 봉투 암호화. 계약: docs/chain-api.md §3.12.
//
// 게이트웨이는 키쌍을 만들고 ed25519 시드(32바이트)를 AES-256-GCM 으로 싸서 돌려준다. 백엔드가 암호문을 PG 에 저장하고,
// 서명이 필요할 때 다시 넘긴다. 게이트웨이는 평문 · 암호문을 디스크 · 로그 · 멱등 기록에 남기지 않는다
// (같은 멱등 키 재요청에 답하려고 암호문만 메모리에 10분 둔다).
//
// 열쇠 BUSTAR_WALLET_ENCRYPTION_KEY(base64 32바이트)는 deploy/dev/chain.env 에만 있다. 읽은 뒤 process.env 에서 지운다.
// 열쇠가 없거나 꼴이 틀리면 지갑 만들기 · 사용자 서명은 503(fail closed).
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { Keypair, PublicKey } from '@solana/web3.js';
import { GatewayError } from './runner.ts';

export const ALG = 'AES-256-GCM';
export const SECRET_FORMAT = 'ed25519-seed-32';
export const ENCODING = 'base64(nonce12|ciphertext32|tag16)';
const NONCE = 12;
const TAG = 16;
const SEED = 32;
/** 같은 멱등 키 · 같은 walletRef 재요청에 답하려고 암호문을 메모리에 두는 시간. */
export const RETAIN_MS = Number(process.env.BUSTAR_WALLET_RETAIN_MS ?? String(10 * 60_000));
/** 하루(KST) 지갑 생성 상한. 0 = 만들지 않음. */
export const DAILY_LIMIT = (() => {
  const n = Number(process.env.BUSTAR_WALLET_DAILY_LIMIT ?? '30');
  return Number.isInteger(n) && n >= 0 ? n : 30;
})();

// ── 열쇠 ──────────────────────────────────────────────────

/** keyVersion → 열쇠(32바이트). v1 = BUSTAR_WALLET_ENCRYPTION_KEY, vN = BUSTAR_WALLET_ENCRYPTION_KEY_V<N>. */
const keys = new Map<number, Buffer>();
const keyProblems: string[] = [];

function loadKey(envName: string, version: number) {
  const raw = process.env[envName];
  delete process.env[envName];
  if (raw === undefined || raw.trim() === '') return;
  const v = raw.trim();
  const buf = Buffer.from(v, 'base64');
  // base64 꼴 · 길이 확인(값은 어디에도 싣지 않는다)
  if (buf.length !== 32 || buf.toString('base64').replace(/=+$/, '') !== v.replace(/=+$/, '')) {
    keyProblems.push(`${envName}: base64 32바이트가 아님`);
    buf.fill(0);
    return;
  }
  keys.set(version, buf);
}
loadKey('BUSTAR_WALLET_ENCRYPTION_KEY', 1);
for (const name of Object.keys(process.env)) {
  const m = /^BUSTAR_WALLET_ENCRYPTION_KEY_V([0-9]{1,3})$/.exec(name);
  if (m && Number(m[1]) >= 2) loadKey(name, Number(m[1]));
}
/** 새 지갑을 싸는 판. 지금은 1 만. */
export const CURRENT_VERSION = (() => {
  const n = Number(process.env.BUSTAR_WALLET_KEY_VERSION ?? '1');
  return Number.isInteger(n) && n >= 1 ? n : 1;
})();

export function vaultInfo() {
  const key = keys.get(CURRENT_VERSION);
  return {
    configured: !!key,
    alg: ALG,
    keyVersion: CURRENT_VERSION,
    /** 열쇠에서 한 방향으로 뽑은 8자 — 열쇠가 바뀌었는지 · 백업과 같은지 대조용(열쇠가 아니다). */
    keyCheck: key ? createHash('sha256').update('bustar-wallet-keycheck:').update(key).digest('hex').slice(0, 8) : null,
    problems: keyProblems,
  };
}

function requireKey(version: number): Buffer {
  const key = keys.get(version);
  if (key) return key;
  if (!keys.get(CURRENT_VERSION)) {
    throw new GatewayError(503, 'WALLET_KEY_UNAVAILABLE', '지갑 암호화 열쇠가 설정되지 않아 사용자 지갑을 만들거나 서명할 수 없다(fail closed)');
  }
  throw new GatewayError(422, 'WALLET_KEY_VERSION_UNSUPPORTED', `이 게이트웨이에 keyVersion ${version} 열쇠가 없다`, { keyVersion: version });
}

/** 열쇠가 있는지(없으면 503) — 지갑 만들기 앞에서 먼저 본다. */
export function assertConfigured() {
  requireKey(CURRENT_VERSION);
}

export const aadOf = (version: number, walletRef: string, publicKey: string) =>
  `bustar-wallet:v${version}:${walletRef}:${publicKey}`;

export const WALLET_REF_RE = /^[A-Za-z0-9._:\-]{1,128}$/;

/** 새 키쌍을 만들고 시드를 싼다. 시드 버퍼는 지우고 돌려준다. */
export function issueKeypair(walletRef: string): { publicKey: string; encryptedSecret: string; keyVersion: number } {
  const version = CURRENT_VERSION;
  const key = requireKey(version);
  const seed = randomBytes(SEED);
  const kp = Keypair.fromSeed(seed);
  const publicKey = kp.publicKey.toBase58();
  wipeKeypair(kp);
  const nonce = randomBytes(NONCE);
  const cipher = createCipheriv('aes-256-gcm', key, nonce, { authTagLength: TAG });
  cipher.setAAD(Buffer.from(aadOf(version, walletRef, publicKey), 'utf8'));
  const ct = Buffer.concat([cipher.update(seed), cipher.final()]);
  const tag = cipher.getAuthTag();
  seed.fill(0);
  const out = Buffer.concat([nonce, ct, tag]).toString('base64');
  ct.fill(0);
  return { publicKey, encryptedSecret: out, keyVersion: version };
}

export type SignerSpec = { walletRef: string; publicKey: string; encryptedSecret: string; keyVersion: number };

/** 요청의 signer 를 읽는다(꼴만). 값은 오류 문구에 싣지 않는다. */
export function parseSigner(v: unknown): SignerSpec {
  const bad = (msg: string): never => { throw new GatewayError(400, 'INVALID_REQUEST', msg, { field: 'signer' }); };
  if (!v || typeof v !== 'object' || Array.isArray(v)) bad('signer 는 { walletRef, publicKey, encryptedSecret, keyVersion }');
  const s = v as Record<string, unknown>;
  if (typeof s.walletRef !== 'string' || !WALLET_REF_RE.test(s.walletRef)) bad('signer.walletRef 꼴이 틀림');
  if (typeof s.publicKey !== 'string') bad('signer.publicKey 가 필요하다');
  try { new PublicKey(s.publicKey as string); } catch { bad('signer.publicKey 가 올바른 공개키가 아님'); }
  if (typeof s.encryptedSecret !== 'string' || !/^[A-Za-z0-9+/]{40,200}={0,2}$/.test(s.encryptedSecret)) bad('signer.encryptedSecret 꼴이 틀림(base64)');
  const kv = s.keyVersion === undefined ? 1 : s.keyVersion;
  if (typeof kv !== 'number' || !Number.isInteger(kv) || kv < 1) bad('signer.keyVersion 은 1 이상의 정수');
  return { walletRef: s.walletRef as string, publicKey: s.publicKey as string, encryptedSecret: s.encryptedSecret as string, keyVersion: kv as number };
}

/** 멱등 비교에 쓰는 signer 모습 — 암호문은 뺀다(다시 쌌다고 다른 요청이 되지 않게). */
export function signerHashView(v: unknown): unknown {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return v;
  const s = v as Record<string, unknown>;
  return { walletRef: s.walletRef ?? null, publicKey: s.publicKey ?? null, keyVersion: s.keyVersion ?? 1 };
}

/**
 * 암호문을 메모리에서만 풀어 키쌍을 만든다. 공개키가 맞는지 확인한다.
 * 돌려준 wipe() 를 반드시 부른다(시드 · 비밀키 버퍼를 0 으로 — 가능한 만큼).
 */
export function openSigner(spec: SignerSpec, expected: PublicKey): { kp: Keypair; wipe: () => void } {
  const key = requireKey(spec.keyVersion);
  if (spec.publicKey !== expected.toBase58()) {
    throw new GatewayError(422, 'WALLET_PUBLIC_KEY_MISMATCH', 'signer.publicKey 가 보내는 지갑(from)과 다르다');
  }
  const blob = Buffer.from(spec.encryptedSecret, 'base64');
  if (blob.length !== NONCE + SEED + TAG) {
    throw new GatewayError(422, 'WALLET_DECRYPT_FAILED', '암호문 길이가 맞지 않는다');
  }
  let seed: Buffer;
  try {
    const d = createDecipheriv('aes-256-gcm', key, blob.subarray(0, NONCE), { authTagLength: TAG });
    d.setAAD(Buffer.from(aadOf(spec.keyVersion, spec.walletRef, spec.publicKey), 'utf8'));
    d.setAuthTag(blob.subarray(NONCE + SEED));
    seed = Buffer.concat([d.update(blob.subarray(NONCE, NONCE + SEED)), d.final()]);
  } catch {
    blob.fill(0);
    throw new GatewayError(422, 'WALLET_DECRYPT_FAILED', '암호문을 풀지 못했다 — 암호문 · walletRef · publicKey · keyVersion · 열쇠 중 하나가 다르다');
  }
  blob.fill(0);
  const kp = Keypair.fromSeed(seed);
  seed.fill(0);
  if (!kp.publicKey.equals(expected)) {
    wipeKeypair(kp);
    throw new GatewayError(422, 'WALLET_PUBLIC_KEY_MISMATCH', '풀어낸 키의 공개키가 signer.publicKey 와 다르다');
  }
  return { kp, wipe: () => wipeKeypair(kp) };
}

/** web3.js Keypair 안쪽 비밀키 버퍼를 0 으로(가능한 만큼 — secretKey 게터는 복사본을 준다). */
function wipeKeypair(kp: Keypair) {
  const inner = (kp as unknown as { _keypair?: { secretKey?: Uint8Array } })._keypair;
  inner?.secretKey?.fill(0);
}

// ── 메모리에만 두는 발급 결과(10분) ───────────────────────────

type Retained = { publicKey: string; encryptedSecret: string; response: Record<string, unknown>; at: number };
const retained = new Map<string, Retained>();

function sweep() {
  const now = Date.now();
  for (const [k, v] of retained) if (now - v.at > RETAIN_MS) retained.delete(k);
}

/** 발급 결과를 메모리에 둔다. 처음 둔 시각에서 RETAIN_MS 가 지나면 사라진다(응답을 고쳐 넣어도 시각은 그대로). */
export function retain(walletRef: string, publicKey: string, encryptedSecret: string, response: Record<string, unknown>) {
  sweep();
  const prev = retained.get(walletRef);
  retained.set(walletRef, { publicKey, encryptedSecret, response, at: prev && prev.publicKey === publicKey ? prev.at : Date.now() });
}

export function recall(walletRef: string): Retained | null {
  sweep();
  return retained.get(walletRef) ?? null;
}

// ── 하루 상한(KST) ─────────────────────────────────────────

export function kstDay(t = Date.now()): string {
  return new Date(t + 9 * 3600_000).toISOString().slice(0, 10);
}

export function resetsAt(t = Date.now()): string {
  const d = new Date(`${kstDay(t)}T00:00:00+09:00`).getTime() + 24 * 3600_000;
  return new Date(d + 9 * 3600_000).toISOString().replace('Z', '').slice(0, 19) + '+09:00';
}
