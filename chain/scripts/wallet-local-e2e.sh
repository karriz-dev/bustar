#!/bin/sh
# 컨테이너 안에서: 로컬 validator → 프로그램 배포 → Config → 가상 원화 mint → 게이트웨이(localnet, 시험용 열쇠)
#   → wallet-e2e main(사용자 지갑 · 배정 일괄 전송 · 사용자 서명 · 백엔드 순서 정산, 하루 상한 4 로 429 까지)
#   → 같은 열쇠로 재시작(restarted: 409 · 재시작 뒤 복호화) → 열쇠 없이(nokey: 503 fail closed) → 다른 열쇠(wrongkey: 422)
#   → 게이트웨이 로그 · 데이터 디렉터리에 암호문 · 시험 열쇠가 남지 않았는지 확인.
# 시험용 열쇠 · 내부 토큰은 이 컨테이너 안에서만 무작위로 만든다(출력 안 함). devnet 열쇠(chain.env)는 쓰지 않는다.
# 실행(호스트):
#   docker run --rm --security-opt seccomp=/workspace/bustar/chain/dev/seccomp-io-uring.json \
#     --ulimit nofile=1000000:1000000 -v /workspace/bustar/chain:/work \
#     -v /root/.config/bustar/solana:/keys:ro -v /root/.config/bustar/solana-programs:/progkeys:ro \
#     -v bustar-cargo:/usr/local/cargo/registry -w /work bustar-solana-dev:a1.2.2-agave4.1.2 sh scripts/wallet-local-e2e.sh
set -eu
LEDGER=/tmp/bustar-ledger
L=http://127.0.0.1:8899
solana-test-validator --reset --quiet --ledger "$LEDGER" >/tmp/validator.log 2>&1 &
VPID=$!
GPID=""
trap 'kill $VPID $GPID 2>/dev/null || true' EXIT
for i in $(seq 1 90); do
  solana cluster-version --url $L >/dev/null 2>&1 && break
  sleep 1
done
echo "validator $(solana cluster-version --url $L)"
solana airdrop 20 "$(solana-keygen pubkey /keys/authority.json)" --url $L >/dev/null
sh scripts/deploy.sh localnet bustar_hook >/dev/null
sh scripts/deploy.sh localnet bustar_distribution >/dev/null
sleep 3
BUSTAR_CLUSTER=localnet node scripts/hook-config.ts
BUSTAR_PAYOUT_MINT="$(BUSTAR_CLUSTER=localnet node scripts/setup-payout-token.ts | sed -n 's/^PAYOUT_MINT=//p')"
export BUSTAR_PAYOUT_MINT
BUSTAR_CHAIN_TOKEN="$(head -c 32 /dev/urandom | od -An -tx1 | tr -d ' \n')"
export BUSTAR_CHAIN_TOKEN
TEST_KEY="$(head -c 32 /dev/urandom | base64)"
OTHER_KEY="$(head -c 32 /dev/urandom | base64)"

start_gw() { # $1 = 열쇠(빈 값이면 열쇠 없음)
  BUSTAR_WALLET_ENCRYPTION_KEY="$1" BUSTAR_WALLET_DAILY_LIMIT=4 BUSTAR_CLUSTER=localnet BUSTAR_DATA_DIR=/tmp/gw-data PORT=8090 \
    node gateway/src/main.ts >>/tmp/gateway.log 2>&1 &
  GPID=$!
  for i in $(seq 1 30); do
    node -e "fetch('http://127.0.0.1:8090/v1/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))" && return 0
    sleep 1
  done
  echo "gateway did not start"; tail -n 20 /tmp/gateway.log; exit 1
}
stop_gw() { kill "$GPID"; wait "$GPID" 2>/dev/null || true; GPID=""; }

rc=0
E2E="env BUSTAR_CLUSTER=localnet BUSTAR_GATEWAY_URL=http://127.0.0.1:8090 node scripts/wallet-e2e.ts"
start_gw "$TEST_KEY"
BUSTAR_E2E_EXPECT_LIMIT=4 $E2E || rc=$?
stop_gw
echo "--- restarted (같은 열쇠)"
start_gw "$TEST_KEY"
BUSTAR_E2E_PHASE=restarted $E2E || rc=$?
stop_gw
echo "--- nokey"
start_gw ""
BUSTAR_E2E_PHASE=nokey $E2E || rc=$?
stop_gw
echo "--- wrongkey"
start_gw "$OTHER_KEY"
BUSTAR_E2E_PHASE=wrongkey $E2E || rc=$?
stop_gw

echo "--- 비밀 흔적 검사(게이트웨이 로그 · 데이터 디렉터리 · 기록)"
TEST_KEY="$TEST_KEY" OTHER_KEY="$OTHER_KEY" node -e '
const fs = require("fs"), path = require("path");
const s = JSON.parse(fs.readFileSync("/tmp/wallet-e2e-secrets.json", "utf8"));
const needles = [process.env.TEST_KEY, process.env.OTHER_KEY, ...Object.values(s.users).map((u) => u.encryptedSecret)].filter(Boolean);
const files = ["/tmp/gateway.log"];
const walk = (d) => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); fs.statSync(p).isDirectory() ? walk(p) : files.push(p); } };
walk("/tmp/gw-data"); walk("target/records");
let hits = 0;
for (const f of files) { const t = fs.readFileSync(f, "utf8"); for (const n of needles) if (t.includes(n)) { hits++; console.log("비밀 흔적:", f); } }
console.log(hits === 0 ? `no secrets in ${files.length} files` : `SECRET LEAK ${hits}`);
process.exit(hits === 0 ? 0 : 1);
' || rc=$?
echo "--- gateway log (tail)"
tail -n 12 /tmp/gateway.log | cut -c1-240
exit $rc
