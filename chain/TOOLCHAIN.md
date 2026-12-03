# BUSTAR 체인 툴체인 (고정)

갱신: 2026-12-04 08:30 KST — T03 에서 실제 devnet 배포 · 로컬 validator 로 확인(판 변경 없음). 로컬 validator 용 seccomp 프로필 추가. 이전: 2026-12-03 최초 고정. 작성: bustar-solanadev

판을 바꾸면 이 파일 · `chain/Dockerfile.dev` · 이미지 태그를 함께 바꾸고, 바꾼 이유를 아래 "바꾼 기록"에 적는다. 호스트에는 아무것도 설치하지 않는다 — 모두 `bustar-solana-dev` 이미지 안에서 돈다.

## 1. 고정한 판

| 구성 | 판 | 근거 |
|---|---|---|
| Anchor CLI · `anchor-lang` · `anchor-spl` | **1.2.2** (2026-10-28, 기본 의존성 묶음 `solana-v3`) | [릴리스](https://github.com/otter-sec/anchor/releases/tag/v1.2.2), [1.2.2 릴리스 노트](https://www.anchor-lang.com/docs/updates/release-notes/1-2-2) — 저장소가 `solana-foundation/anchor` → `otter-sec/anchor` 로 옮겨짐 |
| Agave(Solana) CLI | **4.1.2** (2026-07-10) | Anchor 1.2.2 릴리스 노트 "Recommended Solana Version: 4.1.2, platform-tools v1.57, SBPF v3", [설치 문서](https://github.com/otter-sec/anchor/blob/v1.2.2/docs/content/docs/installation.mdx)의 설치 결과 예시도 `solana-cli 4.1.2` + `anchor-cli 1.2.2`. [Agave 릴리스](https://github.com/anza-xyz/agave/releases/tag/v4.1.2) |
| platform-tools (SBF 컴파일러) | **v1.57** (내장 rustc 1.95.0) | Anchor CLI 기본값 `DEFAULT_TOOLS_VERSION = "v1.57"`([cli/src/lib.rs](https://github.com/otter-sec/anchor/blob/v1.2.2/cli/src/lib.rs)), [AVM platform-tools-map](https://github.com/otter-sec/anchor/blob/v1.2.2/avm/platform-tools-map.toml) |
| SBPF 아키텍처 | **v3** | Anchor CLI 기본값 `DEFAULT_BUILD_ARCH = "v3"`. **devnet 은 v3 만 배포를 받는다** — 아래 2절 |
| Rust (호스트, stable) | **1.95.0** | `anchor-lang` MSRV 1.89([CHANGELOG 1.1.1](https://github.com/otter-sec/anchor/blob/v1.2.2/CHANGELOG.md)). platform-tools v1.57 의 rustc 와 같은 판으로 맞춤 |
| Rust nightly (IDL 빌드 전용) | **nightly-2026-06-10** | Anchor IDL 빌드가 proc-macro2 semver-exempt API 를 써서 nightly 가 필요. [idl-nightly-map.toml](https://github.com/otter-sec/anchor/blob/v1.2.2/avm/idl-nightly-map.toml) 의 proc-macro2 ≥ 1.0.95 값 |
| `spl-transfer-hook-interface` | **2.1.0** | solana-* 3.x 크레이트를 씀 → Anchor 의 `solana-v3` 묶음과 맞음(crates.io 의존성). 공식 예제 [allow-block-list-token/anchor](https://github.com/solana-developers/program-examples/tree/main/tokens/token-2022/transfer-hook/allow-block-list-token/anchor) 가 Anchor 1.2.1 + 이 판 조합 |
| `spl-tlv-account-resolution` | **0.11.x** (Cargo.lock: **0.11.4**) | 위 예제와 같음(예제 0.11.1). solana-* 3.x |
| `spl-discriminator` | **0.5.x** (Cargo.lock: **0.5.2**) | 위 예제와 같음(예제 0.5.1) |
| Node.js | **24.23.0** | 이미지 `node:24.23.0-trixie-slim` 에서 복사 |
| `@solana/web3.js` | **1.99.0** (1.x 최신) | npm `latest` 는 3.2.1(Kit 기반)이지만 `@anchor-lang/core` 1.2.2 가 `^1.69.1`, `@solana/spl-token` 0.4.15 가 peer `^1.95.5` 를 요구 → 1.x 로 고정 |
| `@solana/spl-token` | **0.4.15** | Token-2022 · Transfer Hook 도우미(`createTransferCheckedWithTransferHookInstruction` 등) |
| `@solana/spl-token-metadata` | **0.1.6** | `@solana/spl-token` 0.4.15 의 의존성과 같은 판. TokenMetadata 초기화 · 필드 명령(`createInitializeInstruction` · `createUpdateFieldInstruction` · `pack`) |
| `@anchor-lang/core` (Anchor TS 클라이언트) | **1.2.2** | Anchor 1.x 의 TS 패키지 이름(구 `@coral-xyz/anchor` 는 0.32.1 에서 멈춤). [ts/packages/anchor/package.json](https://github.com/otter-sec/anchor/blob/v1.2.2/ts/packages/anchor/package.json) |
| 베이스 OS | debian:trixie-slim | glibc 2.41 |

이미지 태그: **`bustar-solana-dev:a1.2.2-agave4.1.2`**

내려받는 바이너리는 sha256 으로 고정(GitHub 릴리스 API 의 digest):

| 파일 | sha256 |
|---|---|
| `solana-release-x86_64-unknown-linux-gnu.tar.bz2` (Agave v4.1.2) | `5991d027a686eb419a709a479178b33eb83501e8a2bfbf599a81a286bfcbf770` |
| `anchor-1.2.2-x86_64-unknown-linux-gnu` | `e2c35a973bcfe476f3a89b120e99820f917229faf33d3e71f6625bd94199e741` |
| `platform-tools-linux-x86_64.tar.bz2` (v1.57, cargo-build-sbf 가 받음) | `b0f7af104adf726fff2a6a09ea2eb2f2d2965c92295f4d7388c08d140e0c2b00` (참고 — cargo-build-sbf 가 직접 받으므로 이미지에서 검증하지 않음) |

## 2. devnet 에서 확인한 제약 (2026-12-03, slot ≈ 528,979,000)

- devnet 노드 판: `solana-core 4.5.0-rc.1`(getVersion).
- feature gate(계정 조회로 확인):
  - `enable_sbpf_v3_deployment_and_execution` (`5cC3foj77CWun58pC51ebHFUWavHWKarWyR5UUik7dnC`) — 활성(slot 461,808,000)
  - **`disable_sbpf_v0_v1_v2_deployment` (`B8JJXCy5amZyWG9r7EnUYLwzXSXTxG7GZ1qZ1qggo83g`) — 활성(slot 528,768,000, 약 하루 전)** → v0/v1/v2 로 빌드한 프로그램은 새로 배포할 수 없다. **반드시 `--arch v3`**(Anchor 1.2.2 기본값, 이미지는 `ANCHOR_BUILD_SBF_ARCH=v3` 로도 못 박음).
  - `loader_v3_minimum_extend_program_size`(SIMD-0431, `YbbRLkvenrocjGPGyoQE4wjnvYzTgfsk38NFmcYK7a5`) — 활성. 업그레이드로 프로그램이 커질 때 최소 확장 크기가 적용된다.
- rent: `getMinimumBalanceForRentExemption` 실측 = **(128 + 바이트) × 2,575 lamports**(예: 0바이트 329,600, 300,045바이트 772,945,475). 고전 공식(× 6,960)보다 싸다. 계산은 늘 RPC 실측으로.
- RPC 에어드롭: **닫힘**(`requestAirdrop` → 410 "The RPC faucet is closed on this cluster. Request test SOL at https://faucet.solana.com").
- **2026-12-04 확인**: 이 툴체인으로 빌드한 SBPF v3 .so(264,768 B)가 devnet 에 배포되고 실행된다(`bustar_hook`, slot 529,188,061). 배포 rent 0.682223 SOL = `solana rent 264813`(programdata 45 B 머리 + .so) 과 같음, 버퍼는 남지 않음(`solana program show --buffers` 빈 목록).
- 공용 RPC `api.devnet.solana.com` 은 짧은 간격의 요청 · **웹소켓 구독을 429 로 자주 막는다.** web3.js `confirmTransaction`(웹소켓)은 그때 상태 조회로 넘어가면서 실패 트랜잭션의 err 를 **예외로 던진다**(1차 실행이 이것으로 멈춤). 스크립트 · 게이트웨이는 `getSignatureStatuses` 폴링으로 확정을 확인하고, devnet 에서는 단계 사이에 1.5초를 둔다(`BUSTAR_STEP_DELAY_MS`). 막히면 `SOLANA_RPC_URL` 로 대체 RPC.
- 탐색기(explorer.solana.com · solscan · orb)는 **이 서버의 요청을 429/403 으로 막는다** — 링크 확인은 브라우저로. 서버 쪽 확인은 RPC(`getSignatureStatuses` · `getTransaction` · `getAccountInfo` jsonParsed — 탐색기와 같은 원천)로 한다.

## 3. 고르지 않은 것과 이유

| 후보 | 왜 아닌가 |
|---|---|
| Anchor 1.2.1 + Agave 4.3.2 | 공식 예제 저장소 CI(`.github/workflows/anchor.yml`)의 조합. 동작 근거는 있으나 1.2.2 가 Token-2022 mint 확장 검증 · 계정 안전성 수정을 담고 있고, 1.2.2 의 공식 권장이 4.1.2 라서 1.2.2 + 4.1.2 를 골랐다. **막히면 이 조합으로 바꾼다**(첫 대체안). |
| Anchor 2.0.0-rc.4 | 릴리스 후보(rc), MSRV 1.95. 데모 12일 전에 rc 를 쓰지 않는다. |
| Anchor `solana-v4` 묶음 | `spl-transfer-hook-interface` 최신(2.1.0)이 solana-* 3.x 라서 v4 묶음과 섞인다. |
| `@solana/web3.js` 3.x / `@solana/kit` | Anchor TS 클라이언트와 `@solana/spl-token` 이 web3.js 1.x API 를 요구. |
| Agave 4.4.x / 4.5.x | Anchor 권장 밖. devnet 이 4.5 라도 RPC 는 하위 호환이라 CLI 4.1.2 로 충분 — 2026-12-04 실제 배포 · 실행으로 확인. |

## 4. 쓰는 법

```sh
# 이미지 빌드(약 10분 — platform-tools 530MB 내려받기 포함)
docker build -f /workspace/bustar/chain/Dockerfile.dev \
  -t bustar-solana-dev:a1.2.2-agave4.1.2 /workspace/bustar/chain

# 빌드(키 불필요)
docker run --rm -v /workspace/bustar/chain:/work \
  -v bustar-cargo:/usr/local/cargo/registry -w /work \
  bustar-solana-dev:a1.2.2-agave4.1.2 anchor build

# 배포 등 키가 필요할 때 — 키는 읽기 전용, 클러스터는 늘 devnet 명시
docker run --rm -v /workspace/bustar/chain:/work \
  -v /root/.config/bustar/solana:/keys:ro \
  -v bustar-cargo:/usr/local/cargo/registry -w /work \
  bustar-solana-dev:a1.2.2-agave4.1.2 \
  solana balance --url devnet --keypair /keys/authority.json
```

- 클러스터는 명령마다 `--url devnet`(또는 `Anchor.toml` 의 `cluster = "devnet"`)을 명시한다. mainnet-beta 금지.

### 4.1 작업공간 스크립트 (2026-12-04)

프로그램 키쌍은 **저장소 밖** `/root/.config/bustar/solana-programs/<이름>-keypair.json`(700/600, NAS `bustar/wallet-backup-devnet/solana-programs/` 에 백업). 컨테이너에는 `/progkeys` 로 읽기 전용으로 건다. Anchor 가 `target/deploy/` 에 만드는 임의 키쌍은 쓰지 않는다(빌드 스크립트가 지운다).

```sh
IMG=bustar-solana-dev:a1.2.2-agave4.1.2
RUN="docker run --rm -v /workspace/bustar/chain:/work -v bustar-cargo:/usr/local/cargo/registry -w /work"
KEYS="-v /root/.config/bustar/solana:/keys:ro -v /root/.config/bustar/solana-programs:/progkeys:ro"

$RUN $IMG sh scripts/build.sh                      # anchor build --ignore-keys → .so · IDL
$RUN $IMG npm ci                                   # 스크립트 의존성(package-lock.json)

# 로컬 validator 에서 끝까지(배포 → T03 시나리오 25단계). io_uring 허용 seccomp 필요 — 아래 4.2
$RUN --security-opt seccomp=/workspace/bustar/chain/dev/seccomp-io-uring.json \
  --ulimit nofile=1000000:1000000 $KEYS $IMG sh scripts/local-e2e.sh

# devnet 배포 · 업그레이드(genesis hash 확인 뒤에만 보냄, 업그레이드 권한 = authority)
$RUN $KEYS $IMG sh scripts/deploy.sh devnet bustar_hook

# devnet T03 시나리오(새 mint 를 만든다 — 한 번에 약 0.008 SOL). 기록은 chain/records/
$RUN $KEYS $IMG sh -c 'BUSTAR_CLUSTER=devnet node scripts/t03-spike.ts'
```

- TS 스크립트는 Node 24 의 타입 제거로 바로 돈다(빌드 단계 없음). 그래서 **타입 제거로 안 되는 문법(생성자 매개변수 속성 `constructor(readonly x)`, `enum`, `namespace`)을 쓰지 않는다.** 상대 import 는 `.ts` 확장자까지 적는다.
- 로컬 validator rent 는 고전 값(바이트당 6,960 lamports)이라 devnet(2,575)보다 비싸다 — 비용 어림은 devnet RPC 로.

### 4.2 로컬 validator 와 io_uring

Agave 4.1.2 `solana-test-validator` 는 시작할 때 io_uring 을 **필수로** 확인한다(`assertion failed: io_uring_supported()` 로 멈춤). Docker 기본 seccomp 는 io_uring 을 막는다. 그래서 `chain/dev/seccomp-io-uring.json` = Docker 기본 프로필([moby/profiles](https://github.com/moby/profiles) `seccomp/default.json`, 받은 파일 sha256 `3320527d…5406`)에 `io_uring_setup` · `io_uring_enter` · `io_uring_register` 세 개만 허용으로 더한 것. **로컬 validator 를 띄우는 컨테이너에만** 쓴다(빌드 · devnet 배포 · 게이트웨이에는 쓰지 않는다). `seccomp=unconfined` 는 쓰지 않는다.
- `NO_DNA=1` 이 이미지 기본값 — Anchor CLI 의 대화형 확인을 끈다(파괴적 작업은 여전히 명시 플래그 필요).

## 5. 확인한 것 (2026-12-03)

이미지 `bustar-solana-dev:a1.2.2-agave4.1.2`(ID `9b07d3b770f2`, 풀린 크기 5.61 GB) 빌드 성공. 안에서 찍은 판:

```
anchor-cli 1.2.2
solana-cli 4.1.2 (src:182084b8; feat:c763ae0a, client:Agave)
cargo-build-sbf 4.1.0          # 자체 기본값은 platform-tools v1.54 — Anchor 가 --tools-version v1.57 을 명시해 넘김
rustc 1.95.0 (59807616e 2026-04-14)
rustc 1.98.0-nightly (beae78130 2026-06-09)   # nightly-2026-06-10
node v24.23.0 / npm 11.21.3
~/.cache/solana/v1.57          # platform-tools 미리 받아 둠
```

공식 예제를 이 이미지로 빌드(Anchor 1.2.1 → 1.2.2 로만 바꾸고 dev-dependencies 제거):

| 예제 | 결과 | .so 크기 | SBPF(ELF e_flags) |
|---|---|---|---|
| `tokens/token-2022/transfer-hook/allow-block-list-token/anchor` (`spl-transfer-hook-interface` 2.1.0) | `anchor build` 성공, **IDL 생성 성공**(nightly 경로 동작) | 363,992 B | 3 (v3) |
| `tokens/escrow/anchor` (anchor-spl 토큰 CPI) | `anchor build --no-idl` 성공 | 213,280 B | 3 (v3) |

- 키 파일 6개를 `solana-keygen pubkey` · `solana-keygen verify` 로 확인 — 공개키 일치 · 서명 검증 Success.
- 확인 못 한 것: [solana.com Transfer Hook 가이드](https://solana.com/developers/guides/token-extensions/transfer-hook) — 2026-12-03 두 번 모두 HTTP 429(봇 차단)로 열리지 않음. 같은 조직의 공식 예제 저장소(solana-developers/program-examples)와 Anchor 문서 · 소스로 대신 확인했다. ~~devnet 실제 배포(v3 .so 가 devnet 에 올라가는지)는 SOL 입금 뒤 T03 에서 확인~~ → 2026-12-04 확인(2절).

T03(2026-12-04) — 우리 프로그램 `bustar_hook` 으로:

| 확인 | 결과 |
|---|---|
| `anchor build --ignore-keys` | 성공, .so 264,768 B, ELF e_flags 3(SBPF v3), IDL 생성. Execute 판별자 = SPL 인터페이스 값 `[105,37,101,197,75,251,102,26]` |
| 로컬 validator(Agave 4.1.2, io_uring seccomp) | 배포 성공, T03 시나리오 25단계 모두 기대대로(두 번) |
| devnet | 배포 성공, T03 시나리오 24단계 모두 기대대로(Config 는 1차 실행에서 생성), 24개 서명 모두 finalized · 결과가 기록과 일치 |
| Hook 전송의 CU | TransferChecked 전체 약 80,500(그중 Hook 약 43,400) — 기본 한도 200,000 안 |

## 6. 바꾼 기록

| 날짜 | 무엇 | 이유 |
|---|---|---|
| 2026-12-03 | 최초 고정 | — |
| 2026-12-04 | 판 변경 없음. `@solana/spl-token-metadata` 0.1.6 을 직접 의존성으로 명시, `chain/dev/seccomp-io-uring.json` 추가 | spl-token 0.4.15 가 쓰는 판을 그대로 명시. 로컬 validator 가 io_uring 없이 뜨지 않음(4.2) |
