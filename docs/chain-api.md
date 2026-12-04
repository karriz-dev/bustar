# BUSTAR 체인 게이트웨이 계약 · 배포 기록

갱신: 2026-12-04 09:05 KST — **T01(sol) 게이트웨이 · T27 계약 완성**: `chain/gateway` 구현, compose `bustar-chain` 기동(127.0.0.1:18410, 내부 토큰), **게이트웨이를 거쳐 devnet 에서 발행 · KYC 승인 · 인가 전송 성공 · 비인가 전송 Hook 거부 · KYC 전 받기 Token-2022 거부 · 철회** 서명(2.2), 계약 §3 전체(요청 · 응답 · 오류 · 멱등 · 대체 기록 · 데모 리셋). 이전: 2026-12-04 08:30 T03 스파이크 완료 · 2026-12-03 최초 작성. 작성 · 관리: bustar-solanadev

- 이 문서는 **백엔드 ↔ 체인 게이트웨이(`bustar-chain`) 계약**과 **devnet 에 실제로 남은 것(주소 · 서명)의 정본**이다. 백엔드는 §3 만 보고 체인 클라이언트를 짠다.
- 클러스터는 **devnet 만** 쓴다(genesis hash `EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG`). mainnet-beta 에는 아무것도 보내거나 배포하지 않는다. 스크립트는 genesis hash 를 확인한 뒤에만 보낸다.
- 표의 값은 실제 RPC 로 확인한 것만 적는다. 확인하지 못한 것은 "미확인"으로 적는다.
- **탐색기 화면은 이 서버에서 열어 보지 못했다** — explorer.solana.com · solscan · orb 가 이 서버의 요청을 429/403(봇 차단)으로 막는다. 같은 데이터(트랜잭션 상태 · 로그 · mint 확장)는 RPC `finalized` 로 확인했다. 브라우저로 링크를 여는 확인이 남아 있다.
- 툴체인 판은 `chain/TOOLCHAIN.md`. 실행 기록(서명 · 로그 전문 · 게이트웨이 응답 전문)은 `chain/records/`.

## 1. 배포 기록

### 1.1 지갑 (devnet)

키쌍 파일은 저장소 밖 `/root/.config/bustar/solana/<이름>.json`(디렉터리 700, 파일 600). 게이트웨이 컨테이너에는 읽기 전용으로만 건다. **이 문서에는 공개키만 적는다.** 백업: NAS `bustar/wallet-backup-devnet/solana/`(사용자, 2026-12-03). 2026-12-04 게이트웨이 작업에서 새 키쌍은 만들지 않았다(종목 mint 키쌍은 생성 트랜잭션에만 쓰고 저장하지 않는다 — 모든 권한이 authority 라 다시 쓸 일이 없다).

| 이름 | 공개키 | 역할 | 잔액(SOL) · 확인 시각 |
|---|---|---|---|
| authority | `3FPa6eidnYAjtFc3um6MK1aBiFYBX1isudtg3Jc2UjL8` | 프로그램 배포 · 업그레이드 권한, mint · freeze 권한, Hook Config 권한자(화이트리스트 관리), PermanentDelegate, 메타데이터 수정 권한, **수수료 지불(모든 트랜잭션의 fee payer)**. 다른 지갑에 SOL 을 나눠 준다 | **5.0427974** · 2026-12-04 09:00 KST(게이트웨이 `/v1/status` · RPC finalized 같은 값) |
| issuer | `Ff7UNND2HSiLfKN5nVit9wcxyyn5dHrqP7Gag4sjVEK9` | 발행인(최초 배정분 보유 · 인가 전송의 송신자) | 0.05 · 2026-12-04 09:00 KST |
| investor-a | `6oMQ6S35NtNLfeYhTt6hXUY8dhwKGV6yB5wsuU8RsPKN` | KYC 완료 투자자 A | 0.05 · 2026-12-04 09:00 KST |
| investor-b | `6LRDxK89bj9P1LDix41TxWsoZiVtpDgE24mFUDVHdz8g` | KYC 완료 투자자 B | 0.05 · 2026-12-04 09:00 KST |
| investor-x | `ALRdkSv6wgCdpkhnfrhgZMV5mN5nK9Ssa75xwoZQuUr9` | 비인가 지갑(화이트리스트 밖 — Transfer Hook 거부 시연) | 0.049995 · 2026-12-04 09:00 KST (T03 의 권한 없는 화이트리스트 시도 1건 수수료) |
| treasury | `4wy3cB4KDyZ1jmFFwvtYvq51KPNdjUGsNfZLtFMh7MEG` | 분배 원천(devnet 가상 원화 토큰 보유 — T12) | 0.05 · 2026-12-04 09:00 KST |

탐색기: `https://explorer.solana.com/address/<공개키>?cluster=devnet`

잔액 확인: `solana balance <공개키> --url devnet`(개발 이미지 안에서) 또는 게이트웨이 `GET /v1/status`. RPC 에어드롭은 닫혀 있음(410).

#### SOL 입금 · 분배 기록

| 날짜(KST) | 무엇 | 양(SOL) | 서명 | 상태 |
|---|---|---|---|---|
| 2026-12-04 08:00 | 사용자 → authority | 6 | `4Xv36As2mjqrBQuFJyBYVtsBLhWNgKcacNBWdE7Wb363BXuh5rgRxqE34JTjJ87RJMuRkymFp3jpoBeSaTrD1mBy` | finalized, Status Ok(`solana confirm -v` 로 확인) |
| 2026-12-04 08:12 | authority → issuer | 0.05 | `4hmzv98t8p2D8Bv4ufTXe2RapHa26f3BYncc6Qu4JywqzauwWB65cwWHEJUprT1C1JRJVS4Y9dyJreF9k2TeaiN6` | confirmed, 잔액으로 확인 |
| 2026-12-04 08:12 | authority → investor-a | 0.05 | `5Z6dj2ST8CdaKBzUWrV6AJi3i3Na761FwGkJECy6errLPsTqVDaUz8apjZvpm3tMGdUUGd7ZHysW7XDqqtuomDFg` | confirmed, 잔액으로 확인 |
| 2026-12-04 08:12 | authority → investor-b | 0.05 | `5t56wXMS3gvUKKigrtav4TxcY59bG95hjy1N62bqArUghPkNaTweLF14vfUFuUqfY4NA3Mhyj7YEVdCYoBPKJNcb` | confirmed, 잔액으로 확인 |
| 2026-12-04 08:12 | authority → investor-x | 0.05 | `46VCb63mCXMWAjSoydyC3aGJuUUe4uJ4BedgAukv8ingRwhNLa5HGJov2DtVjYrDTfiRTc37D1dfZFYPu47DZqJf` | confirmed, 잔액으로 확인 |
| 2026-12-04 08:12 | authority → treasury | 0.05 | `2D5jwqUuWZKtLZt7pm2Jo4ikP8m7XLk9X4E4UVfG1rmaYS9qhFukEhKHDhF9iG3YmmaMAkksMTm3axhVQvoQAwzr` | confirmed, 잔액으로 확인 |

### 1.1.1 SOL 예산 (2026-12-03 계산 · 2026-12-04 실제 반영)

devnet rent 실측: (128 + 바이트) × 2,575 lamports(로컬 validator 는 고전 값 × 6,960 이라 더 비싸다 — 로컬 rent 로 devnet 비용을 어림하지 않는다).

| 항목 | 예산 SOL | 실제 SOL(2026-12-04) |
|---|---|---|
| Hook 배포(programdata + program, 잠김) | 1.0309 | **0.6826**(.so 264,768 B — 0.682223 + 0.000422) + 배포 수수료 0.0013 |
| 분배 배포(잠김) | 0.7734 | — (T12) |
| 업그레이드 버퍼(일시, 돌려받음) | 1.0304 | — (Hook 업그레이드 때 약 0.683 이 잠시 든다) |
| 업그레이드 확장 4회 | 0.1055 | — |
| 새 프로그램 ID 재배포 여유 1회 | 1.0309 | — |
| 계정 rent(mint · 메타 목록 · 토큰 계정 · 화이트리스트 · 분배 기록) | 0.4852 | T03 두 번 실행 0.0156(Config · mint 2개 · 토큰 계정 8개 · 항목 8개 · 수수료 포함) + **게이트웨이 devnet 확인 1회 0.00756235**(mint 1 · 메타 목록 · 토큰 계정 4 · 항목 4 · 트랜잭션 16건 수수료) |
| 수수료 | 0.1200 | 위에 포함 |
| 다른 지갑 5개 × 0.05 | 0.2500 | 0.2500 + 수수료 0.000025 |
| 합계 | 4.83(×1.2 = 5.79) | **0.9572** 사용, **5.0428 남음** |

**데모 1회분(새 mint 로 발행 · KYC 3명 · 전송 몇 건) ≈ 0.0076 SOL**(실측). 남은 5.04 SOL 로 분배 프로그램 배포(약 0.5~0.8) · Hook 업그레이드 버퍼(약 0.68, 돌려받음) · 리허설 수백 회를 덮는다. **지금 추가 SOL 은 필요 없다.**

### 1.2 프로그램

| 이름 | 프로그램 ID | 배포일 | 업그레이드 권한 | 이유 · 메모 |
|---|---|---|---|---|
| bustar_hook (Transfer Hook · 화이트리스트) | `igLsyugv3Pf9tuijnfjMQyHNFh148ETGKrSzikkMbTa` | 2026-12-04 08:24:55 KST, slot 529,188,061 | authority `3FPa6eidnYAjtFc3um6MK1aBiFYBX1isudtg3Jc2UjL8`(2026-12-04 09:00 게이트웨이 `/v1/status` 가 ProgramData 에서 다시 읽음) | ProgramData `8QT59dtNhSyrByBt2qK4BzYXbV9Ko8guzhNhi5MTPS3D`, 264,768 B, SBPF v3. 소스 `chain/programs/bustar_hook`. 키쌍은 저장소 밖 `/root/.config/bustar/solana-programs/bustar_hook-keypair.json`(700/600) + NAS `bustar/wallet-backup-devnet/solana-programs/`(700/600, 해시 일치). IDL 사본 `chain/gateway/idl/bustar_hook.json`(sha256 `61fdcddd…a32a`, `target/idl` 과 같음) |
| bustar_distribution (분배) | 미배포 | — | authority | T12 |

