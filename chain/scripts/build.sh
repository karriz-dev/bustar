#!/bin/sh
# 컨테이너 안에서: anchor build. 프로그램 키쌍은 저장소 밖(/root/.config/bustar/solana-programs)에 있으므로
# Anchor 가 target/deploy 에 만드는 임의 키쌍은 쓰지 않고 지운다(잘못된 주소로 배포하는 일을 막기 위해).
# 게이트웨이가 쓰는 IDL 사본(gateway/idl/)도 함께 갱신한다 — 배포한 프로그램과 같은 IDL 이어야 한다.
set -eu
cd /work
anchor build --ignore-keys "$@"
rm -f target/deploy/*-keypair.json
cp target/idl/bustar_hook.json gateway/idl/bustar_hook.json
cp target/idl/bustar_distribution.json gateway/idl/bustar_distribution.json
ls -l target/deploy/*.so gateway/idl/*.json
