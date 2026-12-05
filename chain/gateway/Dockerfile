# syntax=docker/dockerfile:1.7
#
# BUSTAR 체인 게이트웨이(bustar-chain) 실행 이미지 — Node 24, 빌드 단계 없음(타입 제거로 .ts 를 바로 실행).
# 컨텍스트는 chain/ 이다(scripts/lib 를 함께 쓰므로). 무엇이 들어가는지는 gateway/Dockerfile.dockerignore 가 정한다.
#   docker build -f /workspace/bustar/chain/gateway/Dockerfile -t bustar-chain:dev /workspace/bustar/chain
# 키 · 내부 토큰은 이미지에 넣지 않는다 — 실행할 때 /keys(읽기 전용) · env 로 받는다.
# 판은 chain/TOOLCHAIN.md 와 같아야 한다.
FROM node:24.23.0-trixie-slim

ENV NODE_ENV=production \
    BUSTAR_CLUSTER=devnet \
    BUSTAR_KEYS_DIR=/keys \
    BUSTAR_DATA_DIR=/data \
    BUSTAR_HOOK_IDL=/app/gateway/idl/bustar_hook.json \
    BUSTAR_DIST_IDL=/app/gateway/idl/bustar_distribution.json \
    PORT=8090

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund \
 && npm cache clean --force

COPY scripts/lib ./scripts/lib
COPY gateway/src ./gateway/src
COPY gateway/idl ./gateway/idl
COPY gateway/known-mints.json gateway/replays.json gateway/payout-token.json ./gateway/

# 지갑 키 파일(/root/.config/bustar/solana, 700/600 root)을 읽어야 하므로 root 로 돈다 —
# compose 에서 cap_drop ALL · no-new-privileges · read_only 로 묶는다.
EXPOSE 8090
CMD ["node", "--disable-warning=ExperimentalWarning", "gateway/src/main.ts"]