Hook 의 고정 주소(devnet):

| 무엇 | 주소 | 시드 |
|---|---|---|
| Config(권한자 = authority) | `6hHJi2iKaf8QxN8Cd89rmofCbSZMSpTRJQnnpdbSK2Jf` | `["config"]` |
| ExtraAccountMetaList | mint 마다(1.3 표) | `["extra-account-metas", mint]` |
| 화이트리스트 항목 | mint · 지갑마다 | `["whitelist", mint, 지갑]` |

재배포 · 업그레이드 이력:

| 날짜(KST) | 프로그램 | 프로그램 ID | 무엇 · 이유 | 서명 |
|---|---|---|---|---|
| 2026-12-04 08:24:55 | bustar_hook | `igLsyugv3Pf9tuijnfjMQyHNFh148ETGKrSzikkMbTa` | 최초 배포(T03) | `4PVDssCLpjdsAjs1FR5XH55yf7hMTXaexBkkA9TwqfJWWf6WwxVeV6ERJFYVNyw9WJwXJ8SqRTNXkuUoycTcHiM6`(finalized) |
| 2026-12-04 08:25:07 | bustar_hook | 〃 | Config 생성(업그레이드 권한자만 가능) | `5qdFT1751rGjPuJf8jUXezrdKTYwaPjEV75fwzYKMhTj8pHyGLXEKwNT6MJrnWahXZbSeFU8ppWhbN2HbdWQ9YuD`(finalized) |

게이트웨이 작업(2026-12-04)에서는 프로그램을 다시 배포하지 않았다.

### 1.3 Mint

