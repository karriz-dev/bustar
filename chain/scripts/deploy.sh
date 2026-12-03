#!/bin/sh
# 컨테이너 안에서: 프로그램 배포 · 업그레이드. 업그레이드 권한 = authority.
#   sh scripts/deploy.sh <localnet|devnet> <프로그램 이름>
# 필요한 마운트: /keys(authority.json, 읽기 전용) · /progkeys(<이름>-keypair.json, 읽기 전용)
# devnet 은 genesis hash 를 확인한 뒤에만 보낸다(mainnet-beta 금지).
set -eu
CLUSTER="$1"; PROG="$2"
DEVNET_GENESIS=EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG
case "$CLUSTER" in
  devnet)   URL="${SOLANA_RPC_URL:-https://api.devnet.solana.com}"
            G="$(solana genesis-hash --url "$URL")"
            [ "$G" = "$DEVNET_GENESIS" ] || { echo "devnet 이 아님: $G" >&2; exit 3; } ;;
  localnet) URL=http://127.0.0.1:8899 ;;
  *) echo "클러스터는 localnet | devnet" >&2; exit 2 ;;
esac
KP="/progkeys/${PROG}-keypair.json"
SO="/work/target/deploy/${PROG}.so"
echo "program=$(solana-keygen pubkey "$KP") so=$(stat -c %s "$SO")B cluster=$CLUSTER"
solana program deploy --url "$URL" --commitment confirmed \
  --keypair /keys/authority.json --fee-payer /keys/authority.json \
  --upgrade-authority /keys/authority.json \
  --program-id "$KP" "$SO"
solana program show --url "$URL" --keypair /keys/authority.json "$(solana-keygen pubkey "$KP")"
