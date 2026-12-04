#!/bin/sh
# 컨테이너 안에서: 로컬 validator → Hook 배포 → Config → 게이트웨이(localnet) → gateway-e2e → 종료.
# devnet 에 쓰기 전에 게이트웨이를 끝까지 돌려 보는 용도. 내부 토큰은 이 컨테이너 안에서만 무작위로 만든다(출력 안 함).
# 실행(호스트):
#   docker run --rm --security-opt seccomp=/workspace/bustar/chain/dev/seccomp-io-uring.json \
#     --ulimit nofile=1000000:1000000 -v /workspace/bustar/chain:/work \
#     -v /root/.config/bustar/solana:/keys:ro -v /root/.config/bustar/solana-programs:/progkeys:ro \
#     -v bustar-cargo:/usr/local/cargo/registry -w /work bustar-solana-dev:a1.2.2-agave4.1.2 sh scripts/gateway-local-e2e.sh
set -eu
LEDGER=/tmp/bustar-ledger
solana-test-validator --reset --quiet --ledger "$LEDGER" >/tmp/validator.log 2>&1 &
VPID=$!
GPID=""
trap 'kill $VPID $GPID 2>/dev/null || true' EXIT
for i in $(seq 1 90); do
  solana cluster-version --url http://127.0.0.1:8899 >/dev/null 2>&1 && break
  sleep 1
done
echo "validator $(solana cluster-version --url http://127.0.0.1:8899)"
solana airdrop 20 "$(solana-keygen pubkey /keys/authority.json)" --url http://127.0.0.1:8899 >/dev/null
sh scripts/deploy.sh localnet bustar_hook >/dev/null
sleep 3  # 새로 배포한 프로그램은 다음 slot 부터 실행된다
BUSTAR_CLUSTER=localnet node scripts/hook-config.ts
BUSTAR_CHAIN_TOKEN="$(head -c 32 /dev/urandom | od -An -tx1 | tr -d ' \n')"
export BUSTAR_CHAIN_TOKEN
BUSTAR_CLUSTER=localnet BUSTAR_DATA_DIR=/tmp/gw-data PORT=8090 node gateway/src/main.ts >/tmp/gateway.log 2>&1 &
GPID=$!
for i in $(seq 1 30); do
  node -e "fetch('http://127.0.0.1:8090/v1/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))" && break
  sleep 1
done
rc=0
BUSTAR_CLUSTER=localnet BUSTAR_GATEWAY_URL=http://127.0.0.1:8090 BUSTAR_E2E_DATA_DIR=/tmp/gw-data \
  node scripts/gateway-e2e.ts || rc=$?
echo "--- gateway log (tail)"
tail -n 45 /tmp/gateway.log
exit $rc