| 종목 | mint | 확장 | decimals · 발행량 | 메모 |
|---|---|---|---|---|
| **WAVE-27 (게이트웨이 확인 mint — 2026-12-04 09:00 기준 개발용 기본)** | `GjWbinJBLBW9WSASXidcEg2rEGpCgAGGV4XdDcG21Tpw` | TransferHook(→ `igLsyugv…`) · DefaultAccountState(**frozen**) · MetadataPointer · PermanentDelegate(→ authority) + TokenMetadata — RPC finalized 로 확인 | 0 · **40,000**(공급량 40,000) | 2026-12-04 08:56:16 KST, `POST /v1/securities` 로 발행. ExtraAccountMetaList `4ppFxPhfHYZgZ1GRbbs33WPTvN4VkbSuLasHgYNni1PH`. 메타데이터는 T03 과 같음. [탐색기](https://explorer.solana.com/address/GjWbinJBLBW9WSASXidcEg2rEGpCgAGGV4XdDcG21Tpw?cluster=devnet) |
| WAVE-27 (T03 스파이크 mint) | `7HBnqN7r6KyasLrBqMv5y7JQCauCvkkThsbNDKWks57w` | 같음 | 0 · 40,000 발행 → **현재 39,999**(PermanentDelegate 소각 시험 1주) | 2026-12-04 08:27 KST. mint · freeze 권한 = authority(발행량을 체인에서 잠그지 않음). 메타데이터: name `WAVE-27 광안리 썸머 웨이브 페스티벌`, symbol `WAVE-27`, uri = 공시 링크, 추가 필드 `disclosure` · `notice`(가상 데이터 · 모의 연동 · 원금 비보장 (devnet 시연)) · `unit`(1 token = 1주 = 10,000원). 게이트웨이 `GET /v1/securities` 에 `origin: "t03-script"` 로 나온다. [탐색기](https://explorer.solana.com/address/7HBnqN7r6KyasLrBqMv5y7JQCauCvkkThsbNDKWks57w?cluster=devnet) |
| WAVE-27 (1차 실행, 버림) | `7A2ggziWQCXVr4MkPfXSiHPVvBkkpsSNBSSWRXQEGtzN` | 같음 | 0 · 40,000 | 스크립트 확인 처리 오류로 중간에 멈춘 실행의 mint. investor-a 처분제한이 켜진 채 남음. 쓰지 않는다(`chain/records/devnet-t03-run1-aborted.json`) |
| 가상 원화(분배용) | 미발행 | — | 미정 | T12. "가상" 표시, 실제 원화 아님 |

공시 링크 `https://bustar.carl-lee.dev/disclosures/WAVE-27` 은 **자리표시**다(그 경로의 화면은 아직 없다). 메타데이터 수정 권한(authority)으로 바꿀 수 있다. 발행할 때 `uri` 로 다른 값을 넘겨도 된다.

게이트웨이 확인 mint `GjWbin…` 의 보유 상태(2026-12-04 09:00 KST, 게이트웨이 `GET /v1/securities/{mint}/holders`, slot 529,197,033):

| 지갑 | 토큰 계정 | 잔고 | 계정 상태 | 화이트리스트 |
|---|---|---|---|---|
| issuer | `XjcHvdoXZmF23wZ6qF8iKdg2LpHPutYdVqdkMtKdrtA` | 39,850 | 동결 해제 | 등록(한도 없음) |
| investor-a | `YrxAFW8Na6nwsvmr5YDNGgR89DdCJ9Rim7QriiuXKKU` | 100 | 동결 해제 | 등록(철회 뒤 재등록) |
| investor-b | `BkhaAJva4WamknYHzWE5E3YeBxdizivrTrqaa21Bw8Q2` | 50 | 동결 해제 | 등록 |
| investor-x | `6t3cQtTF6SsmhV7LK2Gyk5smwz1SpXeKtJf47jRCLhLc` | 0 | **동결 해제(화이트리스트 밖)** | 없음 |

T03 mint `7HBnqN…` 의 보유 상태(2026-12-04 08:28 KST): issuer 39,850 · investor-a 99 · investor-b 50 · investor-x 0(동결 해제, 화이트리스트 밖). 토큰 계정 주소는 `chain/records/devnet-t03-2026-12-04T0828.json`.

## 2. 데모 기록 (미리 실행한 서명 — 대체 경로)

라이브가 막힐 때 `source: "replay"` 로 돌려줄 서명. 실패 트랜잭션도 실제로 devnet 에 남은 것만 적는다. 게이트웨이는 이 기록을 `GET /v1/replays/{scene}` 로 돌려준다(§3.8) — 파일은 `chain/gateway/replays.json`, 만든 뒤 RPC 로 **모든 서명이 finalized 이고 성공/실패가 기록과 같음**을 확인했다(`verified`). 12-13 리허설 때 분배 · 소각까지 한 mint 로 다시 남긴다(T20).

### 2.1 핵심 장면 (게이트웨이 경유, 2026-12-04, mint `GjWbin…`)

| 장면(`scene`) | 결과 | 서명 | 탐색기 | 실행 시각(KST, 체인 blockTime) |
|---|---|---|---|---|
| `security-create` 종목 mint 발행 — ① mint 생성(확장 4개 + 메타데이터) | 성공 | `5FctdP8hHJYmXTcn1h9nHUwBSJ5GQew1Pwi7K9KDcqcGZfE9YhxKH6nGecMBEgHGQYpXyj6SgauhfTfqxpuPCToQ` | [tx](https://explorer.solana.com/tx/5FctdP8hHJYmXTcn1h9nHUwBSJ5GQew1Pwi7K9KDcqcGZfE9YhxKH6nGecMBEgHGQYpXyj6SgauhfTfqxpuPCToQ?cluster=devnet) · [mint](https://explorer.solana.com/address/GjWbinJBLBW9WSASXidcEg2rEGpCgAGGV4XdDcG21Tpw?cluster=devnet) | 08:56:16 |
| 〃 ② 추가 필드 + Hook 메타 목록 | 성공 | `4GTVMxTm1sT231t12mQjYdBWxvcuXD7Q6eV75QXk57cZ3LrVr7CQ8xNnjHXgckkGguxaCis7Cpes3tXNC2MjQdVb` | [tx](https://explorer.solana.com/tx/4GTVMxTm1sT231t12mQjYdBWxvcuXD7Q6eV75QXk57cZ3LrVr7CQ8xNnjHXgckkGguxaCis7Cpes3tXNC2MjQdVb?cluster=devnet) | 08:56 |
| 〃 ③ 발행인 KYC(동결 해제 + 화이트리스트) | 성공 | `NuFSrio6YeDWZwYUnBYxH2vNyuwTU9X1ubRENEoYJXQnopkEiSFPuZ75PUj9BjojoFEPgcAF6tpwVBuPb8mmbb9` | [tx](https://explorer.solana.com/tx/NuFSrio6YeDWZwYUnBYxH2vNyuwTU9X1ubRENEoYJXQnopkEiSFPuZ75PUj9BjojoFEPgcAF6tpwVBuPb8mmbb9?cluster=devnet) | 08:56 |
| 〃 ④ 40,000 발행(issuer) | 성공 | `3bdghCXjMBmuAebgzdqmo3FrmbLFWzKrMEvQuTTepX98YVzR4mLWuCjqLcgAgfgfpj5tRqgiVxpq2TBosvXuWHXw` | [tx](https://explorer.solana.com/tx/3bdghCXjMBmuAebgzdqmo3FrmbLFWzKrMEvQuTTepX98YVzR4mLWuCjqLcgAgfgfpj5tRqgiVxpq2TBosvXuWHXw?cluster=devnet) | 08:56 |
| `kyc-approve` investor-a KYC 승인(토큰 계정 + 동결 해제 + 화이트리스트, 한 트랜잭션) | 성공 | `3Hd8eyMgf8tUQ5CiQgt1BuYgGx8ZhfWaRzf94dUwv3QZ6zZuTbdXr5gs3H62kUCD88v7LafDSB7EbYRcvfVR6LB` | [tx](https://explorer.solana.com/tx/3Hd8eyMgf8tUQ5CiQgt1BuYgGx8ZhfWaRzf94dUwv3QZ6zZuTbdXr5gs3H62kUCD88v7LafDSB7EbYRcvfVR6LB?cluster=devnet) | 08:56:22 |
| `transfer-authorized` 인가 전송 issuer → investor-a 100주 | 성공 — 로그 `BUSTAR_HOOK_PASS` | `2JZxPAieLeQKNAjAFd4vfMBT1kedDPdGBGQ2uu1KDFiJmVwSWy5ujYs48DE4bAAM27ygyEfJeAf42r2iphCiJze9` | [tx](https://explorer.solana.com/tx/2JZxPAieLeQKNAjAFd4vfMBT1kedDPdGBGQ2uu1KDFiJmVwSWy5ujYs48DE4bAAM27ygyEfJeAf42r2iphCiJze9?cluster=devnet) | 08:56:26 |
| `token-account-thaw-only` investor-x 토큰 계정 + 동결만 해제 | 성공 | `5jqMr5o4rzAK6GvbY1FeTbpU3yrZmP3aqibVGMtHnNjtWFXKHRueNHNcxPYqGqkYYdUrEt5JKtZpFZfmpXAFYK1n` | [tx](https://explorer.solana.com/tx/5jqMr5o4rzAK6GvbY1FeTbpU3yrZmP3aqibVGMtHnNjtWFXKHRueNHNcxPYqGqkYYdUrEt5JKtZpFZfmpXAFYK1n?cluster=devnet) | 08:56:29 |
| **`transfer-unauthorized` 비인가 전송 issuer → investor-x 10주** | **실패 — Transfer Hook 거부** `layer: hook`, `RECIPIENT_NOT_WHITELISTED`(6001, 0x1771), 로그 `BUSTAR_HOOK_REJECT code=RECIPIENT_NOT_WHITELISTED wallet=ALRdkSv6… amount=10`. 잔고 변화 없음 | `3qKFW6BVhX2vCUBFjqsXDtMrzFiNZFiJAwuuhU8321tX59XTEkZS1aqMeHSXDsqiwD2dWj9dVQttURmZB3oW75o7` | [tx](https://explorer.solana.com/tx/3qKFW6BVhX2vCUBFjqsXDtMrzFiNZFiJAwuuhU8321tX59XTEkZS1aqMeHSXDsqiwD2dWj9dVQttURmZB3oW75o7?cluster=devnet) | 08:56:34 |
| **`transfer-frozen` KYC 전 issuer → investor-b 50주**(받는 계정을 같은 트랜잭션에서 새로 만듦 = 기본 동결) | **실패 — Token-2022 거부** `layer: token-2022`, `ACCOUNT_FROZEN`(17, 0x11) `Account is frozen`, Hook 까지 가지 않음. 계정 생성도 함께 취소 | `4S4pkqucYqNqrzSsMucGm55agYLKZXuHTjVXXxC3U8MF5VRvj3R7is9QfCaBEygmvi1iuvyTGHUcHkQeFUx3SMPM` | [tx](https://explorer.solana.com/tx/4S4pkqucYqNqrzSsMucGm55agYLKZXuHTjVXXxC3U8MF5VRvj3R7is9QfCaBEygmvi1iuvyTGHUcHkQeFUx3SMPM?cluster=devnet) | 08:56:36 |
| investor-b KYC 승인 | 성공 | `57NUrtiSzMhrYosgxSAZ97N7SqSVZsnZ4Er8EtbNbuMjsEXk6xtBs2bXXf12mmHfyKYZpZE8sasBY4hEH43QpJNY` | [tx](https://explorer.solana.com/tx/57NUrtiSzMhrYosgxSAZ97N7SqSVZsnZ4Er8EtbNbuMjsEXk6xtBs2bXXf12mmHfyKYZpZE8sasBY4hEH43QpJNY?cluster=devnet) | 08:56 |
| KYC 뒤 issuer → investor-b 50주 | 성공 | `4cCsSXYDRRhZ6PiV5iLtAP9ggWDb53JQ3BYxcotX7RwraRe7R7PimXDreiFqGVjiBTebN4D1VcWDfyx52W7s5GCg` | [tx](https://explorer.solana.com/tx/4cCsSXYDRRhZ6PiV5iLtAP9ggWDb53JQ3BYxcotX7RwraRe7R7PimXDreiFqGVjiBTebN4D1VcWDfyx52W7s5GCg?cluster=devnet) | 08:56 |
| `kyc-revoke` investor-a KYC 철회(화이트리스트 제거, 동결 안 함) | 성공 | `somvqSUZikt6ZoXJBDRpf4mYborPPFLqYpSmqnqBxTz8KTNopTLxpq4CBBXpL58cR96LTEDcPHrRjz52afmKACr` | [tx](https://explorer.solana.com/tx/somvqSUZikt6ZoXJBDRpf4mYborPPFLqYpSmqnqBxTz8KTNopTLxpq4CBBXpL58cR96LTEDcPHrRjz52afmKACr?cluster=devnet) | 08:56:44 |
| `transfer-sender-not-whitelisted` 철회된 investor-a → investor-b 10주 | **실패 — Transfer Hook 거부** `SENDER_NOT_WHITELISTED`(6000) | `3ZvVCqkzhS1spfBDLAdctrmNNrZRmETg4Suj1mu2D5eadkRXpgsrReBAz5gQBremB8soKjRs92iehYjKhecEaebF` | [tx](https://explorer.solana.com/tx/3ZvVCqkzhS1spfBDLAdctrmNNrZRmETg4Suj1mu2D5eadkRXpgsrReBAz5gQBremB8soKjRs92iehYjKhecEaebF?cluster=devnet) | 08:56:46 |
| investor-a 재승인 | 성공 | `3UEP9WCvtsaFtSa8K74oT5xNFv7tcn6XxF45pd6ZJneY5BaW8o2xHd4MyeiG8Cq69vjZ8Uin1FcrrTesUikJtDxz` | [tx](https://explorer.solana.com/tx/3UEP9WCvtsaFtSa8K74oT5xNFv7tcn6XxF45pd6ZJneY5BaW8o2xHd4MyeiG8Cq69vjZ8Uin1FcrrTesUikJtDxz?cluster=devnet) | 08:56 |
| 분배 | — (T12) | — | — | — |
| 소각(공급량 0) | — (T12). PermanentDelegate 소각 자체는 T03 에서 1주로 확인(`burn-partial`) | — | — | — |

위 16개 서명은 모두 2026-12-04 RPC 로 **finalized**, 성공/실패가 게이트웨이 응답과 같음을 확인했다. 게이트웨이 응답 전문: `chain/records/devnet-gateway-2026-12-04T0857.json`(같은 멱등 키로 다시 부른 기록 — 체인에 다시 쓰지 않고 같은 서명이 돌아옴 — 은 `…T0859.json`).

### 2.2 T03 스크립트 기록 (덱 08 검사 항목별, mint `7HBnqN…`)

모두 finalized. 실패 행은 의도한 실패이고 사유는 체인 로그 그대로다. 로그 전문은 `chain/records/devnet-t03-2026-12-04T0828.json`. `scene` 이 있는 행은 `replays.json` 에도 들어 있다.

| 무엇 | 기대 · 결과 | 오류(로그) | 서명 |
|---|---|---|---|
| mint 생성(확장 4개) | 성공 | — | `4sTVDVrsv6F6q45mVW8Dk7GqrYLmnRjJ3bYEdMGghWheueAMAwqS5z9ejsc3WGcCCws7ZForn8PYTFRZC9oU2Pyk` |
| 발행 40,000(issuer) | 성공 | — | `28VPcShvDZRAmQreez2E26v6QejkYKxj3LJUd7UhFkiggjMQ9JckZARfLr3EguYumizryr1Lv8nJ15AtTJ2Dazht` |
| issuer KYC 승인(토큰 계정 + 동결 해제 + 화이트리스트, 한 트랜잭션) | 성공 | — | `3uaCbAk8vrcBUVbiQTZKLLRTYN9RJqMBitHUj17LqHBMafFXk6siM8B3JMZWwh4a97h74QfYVQgNxoXNCniUyQ9k` |
| investor-a KYC 승인 | 성공 | — | `26LAMTLKGMzoKZzRbsh1PWpEtyTk1cJxU4KiSdsnRFyrKVZkFtB3Dkkch1gTihTy8PbB2q5thkDTHJMPLr5PiXN1` |
| 인가 전송(issuer → investor-a 100주) | 성공 — `BUSTAR_HOOK_PASS` | — | `5GeGtEVVBHtma4AaAUbCmCRakvdacpTWtmwdcbzojboCPD65ppQNAGtGJav1zbb2C99UY3Kxr3xyxwTiyyJnLcMk` |
| investor-x 토큰 계정 생성 + 동결만 해제(화이트리스트 미등록) | 성공 | — | `3xnqcUuz6ef2MfBwnHJsHnoJgnuirkukhaBywbY2PavniJqYbqtGaKdDdccivyiCr2za5WGqqa5T4xtpr7QyTtz8` |
| **비인가 전송(issuer → investor-x 10주)** | **실패(Hook)** | 6001 `RECIPIENT_NOT_WHITELISTED` | `32saiDqmTivqfQMf8DqFUMPxztA9vtXYJf7bsuEBrdUMkv9UTgjpwzzYDLe3F9698aPwSdaSxavf566oLgEw5QVU` |
| investor-b 토큰 계정만 생성(기본 동결) | 성공 | — | `h1AohCB2yan6bcJTcveJqHWyNSFFEkwFS6QSrh4HXz2P7aXXVTmRkPZ4aqENPy2VzvxrCZGneALpyDvuQxvs4iM` |
| **KYC 전 받기** issuer → investor-b 50주 | **실패**(Token-2022 — Hook 까지 가지 않음) | 17 `ACCOUNT_FROZEN` `Account is frozen` | `5WTcvsSP78nrXtaGMrJ4gcZ6wpmC1WZKPCfCK7UKEVRgmivpohb7wd7o8DC55LoqhgFfaU1s2vbBkguyBsmEquLK` |
| investor-b KYC 승인 | 성공 | — | `xtK6zpKa2wYSceupUCdCZkP2bW8vGdAhexNugazS6rx9dgucn6jouyWrAtWJRsD5D848Zwyccdc4whzoyq7xpBj` |
| **KYC 뒤 받기** issuer → investor-b 50주 | 성공 | — | `3eBwd1dBx6hYKZT33BVRm5S1tQQzWjypGitsEMRUNdXxEaHxbzZko7dAPruQJAvfiEg4RjJYcYjYkrGdECQ9LTFb` |
| investor-b 한도 100주 설정 | 성공 | — | `4w9K4bnBgcugRh7j5VnEm4t5sur4m3cFtTge82tFW51AKbR8iUwcwP2esG1S2E2vm35MiRAs9hHekkusBz89ivTa` |
| **한도 초과** issuer → investor-b 60주(전송 뒤 110 > 100) · scene `transfer-over-limit` | **실패**(Hook) | 6002 `RECIPIENT_LIMIT_EXCEEDED` | `3kiBXu83jkkNw7g4tmZafWWUbjxs4M73HX8YDN7QguUZ99x24P78ZgKEpWEpbgvFHXePqoDTEyyioRGWxcqgcLrV` |
| investor-b 한도 해제(0) | 성공 | — | `ZaWHHwfFPeKsmsMqM9DGaxe3oT3Vq4AusvrqEU6rzEhMjnVPneAQ73ov1aYxpdHLasV7NFeL5M78qkxgdqdAe3x` |
| investor-a 처분제한 켜기 | 성공 | — | `5paDHsH967pY38jrr5A8hYEBUPryeBzHYHGVwkXstuJVyzBHidi3Gdz4tx6mm8RN7WM4kQG9Dm8zL5Xr8Y2aAzWS` |
| **처분제한** investor-a → investor-b 10주 · scene `transfer-restricted` | **실패**(Hook) | 6003 `SENDER_RESTRICTED` | `52FpDabxk6hqzq1puYzNvAXWULhhS6ZXvVaixiYxRJUfNRFk1T3U7kW3o4q4pVzk6s9GR8esQoJ64GQ6ow6RED6J` |
| investor-a 처분제한 끄기 | 성공 | — | `2gARp264DRPdgnciC6bVZbWfUnSP2NZTHLXqVzHozFbpMpYN35enmKXEDigL63kgNiaQ7e6WAmBVnr6hFd9vbN31` |
| investor-a 화이트리스트 제거(KYC 철회) | 성공 | — | `49qskhVaLounRtcfGjAWNk7vmS1fcX9vUyDE7aB9j9gvRaLpDgoEzhtLGcdxeoFiquRH7Rcx3xTstCoVUDxUiSRT` |
| **송신자 미등록** investor-a → investor-b 10주 | **실패**(Hook) | 6000 `SENDER_NOT_WHITELISTED` | `2Z1rmomXJR7adU9AHMzVvAbyAWCaJjJRkpSSKfsHwNzCAG43VhgCGZDW3GDq2nvrZnkt4VKtj7fAZL6DrxbMkZET` |
| investor-a 재등록 | 성공 | — | `4LrcBi57NuuZ5FnEXYrvSXp76UkruPosuAaaRPe3ef3an4z4JXcZ8Cy5DrR3pPcpfTUceCpaE6UK3fEb2NSMsC1L` |
| **권한자 밖 관리** investor-x 가 자기를 화이트리스트에 넣으려 함 | **실패**(Hook) | 6005 `UNAUTHORIZED`(config has_one) | `tXyN2Th7pM6vkgGGk6XgD8SDKC5Kt4xVeZaosgeyuBmhQjFe5HJRcFu3Ua9MJVYPdhr8etAnu49xAJJkdC3jZwu` |
| **Execute 직접 호출**(Token-2022 우회) | **실패**(Hook) | 6004 `NOT_TRANSFERRING` | `2JkBGhQsrQFpBXbiV3SUiDh7GpcjDRtoBkUuEe7Y96fKLqf2BiawmVRTZLiDnZaCLngHdpSHqzeoLHiJJne6pLbV` |
| **PermanentDelegate 소각** authority 가 investor-a 보유분 1주 소각(보유자 서명 없음) · scene `burn-partial` | 성공 — 공급량 40,000 → 39,999 | — | `22izEq6YYknDGxxD2SByhAYFvN1MM83R3DFhhegM9n7UvmjSxYfkQPXnYdiu34YyDs6mTdHi81JeL2zs3kvErBBB` |

탐색기: `https://explorer.solana.com/tx/<서명>?cluster=devnet`

## 3. 게이트웨이 계약 (T27 — 2026-12-04 완성, devnet 으로 확인)

### 3.1 공통

| 무엇 | 값 |
|---|---|
| 주소 | 백엔드(컨테이너)에서 `http://bustar-chain:8090`(cws-shared 망), 호스트에서 `http://127.0.0.1:18410`. **밖에 열지 않는다**(터널 · 0.0.0.0 바인드 없음). |
| 인증 | `/v1/health` 를 뺀 모든 주소에 `Authorization: Bearer <BUSTAR_CHAIN_TOKEN>`. 값은 `deploy/dev/.env`(600)의 `BUSTAR_CHAIN_TOKEN`(64자 hex, 2026-12-04 무작위 생성). 없거나 틀리면 `401 UNAUTHORIZED`. 게이트웨이는 토큰이 32자보다 짧으면 뜨지 않는다. 토큰을 로그 · 응답에 싣지 않는다. |
| 꼴 | JSON 만(`content-type: application/json`), 경로 앞머리 `/v1`, 본문 64KB 이하. |
| 멱등 | **모든 쓰기(POST)는 `Idempotency-Key` 머리 필수**(백엔드의 요청 번호, 영숫자 `.` `_` `:` `-` 1~200자). 규칙은 §3.6. |
| 수량 | 토큰 수량은 **최소 단위 정수**. 요청에는 JSON 숫자(안전 정수) 또는 숫자 문자열, 응답은 늘 **문자열**(`"40000"`). WAVE-27 은 decimals 0 이라 1 = 1주. |
| 지갑 지칭 | `wallet` · `from` · `to` · `issuer` 에 **지갑 이름**(§1.1 의 `issuer` · `investor-a` · `investor-b` · `investor-x` · `treasury` · `authority`) 또는 **base58 공개키**. 서명이 필요한 자리(`from`)는 게이트웨이가 키를 가진 이름만 된다(`422 SIGNER_NOT_HELD`). api.md 의 `walletLabel` 을 그대로 넘기면 된다. |
| 수수료 | authority 가 모든 트랜잭션의 fee payer. 보유자 지갑은 자기 토큰을 보낼 때 소유자 서명만 한다(SOL 이 필요 없다). |
| 순서 | 체인 쓰기는 게이트웨이 안에서 **한 번에 하나씩** 줄을 선다(같은 계정을 동시에 건드려 서로 깨지지 않게, 공용 RPC 429 도 피한다). 읽기는 줄을 서지 않는다. 연속 트랜잭션 사이에 1.5초(`BUSTAR_STEP_DELAY_MS`). |
| 시간 | devnet 실측: 전송 · KYC 2~4초, 종목 발행(트랜잭션 4개) 약 6.5초. RPC 가 느리면 blockhash 만료(약 60~90초)까지 기다린다. **백엔드 HTTP 제한 시간은 120초 이상**으로. `commitment: "finalized"` 를 요청하면 최대 45초 더. |
| 확정 | `getSignatureStatuses` 폴링으로 확인한다(웹소켓을 쓰지 않는다 — 공용 devnet RPC 가 웹소켓을 429 로 막는다). 기본은 `confirmed` 에서 돌려준다. 본문에 `"commitment": "finalized"` 를 넣으면 finalized 까지 기다린다(45초 안에 안 되면 `confirmed` 로 돌려줌). 나중에 `GET /v1/tx/{서명}` 으로 finalized 를 확인할 수 있다. |
| 업무 규칙 | 게이트웨이는 **모른다**(누가 승인했는가 · 투자한도 원화 계산 · 정산액). 백엔드가 정한 값을 체인에 쓰고, 체인이 말한 결과를 그대로 돌려준다. 거부될 전송도 막지 않고 보낸다. |
| 체인 | devnet 만. 게이트웨이 `BUSTAR_CLUSTER` 는 `devnet` · `localnet` 만 받는다. RPC 는 `SOLANA_RPC_URL`(기본 `https://api.devnet.solana.com`). 응답 · 로그에는 RPC 호스트만 싣는다(유료 RPC 키 보호). |

### 3.2 쓰기 응답의 공통 꼴

체인에 다녀온 쓰기는 성공이든 **체인 거부든 HTTP 200** 이고, `ok` 로 가른다.

| 필드 | 뜻 |
|---|---|
| `ok` | `true` = 모든 트랜잭션 성공. `false` = 체인(또는 사전 시뮬레이션)이 거부 — `error` 를 본다. |
| `source` | `"live"` = 방금 실행 / `"replay"` = §3.8 의 미리 실행한 기록(이때 `scene` · `recordedAt` · `verified` · `notice` 가 붙는다). 쓰기 주소는 늘 `live` 만 돌려준다. |
| `operation` | `security.create` · `kyc.approve` · `kyc.revoke` · `kyc.limit` · `kyc.restriction` · `token-account.open` · `transfer` |
| `signature` | 대표 트랜잭션의 서명(실패가 있으면 그 실패 트랜잭션). 체인에 쓸 일이 없었으면(`alreadyApproved` 등) 또는 사전 시뮬레이션에서 막혔으면 `null`. |
| `explorerUrl` | `https://explorer.solana.com/tx/<서명>?cluster=devnet` |
| `commitment` | `"confirmed"` · `"finalized"` · `null`(트랜잭션 없음) |
| `slot` | 대표 트랜잭션의 slot |
| `error` | `null` 또는 §3.3 의 오류 객체 |
| `logs` | 대표 트랜잭션의 체인 로그 전문(문자열 배열). 거부 사유 줄(`BUSTAR_HOOK_REJECT …` · `Program log: Error: Account is frozen`)이 여기 있다. |
| `transactions` | 이 요청이 보낸 트랜잭션 전부(발행은 4개): `step` · `ok` · `signature` · `explorerUrl` · `commitment` · `slot` · `blockTime` · `feeLamports` · `preflight` · `error` · `logCount` |
| `idempotency` | `{ key, repeated, firstRequestedAt, stored }` — `repeated: true` 면 같은 키의 이전 결과(체인에 다시 쓰지 않았다). `stored: false` 면 이 결과는 굳혀지지 않았다(§3.6). |
| (작업별) | `security` · `kyc` · `tokenAccount` · `transfer` + `before` · `after` — §3.5 |

### 3.3 오류 — 두 겹으로 나눈다

**겹 1: 누가 거부했나(`error.layer`).** 체인 거부는 HTTP 200 + `ok: false` + `signature`(체인에 남은 실패 트랜잭션) + `error`:

```json
{
  "layer": "hook",
  "code": "RECIPIENT_NOT_WHITELISTED",
  "reason": "AnchorError thrown in programs/bustar_hook/src/lib.rs:142. Error Code: RecipientNotWhitelisted. Error Number: 6001. Error Message: BUSTAR: recipient wallet is not on the KYC whitelist for this security.",
  "message": "받는 지갑이 이 종목의 화이트리스트에 없습니다. Transfer Hook 이 거부했습니다.",
  "program": "igLsyugv3Pf9tuijnfjMQyHNFh148ETGKrSzikkMbTa",
  "customCode": 6001,
  "hookLog": "BUSTAR_HOOK_REJECT code=RECIPIENT_NOT_WHITELISTED wallet=ALRdkSv6wgCdpkhnfrhgZMV5mN5nK9Ssa75xwoZQuUr9 amount=10",
  "raw": { "InstructionError": [0, { "Custom": 6001 }] }
}
```

| `layer` | 뜻 | 화면에서 |
|---|---|---|
| `token-2022` | **Token-2022 가 먼저 거부** — Hook 까지 가지 않았다. 대표: `ACCOUNT_FROZEN`(KYC 승인 전 = 기본 동결 계정) | "계정이 동결 상태(KYC 전)" — Transfer Hook 거부라고 말하지 않는다 |
| `hook` | **BUSTAR Transfer Hook 이 거부** — 화이트리스트 · 한도 · 처분제한 | "Transfer Hook 이 규칙으로 거부" — 데모 중심 장면 |
| `associated-token` · `system` | 계정 생성 단계 실패 | 일반 실패 |
| `runtime` | 명령 밖 실패(수수료 부족 · blockhash 등) 또는 모르는 프로그램 | 일반 실패 |
| `gateway` · `rpc` | 체인에 가지 않음 — 아래 겹 2 | |

판정: 로그에서 **가장 먼저 실패한 프로그램**(가장 깊은 호출)을 거부한 쪽으로 본다. Hook 이 거부하면 Token-2022 도 같은 오류 번호로 실패하지만 Hook 의 실패 줄이 먼저 찍힌다(위 예의 로그 마지막 두 줄). `reason` 은 체인 로그 그대로(영문), `message` 는 기본 한국어 문구(화면 문구의 정본은 design.md — `code` 로 바꿔 써도 된다).

체인 거부 코드(`error.code`) — 모두 devnet 에서 실제로 만났다:

| `code` | `layer` | 체인 오류 | 뜻 | 확인 서명 |
|---|---|---|---|---|
| `ACCOUNT_FROZEN` | token-2022 | 17 (0x11) `Account is frozen` | 받는(또는 보내는) 토큰 계정이 동결 — KYC 승인 전. 전송 응답에는 `error.frozen: { sender, recipient }`(보내기 전 상태로 판단, 새로 만든 받는 계정은 동결)가 붙는다 | `4S4pkquc…`(게이트웨이) · `5WTcvsSP…` |
| `INSUFFICIENT_FUNDS` | token-2022 | 1 | 보내는 지갑 잔고 부족 | 미확인(코드 매핑만) |
| `RECIPIENT_NOT_WHITELISTED` | hook | 6001 (0x1771) | 받는 지갑이 이 종목 화이트리스트에 없음 | `3qKFW6BV…`(게이트웨이) · `32saiDqm…` |
| `SENDER_NOT_WHITELISTED` | hook | 6000 (0x1770) | 보내는 지갑이 화이트리스트에 없음(KYC 철회 등) | `3ZvVCqkz…`(게이트웨이) · `2Z1rmomX…` |
| `RECIPIENT_LIMIT_EXCEEDED` | hook | 6002 (0x1772) | 전송 뒤 받는 지갑 잔고가 한도(토큰 수량)를 넘음. `hookLog` 에 `balance_after` · `max_balance` | `3kiBXu83…` |
| `SENDER_RESTRICTED` | hook | 6003 (0x1773) | 보내는 지갑 보유분에 처분제한 | `52FpDabx…` |
| `NOT_TRANSFERRING` | hook | 6004 | Execute 를 Token-2022 밖에서 부름(우회 시도) | `2JkBGhQs…` |
| `UNAUTHORIZED` | hook | 6005 | 권한자 아닌 서명으로 화이트리스트 관리 | `tXyN2Th7…` |
| `TOKEN_2022_ERROR_<n>` · `HOOK_ERROR_<n>` · `TRANSACTION_FAILED` | | | 위에 없는 번호 — `reason` · `logs` 를 그대로 보인다 | — |

(2026-12-04 변경: T03 초안의 `Unauthorized` · `NotTransferring` 을 다른 코드와 같은 대문자 꼴 `UNAUTHORIZED` · `NOT_TRANSFERRING` 으로 바꿨다. 백엔드 구현 전이라 영향 없음.)

`error.preflight: true` — 사전 시뮬레이션에서 막혀 **체인에 남지 않은** 거부(서명 `null`). 관리 작업(발행 · KYC · 한도 · 처분제한 · 토큰 계정)만 사전 시뮬레이션을 하고, **전송은 늘 건너뛴다**(의도한 거부도 체인에 남겨 서명을 돌려주려고).

**겹 2: 체인에 가지 않은 오류** — HTTP 4xx/5xx, 꼴은 하나:

```json
{ "ok": false, "source": "live", "error": { "layer": "gateway", "code": "UNKNOWN_WALLET", "message": "모르는 지갑: nobody", "details": { "field": "wallet", "knownLabels": ["authority", "issuer", "investor-a", "investor-b", "investor-x", "treasury"] } } }
```

| HTTP | `code` | 언제 | 다시 시도 |
|---|---|---|---|
| 400 | `INVALID_REQUEST` · `INVALID_JSON` | 필드 누락 · 꼴 틀림(`details.field`) | 고쳐서 |
| 400 | `IDEMPOTENCY_KEY_REQUIRED` | 쓰기에 `Idempotency-Key` 없음 · 꼴 틀림 | 고쳐서 |
| 401 | `UNAUTHORIZED` | 내부 토큰 없음 · 틀림 | 아니오 |
| 404 | `NOT_FOUND` · `MINT_NOT_FOUND` · `REPLAY_NOT_FOUND` | 없는 주소 · mint · 장면 | 아니오 |
| 409 | `IDEMPOTENCY_CONFLICT` | 같은 키로 **다른 본문**이 이미 왔다 | 새 키로 |
| 409 | `NOT_WHITELISTED` | 한도 · 처분제한을 화이트리스트에 없는 지갑에 | 먼저 승인 |
| 409 | `STATE_CHANGED` | 다시 보내려던 사이 체인 상태가 바뀌어 할 일이 없어짐(드묾) | 상태를 읽고 새 키로 |
| 413 | `BODY_TOO_LARGE` | 본문 64KB 초과 | 아니오 |
| 422 | `UNKNOWN_WALLET` · `SIGNER_NOT_HELD` | 모르는 지갑 이름 · 게이트웨이가 키를 갖지 않은 송신자 | 아니오 |
| 422 | `NOT_A_BUSTAR_SECURITY` | Token-2022 가 아니거나 Hook 이 BUSTAR Hook 이 아닌 mint(`details.reason`) | 아니오 |
| 501 | `NOT_IMPLEMENTED` | 분배 · 소각(`details.task: "T12"`) | T12 뒤 |
| 503 | `RPC_UNAVAILABLE` (`layer: "rpc"`) | RPC 불통 · 429 가 재시도(최대 4회, 1·2·4·8초) 뒤에도 계속 | **같은 키로** 다시(§3.6) |
| 503 | `NOT_LANDED` (`layer: "rpc"`) | blockhash 유효 시간 안에 확정되지 않음 — **체인에 없다**(`details.signature` 는 체인에 없는 서명) | **같은 키로** 다시 — 새로 보낸다 |
| 503 | `TX_DETAIL_UNAVAILABLE` (`layer: "rpc"`) | 확정은 됐는데 내용을 아직 못 읽음 | **같은 키로** 다시 — 이어서 읽는다 |
| 500 | `INTERNAL` | 게이트웨이 버그 | 같은 키로 한 번, 그래도면 bustar-solanadev |

### 3.4 주소 목록

| 메서드 · 경로 | 무엇 | 체인에서 하는 일 | 상태(2026-12-04) |
|---|---|---|---|
| `GET /v1/health` | 살아 있나(토큰 없이, RPC 를 부르지 않음) | — | 구현 · compose healthcheck |
| `GET /v1/status` | 클러스터 · RPC · Hook 프로그램 · Config · 지갑 잔액 · 종목 목록 | 읽기(10초 캐시) | **구현 · devnet 확인** |
| `POST /v1/securities` | 종목 mint 발행(확장 4개 + 메타데이터 + 발행인 KYC + 발행량) | 트랜잭션 4개 | **구현 · devnet 확인** |
| `GET /v1/securities` | 게이트웨이가 아는 종목(게이트웨이 발행 + T03 mint) | 읽기(로컬) | 구현 |
| `GET /v1/securities/{mint}` | 공급량 · 권한 · 확장 · 메타데이터 | 읽기 | **구현 · devnet 확인** |
| `GET /v1/securities/{mint}/supply` | 공급량 | 읽기 | **구현 · devnet 확인** |
| `GET /v1/securities/{mint}/holders` | 보유자 · 수량 · 동결 · 화이트리스트 · 한도 · 처분제한 | 읽기 | **구현 · devnet 확인** |
| `POST /v1/kyc/approve` | KYC 승인 = 동결 해제 + 화이트리스트(종목마다, 한 트랜잭션) | ATA 생성(없으면) → ThawAccount(동결이면) → `add_to_whitelist`(없으면) 또는 `set_limit`(한도가 다르면) | **구현 · devnet 확인** |
| `POST /v1/kyc/revoke` | KYC 철회 = 화이트리스트 제거(+ 선택 동결) | `remove_from_whitelist` (+ FreezeAccount) | **구현 · devnet 확인**(동결 없이) |
| `POST /v1/kyc/limit` | 수신 한도(토큰 수량, 0 = 없음) | `set_limit` | 구현 · 로컬 확인(체인 명령은 T03 devnet 확인) |
| `POST /v1/kyc/restriction` | 처분제한 켜기 · 끄기 | `set_restriction` | 구현 · 로컬 확인(체인 명령은 T03 devnet 확인) |
| `POST /v1/token-accounts` | 토큰 계정 열기(+ 선택: 동결만 해제) — 시연 준비용 | ATA 생성 (+ ThawAccount) | **구현 · devnet 확인** |
| `POST /v1/transfers` | 토큰 전송(거부도 서명 · 로그 · 사유) | (받는 ATA 생성) + TransferChecked + Hook 추가 계정 | **구현 · devnet 확인**(성공 · Hook 거부 2종 · Token-2022 거부) |
| `GET /v1/tx/{signature}` | 서명의 지금 상태 · 로그 · 분류된 오류 | 읽기 | **구현 · devnet 확인** |
| `GET /v1/replays` · `GET /v1/replays/{scene}` | 미리 실행한 기록(대체 경로) | 읽기(파일) | **구현 · devnet 기록 11장면** |
| `POST /v1/distributions` | 분배 | — | **자리만 — 501**(T12) |
| `POST /v1/burns` | PermanentDelegate 소각 | — | **자리만 — 501**(T12) |

### 3.5 주소별 요청 · 응답

모든 쓰기 본문에 `"commitment": "confirmed" | "finalized"`(선택, 기본 confirmed)를 넣을 수 있다 — 멱등 비교에 들어간다.

#### `GET /v1/status`

```json
{
  "ok": true, "cluster": "devnet", "genesisHash": "EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG",
  "rpc": { "host": "api.devnet.solana.com", "custom": false, "slot": 529197031, "latencyMs": 904 },
  "hookProgram": { "programId": "igLsyugv3Pf9tuijnfjMQyHNFh148ETGKrSzikkMbTa", "deployed": true,
    "upgradeAuthority": "3FPa6eidnYAjtFc3um6MK1aBiFYBX1isudtg3Jc2UjL8", "config": "6hHJi2iKaf8QxN8Cd89rmofCbSZMSpTRJQnnpdbSK2Jf",
    "configAuthority": "3FPa6eidnYAjtFc3um6MK1aBiFYBX1isudtg3Jc2UjL8", "explorerUrl": "…" },
  "distributionProgram": { "programId": null, "deployed": false, "note": "T12" },
  "wallets": [ { "label": "authority", "publicKey": "3FPa6eid…", "lamports": 5042797400, "sol": 5.0427974, "explorerUrl": "…" }, "…" ],
  "securities": [ { "symbol": "WAVE-27", "mint": "GjWbin…", "origin": "gateway", "createdAt": "…", "supply": "40000", "…": "" } ],
  "checkedAt": "…", "cachedAt": null,
  "gateway": { "version": "0.1.0", "startedAt": "…", "writeQueue": 0 }
}
```

`cachedAt` 이 있으면 10초 캐시 값이다. RPC 가 불통이면 `503 RPC_UNAVAILABLE`.

#### `POST /v1/securities` — 종목 발행

```json
{
  "symbol": "WAVE-27",
  "name": "WAVE-27 광안리 썸머 웨이브 페스티벌",
  "uri": "https://bustar.carl-lee.dev/disclosures/WAVE-27",
  "additionalMetadata": { "disclosure": "https://bustar.carl-lee.dev/disclosures/WAVE-27", "notice": "가상 데이터 · 모의 연동 · 원금 비보장 (devnet 시연)", "unit": "1 token = 1주 = 10,000원" },
  "decimals": 0,
  "supply": "40000",
  "issuer": "issuer",
  "issuerMaxBalance": 0
}
```

- 필수: `symbol`(≤32B) · `name`(≤128B) · `uri`(공시 링크, ≤200B) · `supply`. 선택: `decimals`(0~9, 기본 0) · `issuer`(기본 `"issuer"`) · `issuerMaxBalance`(기본 0 = 한도 없음) · `additionalMetadata`(문자열 값 6개 이하).
- 트랜잭션 4개(`transactions[].step`): `mint-create`(계정 + TransferHook · DefaultAccountState(Frozen) · MetadataPointer · PermanentDelegate + InitializeMint2 + TokenMetadata) → `mint-finish`(추가 필드 + Hook ExtraAccountMetaList) → `kyc-issuer`(발행인 동결 해제 + 화이트리스트) → `mint-to`(발행량 → 발행인). 대표 `signature` = `mint-create`.
- 모든 권한(mint · freeze · Hook · 메타데이터 · PermanentDelegate)은 authority. mint 키쌍은 생성에만 쓰고 버린다.
- 응답 `security`: `complete`(4단계 모두 성공) · `symbol` · `name` · `uri` · **`mint`** · `mintExplorerUrl` · `extraAccountMetaList` · `decimals` · `requestedSupply` · `issuer{label, wallet, tokenAccount}` · `onChain{supply, decimals, mintAuthority, freezeAuthority, extensions[], metadata}`(발행 뒤 RPC 로 다시 읽은 값).
- devnet 실측: `5FctdP8h…`(mint `GjWbin…`), 6.4초, 수수료 25,000 lamports + rent.
- **백엔드는 `security.mint` 를 종목에 저장한다** — 이후 모든 호출의 `mint`.

#### `POST /v1/kyc/approve` — KYC 승인(종목마다)

```json
{ "mint": "GjWbinJBLBW9WSASXidcEg2rEGpCgAGGV4XdDcG21Tpw", "wallet": "investor-a", "maxBalance": 0 }
```

- `maxBalance` 선택(토큰 수량, 0 = 없음). **원화 투자한도 → 토큰 수량 환산은 백엔드가 한다**(예: 한도 500만 원 ÷ 1주 1만 원 = 500). 이미 등록된 지갑에 다른 `maxBalance` 를 주면 `set_limit` 만 한다.
- 지금 상태를 읽고 **필요한 것만** 한 트랜잭션에 담는다. 이미 승인 상태면 체인에 쓰지 않고 `signature: null`, `kyc.alreadyApproved: true`.
- 응답 `kyc`: `mint` · `label` · `wallet` · `tokenAccount` · `whitelistEntry` · `changes`(`create-token-account` · `thaw` · `whitelist-add` · `set-limit` 중) · `alreadyApproved` · `after{tokenAccountExists, accountState, balance, whitelisted, maxBalance, restricted}`(트랜잭션 뒤 RPC 로 다시 읽은 값).

```json
{ "ok": true, "source": "live", "operation": "kyc.approve",
  "signature": "3Hd8eyMgf8tUQ5CiQgt1BuYgGx8ZhfWaRzf94dUwv3QZ6zZuTbdXr5gs3H62kUCD88v7LafDSB7EbYRcvfVR6LB",
  "explorerUrl": "https://explorer.solana.com/tx/3Hd8eyMg…?cluster=devnet", "commitment": "confirmed", "slot": 529195938, "error": null,
  "logs": ["…"], "transactions": [{ "step": "kyc-approve", "ok": true, "signature": "3Hd8eyMg…", "…": "" }],
  "kyc": { "mint": "GjWbin…", "label": "investor-a", "wallet": "6oMQ6S35…", "tokenAccount": "YrxAFW8N…",
    "whitelistEntry": "GMGLB7YDdsLGFE8D1GPZWjVX6EhX2ZKFK4oxy4WigsJZ", "changes": ["create-token-account", "thaw", "whitelist-add"],
    "alreadyApproved": false,
    "after": { "tokenAccountExists": true, "accountState": "initialized", "balance": "0", "whitelisted": true, "maxBalance": "0", "restricted": false } },
  "idempotency": { "key": "…", "repeated": false, "firstRequestedAt": null, "stored": true } }
```

#### `POST /v1/kyc/revoke` — KYC 철회

```json
{ "mint": "GjWbin…", "wallet": "investor-a", "freeze": false }
```

- 화이트리스트 항목을 닫는다(rent 는 authority 로). `freeze: true` 면 토큰 계정도 다시 동결한다(기본 `false`).
- `freeze: false` 로 철회한 지갑은 보유분을 내보낼 때 **Hook 이 `SENDER_NOT_WHITELISTED` 로 거부**, `freeze: true` 면 **Token-2022 가 `ACCOUNT_FROZEN` 으로 먼저 거부**한다 — 어느 쪽을 보일지는 백엔드가 정한다.
- 응답 `kyc`: 위와 같고 `changes`(`whitelist-remove` · `freeze`) · `alreadyRevoked`.

#### `POST /v1/kyc/limit` · `POST /v1/kyc/restriction`

```json
{ "mint": "GjWbin…", "wallet": "investor-b", "maxBalance": 100 }
{ "mint": "GjWbin…", "wallet": "investor-a", "restricted": true }
```

화이트리스트에 있어야 한다(아니면 `409 NOT_WHITELISTED`). 응답 `kyc{…, maxBalance | restricted, after}`.

#### `POST /v1/token-accounts` — 토큰 계정 열기(시연 준비)

```json
{ "mint": "GjWbin…", "wallet": "investor-x", "thaw": true }
```

- 토큰 계정이 없으면 만들고, `thaw: true` 면 동결만 푼다. **화이트리스트는 건드리지 않는다.**
- 용도: **"Transfer Hook 이 거부" 장면의 investor-x 준비.** 동결된 계정이면 Token-2022 가 먼저 `ACCOUNT_FROZEN` 으로 거부해 Hook 까지 가지 않는다. 동결만 풀린 화이트리스트 밖 지갑이어야 Hook 거부(`RECIPIENT_NOT_WHITELISTED`)가 보인다.
- 응답 `tokenAccount{mint, label, wallet, tokenAccount, changes, after}`.

#### `POST /v1/transfers` — 전송

```json
{ "mint": "GjWbin…", "from": "issuer", "to": "investor-x", "amount": 10, "createRecipientAccount": true }
```

- `from` = 게이트웨이가 키를 가진 지갑 이름. `to` = 이름 또는 공개키. `amount` > 0.
- 사전 시뮬레이션을 **건너뛰고** 보낸다 — 성공이든 거부든 체인에 남고 서명이 있다.
- `createRecipientAccount`(기본 `true`): 받는 토큰 계정이 없으면 같은 트랜잭션에서 만든다. 새 계정은 기본 동결이라 KYC 전 지갑으로 보내면 `ACCOUNT_FROZEN` 으로 거부되고, 계정 생성도 함께 취소된다(rent 가 들지 않는다). `false` 면 만들지 않는다(계정이 없으면 Token-2022 오류).
- 응답:
  - `transfer{mint, from{label, wallet, tokenAccount}, to{…}, amount, decimals, recipientAccountCreated}`
  - `before{from, to}` — 보내기 전 RPC 로 읽은 `tokenAccountExists · accountState · balance · whitelisted · maxBalance · restricted`(화면이 "왜"를 설명할 때 쓴다. 판정은 체인이 한다).
  - `after{from{balance, accountState}, to{tokenAccountExists, balance, accountState}}` — 거부면 잔고가 그대로인 것이 여기 보인다.
- devnet 실측 비인가 응답(로그는 일부):

```json
{ "ok": false, "source": "live", "operation": "transfer",
  "signature": "3qKFW6BVhX2vCUBFjqsXDtMrzFiNZFiJAwuuhU8321tX59XTEkZS1aqMeHSXDsqiwD2dWj9dVQttURmZB3oW75o7",
  "explorerUrl": "https://explorer.solana.com/tx/3qKFW6BV…?cluster=devnet", "commitment": "confirmed", "slot": 529195984,
  "error": { "layer": "hook", "code": "RECIPIENT_NOT_WHITELISTED", "reason": "AnchorError thrown in … Error Number: 6001. …",
    "message": "받는 지갑이 이 종목의 화이트리스트에 없습니다. Transfer Hook 이 거부했습니다.",
    "program": "igLsyugv3Pf9tuijnfjMQyHNFh148ETGKrSzikkMbTa", "customCode": 6001,
    "hookLog": "BUSTAR_HOOK_REJECT code=RECIPIENT_NOT_WHITELISTED wallet=ALRdkSv6wgCdpkhnfrhgZMV5mN5nK9Ssa75xwoZQuUr9 amount=10",
    "raw": { "InstructionError": [0, { "Custom": 6001 }] } },
  "logs": ["Program TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb invoke [1]", "Program log: Instruction: TransferChecked",
    "Program igLsyugv3Pf9tuijnfjMQyHNFh148ETGKrSzikkMbTa invoke [2]", "Program log: Instruction: Execute",
    "Program log: BUSTAR_HOOK_REJECT code=RECIPIENT_NOT_WHITELISTED wallet=ALRdkSv6… amount=10", "…",
    "Program igLsyugv3Pf9tuijnfjMQyHNFh148ETGKrSzikkMbTa failed: custom program error: 0x1771",
    "Program TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb failed: custom program error: 0x1771"],
  "transactions": [{ "step": "transfer", "ok": false, "signature": "3qKFW6BV…", "blockTime": 1796342194, "feeLamports": 10000, "preflight": false, "…": "" }],
  "transfer": { "mint": "GjWbin…", "from": { "label": "issuer", "…": "" }, "to": { "label": "investor-x", "…": "" }, "amount": "10", "decimals": 0, "recipientAccountCreated": false },
  "before": { "from": { "balance": "39900", "whitelisted": true, "…": "" }, "to": { "accountState": "initialized", "balance": "0", "whitelisted": false, "…": "" } },
  "after": { "from": { "balance": "39900", "accountState": "initialized" }, "to": { "tokenAccountExists": true, "balance": "0", "accountState": "initialized" } },
  "idempotency": { "key": "…", "repeated": false, "firstRequestedAt": null, "stored": true } }
```

KYC 전 지갑으로 보낸 경우(`4S4pkquc…`): `error.layer: "token-2022"`, `code: "ACCOUNT_FROZEN"`, `reason: "Account is frozen"`, `customCode: 17`, `hookLog: null`, `frozen: { "sender": false, "recipient": true }`.

#### `GET /v1/securities/{mint}` · `/supply` · `/holders`

- `/{mint}`: `{ ok, mint, explorerUrl, supply, decimals, mintAuthority, freezeAuthority, hookProgramId, extensions[], extensionState[], metadata, commitment }`.
- `/supply`: `{ ok, mint, supply, decimals, explorerUrl, commitment: "confirmed" }` — 소각 뒤 `"0"` 확인에 쓴다.
- `/holders`: `{ ok, mint, supply, decimals, holders: [{ label, wallet, tokenAccount, balance, accountState, whitelisted, maxBalance, restricted }], whitelistCount, asOf: { slot, commitment }, note }` — 잔고 큰 순.
  - 대상 = 이 mint 의 화이트리스트 지갑(Hook 프로그램 `getProgramAccounts`) ∪ 게이트웨이 지갑 ∪ 게이트웨이가 이 mint 로 건드린 지갑. **`getTokenLargestAccounts` 는 쓰지 않는다** — 공용 devnet RPC 가 이 호출을 늘 `429 Too many requests for a specific RPC call` 로 막는다(2026-12-04 확인). Hook 때문에 화이트리스트 밖 지갑은 받을 수 없으므로 빠질 수 있는 것은 "게이트웨이 밖에서 철회된 뒤 잔고가 남은 지갑"뿐이다(데모에서는 없음).
- mint 가 없으면 `404 MINT_NOT_FOUND`, BUSTAR 종목이 아니면 `422 NOT_A_BUSTAR_SECURITY`.

#### `GET /v1/tx/{signature}`

`{ ok, signature, found, explorerUrl, confirmationStatus: "processed"|"confirmed"|"finalized", slot, blockTime, txOk, error(§3.3 꼴), logs }`. 체인에 없으면 `found: false`. 백엔드가 `confirmed` 로 받은 서명을 나중에 `finalized` 로 올려 적을 때, `NOT_LANDED` 뒤 확인할 때 쓴다.

### 3.6 멱등 규칙

1. 쓰기마다 `Idempotency-Key`(백엔드 요청 번호). 게이트웨이는 키별로 **요청 해시(작업 + 본문 정렬 JSON)** 와 진행 · 결과를 `/data`(볼륨 `bustar-dev_bustar-chain-data`)에 남긴다 — **컨테이너를 다시 만들어도 남는다**(2026-12-04 devnet 에서 재생성 뒤 같은 키 25개 → 같은 서명, 체인 쓰기 0건 확인).
2. 같은 키 · 같은 본문이 다시 오면:
   - 끝난 결과가 있으면 그대로(`idempotency.repeated: true`, 체인에 다시 쓰지 않음). 체인 거부(`ok: false` + 서명)도 끝난 결과다 — **같은 키로는 다시 보내지지 않는다.** 다시 시도하려면 새 키.
   - 같은 키가 지금 처리 중이면 그 결과를 함께 기다린다.
   - 지난번이 중간에 끊겼으면(503 · 게이트웨이 재시작) **이어 한다**: 보낸 서명이 체인에 남았으면 다시 보내지 않고 그 결과를 읽고, blockhash 가 만료됐는데 체인에 없을 때만 새로 보낸다. 발행(트랜잭션 4개)은 남은 단계부터 한다. 로컬 validator 에서 "결과 기록 전 중단" · "서명만 남기고 만료" 두 경우를 시험해 한 번만 실행됨을 확인했다(`scripts/gateway-e2e.ts` 의 resume 단계).
3. 같은 키 · **다른 본문** → `409 IDEMPOTENCY_CONFLICT`.
4. 굳히지 않는 결과(`idempotency.stored: false`) — 같은 키로 다시 보내면 다시 시도한다: 4xx/5xx 오류, 사전 시뮬레이션 거부(`error.preflight: true`, 서명 없음).
5. 키는 **실행 회차마다 달라야 한다** — 데모 리셋 뒤 같은 키(예: `WAVE-27-issue`)를 쓰면 지난 회차의 mint 결과가 그대로 돌아온다(§3.9).
6. 볼륨을 지우면 키 기록도 사라진다(그 뒤 같은 키는 새로 실행된다).

### 3.7 데모 시나리오 순서(백엔드가 부를 것)

S7 발행 → S9 전송 장면 한 회차(2026-12-04 devnet 에서 이 순서로 확인):

1. `POST /v1/securities` → `security.mint` 저장(발행인 KYC · 40,000 발행 포함)
2. `POST /v1/kyc/approve` × KYC 완료 투자자(investor-a · investor-b, `maxBalance` = 백엔드가 환산한 토큰 수량)
3. `POST /v1/token-accounts { wallet: "investor-x", thaw: true }` — 비인가 지갑 준비(화이트리스트 밖)
4. `POST /v1/transfers` issuer → investor-a(인가, 성공)
5. `POST /v1/transfers` issuer → investor-x(**비인가 — `layer: hook`, `RECIPIENT_NOT_WHITELISTED`**)
6. (선택) KYC 전 지갑으로 전송 → `layer: token-2022`, `ACCOUNT_FROZEN` — "두 겹" 설명용
7. (T12) 분배 → 소각 → `/supply` 가 `"0"`

### 3.8 대체 기록(replay)

- `GET /v1/replays` → `{ ok, generatedAt, note, scenes: [{ scene, title, recordedAt, txOk, signature, errorCode, verified }] }`
- `GET /v1/replays/{scene}` → 그 장면의 **라이브 응답과 같은 꼴** + `source: "replay"` · `scene` · `title` · `recordedAt`(체인 blockTime, KST) · `verified{at, confirmationStatus: "finalized", matches: true}` · `notice: "미리 실행해 devnet 에 남긴 기록입니다 — 방금 실행한 결과가 아닙니다."`. `idempotency` 는 없다.
- 장면(2026-12-04, 11개): `security-create` · `kyc-approve` · `transfer-authorized` · `token-account-thaw-only` · **`transfer-unauthorized`** · **`transfer-frozen`** · `kyc-revoke` · `transfer-sender-not-whitelisted`(이상 게이트웨이 · mint `GjWbin…`) · `transfer-over-limit` · `transfer-restricted` · `burn-partial`(이상 T03 · mint `7HBnqN…`). `distribution` · `burn`(공급량 0)은 T12 뒤에 더한다.
- **게이트웨이는 라이브 실패를 스스로 replay 로 바꾸지 않는다.** 대체할지는 백엔드가 정하고(데모 모드 · 라이브 503 등), 대체했으면 화면에 "사전 실행" 표시를 낸다(architecture §4). replay 를 live 로 보이게 하지 않는다.
- 다시 만들기: `node scripts/build-replays.ts <T03 기록> <게이트웨이 기록>` — 모든 서명을 RPC 로 finalized · 성공/실패 일치 확인한 뒤에만 쓴다. 바뀐 파일은 이미지를 다시 빌드해야 반영된다.

### 3.9 데모 리셋 때 체인은 — **새 mint 를 쓴다** (2026-12-04 정함, 되돌리기 쉬운 쪽)

- **체인은 되돌리지 않는다**(devnet 에 남은 것은 지울 수 없다). 백엔드 리셋의 `chainReset: false` 는 그대로 맞다.
- 대신 **리셋 뒤 다음 S7 발행이 새 mint 를 만든다**: 백엔드는 리셋 때 종목의 체인 참조(`mint` · 서명들)를 비우고, 다음 발행에서 `POST /v1/securities` 를 **새 멱등 키**로 부른다. KYC 승인 · investor-x 준비도 새 mint 에 다시 한다(화이트리스트는 mint 마다).
- 왜: 전송 · 소각은 되돌릴 수 없고, 같은 mint 를 시드 상태로 돌리려면 트랜잭션 여러 개(역전송 · 재발행 · 화이트리스트 정리)가 필요해 실패할 곳이 많다. 새 mint 는 한 회차 ≈ **0.0076 SOL**(실측), 남은 5.04 SOL 로 수백 회.
- 지난 mint 는 devnet 에 그대로 남고 `GET /v1/securities` 에 이력으로 나온다(백엔드는 지금 종목의 mint 만 쓴다).
- 미리 만든 mint 를 다시 쓰는 길은 두지 않는다. 라이브 발행이 막히면 `replay`(`security-create`)로 대체하고 "사전 실행" 표시.
- 개발 중 읽기 · 전송 시험에는 게이트웨이 확인 mint `GjWbin…`(또는 T03 mint `7HBnqN…`)를 그대로 써도 된다.

### 3.10 백엔드가 할 일 (체크리스트)

- 설정: `BUSTAR_CHAIN_URL=http://bustar-chain:8090`(compose 에 이미 있음), `BUSTAR_CHAIN_TOKEN`(`.env` — **지금 떠 있는 bustar-api 는 토큰을 더하기 전에 떴으므로 다음에 다시 만들 때 들어간다**). 모든 요청에 `Authorization: Bearer`.
- 쓰기마다 요청 번호를 `Idempotency-Key` 로, 제한 시간 120초 이상. `503`(`RPC_UNAVAILABLE` · `NOT_LANDED` · `TX_DETAIL_UNAVAILABLE`)은 **같은 키로** 다시, 체인 거부(200 + `ok: false`)는 다시 보내지 않는다.
- DB 에 남길 것: 요청 번호 · `operation` · `ok` · `signature`(+ `transactions[].signature`) · `explorerUrl` · `commitment` · `slot` · `error.layer` · `error.code` · `source`. 발행이면 `security.mint`.
- 화면 · 응답으로 넘길 것: **`error.layer` 로 두 겹을 나눠 보인다** — `token-2022`(동결 = KYC 전) / `hook`(Transfer Hook 규칙 거부). `error.code` · `error.reason`(체인 로그) · `explorerUrl` · `source`.
- 업무 규칙은 백엔드: 누구를 승인 · 철회하는지, 원화 투자한도 → `maxBalance`(토큰 수량) 환산, 전송 수량.
- 리셋: §3.9 — 종목의 체인 참조를 비우고, 다음 발행은 새 키.
- 대체: `GET /v1/replays/{scene}` 은 데모 모드에서 백엔드가 고를 때만. `source: "replay"` 를 그대로 화면까지.

### 3.11 운영 메모

- 띄우기: `cd /workspace/bustar/deploy/dev && docker compose up -d --no-deps --build bustar-chain`(bustar-api 를 건드리지 않는다). 이미지 `bustar-chain:dev`(`chain/gateway/Dockerfile`, 컨텍스트 `chain/`, 허용 목록 `gateway/Dockerfile.dockerignore`).
- 컨테이너: `read_only` · `cap_drop: ALL` · `no-new-privileges` · `/tmp` tmpfs, 키 `/keys` 읽기 전용(프로그램 키쌍 디렉터리는 걸지 않음), 데이터 볼륨 `/data`, `restart: unless-stopped`, healthcheck `/v1/health`, `stop_grace_period: 60s`(진행 중인 쓰기를 마치고 내린다).
- 로그: 요청마다 한 줄(JSON — 경로 · 상태 · 시간 · 멱등 키 · 작업 · 서명 · 오류 코드). 본문 · 토큰 · 키는 싣지 않는다. 헬스체크 성공은 남기지 않는다. `docker logs bustar-chain`.
- 대체 RPC: `deploy/dev/.env` 에 `SOLANA_RPC_URL=…` 을 더하고 위 명령으로 다시 만든다(유료 RPC 키가 필요하면 사용자에게 요청). 응답 · 로그에는 호스트만 나온다.
- 공용 devnet RPC 429: 웹소켓을 쓰지 않음(확정 = 폴링), 쓰기 직렬화 + 1.5초 간격, 상태 10초 캐시, `getTokenLargestAccounts` 를 쓰지 않음. HTTP 429 는 web3.js 가 1·2·4·8초로 다시 시도하고, 그래도 막히면 `503 RPC_UNAVAILABLE`.
- 로컬 확인: `chain/scripts/gateway-local-e2e.sh`(로컬 validator + 게이트웨이 + e2e 27단계 + 재시작 이어 하기). devnet 확인: `scripts/gateway-e2e.ts`(TOOLCHAIN.md §4.3).

## 4. 덱 주장 대 구현

덱 08 의 Transfer Hook 흐름(송신자 화이트리스트 → 수신자 화이트리스트 · 한도 → 처분제한 → 통과/취소) 중 실제로 코드가 강제하는 것. Hook 은 이 순서대로 검사한다(`chain/programs/bustar_hook/src/lib.rs`).

| 덱 주장 | 구현 | 확인 서명(devnet) |
|---|---|---|
| 송신자 화이트리스트 | **구현** — 송신 토큰 계정 소유자의 항목 PDA 가 없으면 거부 | `3ZvVCqkz…`(게이트웨이) · `2Z1rmomX…` |
| 수신자 화이트리스트 | **구현** — 수신 토큰 계정 소유자의 항목 PDA 가 없으면 거부 | `3qKFW6BV…`(게이트웨이 거부) · `2JZxPAie…`(게이트웨이 통과) · `32saiDqm…` |
| 수신자 한도 | **부분 구현 — 토큰 수량(주식 수) 기준 보유 한도만.** 항목마다 `max_balance`(0 = 없음), 전송 뒤 잔고로 검사. **원화 기준 투자한도(연간 · 누적 · 투자자 유형별)는 체인에 없다** — 백엔드가 계산해 KYC 승인 때 `maxBalance` 로 넘기거나 전송 전에 막아야 한다 | `3kiBXu83…`(거부) |
| 처분제한 | **구현** — 송신자 항목의 `restricted` 가 켜져 있으면 내보내기 거부. 단 **권한자의 강제 이전(압류 집행 이전)은 미구현** — 처분제한이 켜진 지갑에서는 권한자도 transfer 로 옮길 수 없다(소각은 Hook 을 거치지 않아 가능) | `52FpDabx…`(거부) |
| 통과: 이전 + 계좌부 반영 큐 | **이전만 체인에서.** "계좌부 반영 큐"는 체인 밖 — Hook 은 `BUSTAR_HOOK_PASS` 로그만 남긴다. 반영은 백엔드가 게이트웨이 응답(서명 · `after` 잔고)으로 한다 | `2JZxPAie…` · `5GeGtEVV…` |
| 실패: 트랜잭션 취소 | **구현** — Hook 오류로 TransferChecked 전체가 취소(잔고 변화 없음 — 게이트웨이 응답 `after` 로도 확인, 수수료만) | `3qKFW6BV…` · `32saiDqm…` |
| Default Frozen(KYC 전 받기 불가) | **구현** — 새 토큰 계정은 동결, KYC 승인(동결 해제 + 화이트리스트)이 한 트랜잭션 | `4S4pkquc…`(게이트웨이 거부) · `4cCsSXYD…`(승인 뒤 성공) · `5WTcvsSP…` |
| Permanent Delegate 소각 | **구현 확인(1주)** — 보유자 서명 없이 authority 가 소각. 공급량 0 까지 소각 · 게이트웨이 주소는 T12 | `22izEq6Y…` |
| 분배 | **미구현(T12)** — 게이트웨이 주소는 501 | — |
| Metadata = 공시 링크 | **구현** — TokenMetadata uri · `disclosure` 필드. 링크 대상 화면은 아직 없음(자리표시) | `5FctdP8h…` · `4sTVDVrs…` |
| 화이트리스트 관리는 권한자만 | **구현** — Config 권한자(has_one), Config 는 프로그램 업그레이드 권한자만 생성 | `tXyN2Th7…`(거부) |

**시연 때 주의 — 두 겹의 거부.** KYC 를 한 번도 받지 않은 지갑의 토큰 계정은 동결 상태라 **Token-2022 가 먼저 거부(`layer: token-2022`, `ACCOUNT_FROZEN`)하고 Hook 까지 가지 않는다.** "Transfer Hook 이 거부" 장면은 **동결은 풀렸지만 화이트리스트에 없는 지갑**(investor-x — `POST /v1/token-accounts { thaw: true }` 로 준비)으로 보인다(`layer: hook`). 화면 · 발표 문구는 `error.layer` · `error.code` 로 둘을 나눠 말해야 한다.

그 밖에 덱과 다른 점:
- 화이트리스트는 **종목(mint)마다** 따로다(투자자 전체 공용 아님). 새 종목마다 KYC 승인(화이트리스트 등록)을 다시 한다 — 데모 리셋 뒤 새 mint 에도(§3.9).
- 모든 권한(mint · freeze · Hook Config · PermanentDelegate · 메타데이터 · 업그레이드)이 **authority 한 키**에 있다. Maker/Checker 결재는 체인에 없다(백엔드).
- mint 권한을 거두지 않았다 — 발행량 40,000 이 체인에서 잠기지 않는다(데모 재발행을 위해).
- 게이트웨이가 모든 지갑 키를 가진다(투자자가 자기 지갑으로 서명하는 구조가 아니다 — 데모용 수탁 구조). 투자자 지갑 연결은 범위 밖.
