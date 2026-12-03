#!/bin/sh
# 컨테이너 안에서: 로컬 validator 를 띄우고 → Hook 배포 → T03 시나리오 → validator 종료.
# 실행(호스트):
#   docker run --rm --ulimit nofile=1000000:1000000 \
#     -v /workspace/bustar/chain:/work -v /root/.config/bustar/solana:/keys:ro \
#     -v /root/.config/bustar/solana-programs:/progkeys:ro -v bustar-cargo:/usr/local/cargo/registry \
#     -w /work bustar-solana-dev:a1.2.2-agave4.1.2 sh scripts/local-e2e.sh
set -eu
LEDGER=/tmp/bustar-ledger
solana-test-validator --reset --quiet --ledger "$LEDGER" >/tmp/validator.log 2>&1 &
VPID=$!
trap 'kill $VPID 2>/dev/null || true' EXIT
for i in $(seq 1 90); do
  solana cluster-version --url http://127.0.0.1:8899 >/dev/null 2>&1 && break
  sleep 1
done
echo "validator $(solana cluster-version --url http://127.0.0.1:8899)"
solana airdrop 20 "$(solana-keygen pubkey /keys/authority.json)" --url http://127.0.0.1:8899 >/dev/null
sh scripts/deploy.sh localnet bustar_hook
BUSTAR_CLUSTER=localnet node scripts/t03-spike.ts
