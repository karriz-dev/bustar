# BUSTAR 체인 게이트웨이 계약 · 배포 기록

갱신: 2026-12-06 01:00 KST — **사용자 지갑(수탁형 · 봉투 암호화, D-30) 계약을 먼저 더함**: `POST /v1/wallets`(게이트웨이가 키쌍을 만들고 비밀을 AES-256-GCM 으로 싸서 돌려줌 — **게이트웨이는 평문 · 암호문을 저장하지 않고 백엔드가 PG 에 저장**, 열쇠 `BUSTAR_WALLET_ENCRYPTION_KEY` 는 `deploy/dev/chain.env` 에만) · `GET /v1/wallets/{publicKey}`(체인에서 읽은 종목 토큰 · vKRW, 5초 캐시 · `asOf`) · `POST /v1/transfers/batch`(배정분 일괄 전송) · `POST /v1/transfers` 의 `signer`(사용자 서명 — 메모리에서만 복호화). §3.12(구조 · 열쇠 · 비용 · 상한) · §3.5 · §3.3 · §3.4 · §3.7 · §3.10. **기존 주소 · 필드는 그대로(더하기만).** **00:54 구현 · 로컬 · devnet 확인 끝, 운영 게이트웨이 재기동**(§2.5 — 새 지갑 2개 → KYC → 배정 일괄 전송 → 사용자 서명 보내기 성공 · Hook 거부 → 백엔드 순서 정산(발행인 잔량 부분 소각 → 투자자 보유분 분배 → 전량 소각) → 공급량 0). 지갑 하나당 ≈ 0.0021 SOL, 하루 상한 30. 대체 기록을 백엔드 순서로 다시 남김(19장면, §3.8). `/v1/status` 에 `walletVault`.
이전 갱신: 2026-12-05 23:30 KST — **T12 분배 · 소각 devnet 완료**: 분배 프로그램 `bustar_distribution`(`FHB8U6LFR2f4miNNZjTEveiWXpsQyY9vh4dZs9TUc1fH`) 배포, 분배용 **가상 원화 토큰 vKRW**(`7qAUNPbv…`, 실제 원화 아님), 게이트웨이 `POST /v1/distributions` · `POST /v1/burns` · `GET /v1/distributions/{address}` 구현(501 자리 → 구현). devnet 에서 보유자 3명 비율대로 분배(보유자별 지급 서명 3) → PermanentDelegate 전량 소각 → **공급량 0**(§2.3), 분배 프로그램 규칙 거부 서명(§2.4). 지난번 로컬만 확인한 한도 · 처분제한 · 철회+동결도 게이트웨이로 devnet 확인. **계약은 더하기만** — 새 `operation`(`distribution` · `burn`) · 새 `error.layer: "distribution"` · 새 오류 코드(§3.3) · `/v1/status` 의 `distributionProgram` 값 채움 + `payoutToken` 추가 · 대체 기록 4장면 추가. 바뀐 것 둘: ① `transfer-over-limit` · `transfer-restricted` 대체 기록이 T03 꼴 → 게이트웨이 꼴(`transfer` · `before` · `after` 포함, 서명 바뀜) ② 게이트웨이 env 를 `deploy/dev/chain.env` 로 분리(§3.1 · §3.11, 백엔드 쪽 변경 없음).
이전 갱신: 2026-12-04 09:05 KST — **T01(sol) 게이트웨이 · T27 계약 완성**: `chain/gateway` 구현, compose `bustar-chain` 기동(127.0.0.1:18410, 내부 토큰), **게이트웨이를 거쳐 devnet 에서 발행 · KYC 승인 · 인가 전송 성공 · 비인가 전송 Hook 거부 · KYC 전 받기 Token-2022 거부 · 철회** 서명(2.2), 계약 §3 전체(요청 · 응답 · 오류 · 멱등 · 대체 기록 · 데모 리셋). 이전: 2026-12-04 08:30 T03 스파이크 완료 · 2026-12-03 최초 작성. 작성 · 관리: bustar-solanadev

- 이 문서는 **백엔드 ↔ 체인 게이트웨이(`bustar-chain`) 계약**과 **devnet 에 실제로 남은 것(주소 · 서명)의 정본**이다. 백엔드는 §3 만 보고 체인 클라이언트를 짠다.
- 클러스터는 **devnet 만** 쓴다(genesis hash `EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG`). mainnet-beta 에는 아무것도 보내거나 배포하지 않는다. 스크립트는 genesis hash 를 확인한 뒤에만 보낸다.
- 표의 값은 실제 RPC 로 확인한 것만 적는다. 확인하지 못한 것은 "미확인"으로 적는다.
- **탐색기 링크는 헤드리스 Chrome 으로 열린다**(2026-12-06 메인 세션 · 영상 담당 확인). curl 같은 단순 요청은 explorer.solana.com · solscan · orb 가 429/403(봇 차단)으로 막아서, 게이트웨이 · 스크립트의 확인은 같은 원천인 RPC(`finalized` — 트랜잭션 상태 · 로그 · mint 확장)로 한다.
- 툴체인 판은 `chain/TOOLCHAIN.md`. 실행 기록(서명 · 로그 전문 · 게이트웨이 응답 전문)은 `chain/records/`.

## 1. 배포 기록

### 1.1 지갑 (devnet)

키쌍 파일은 저장소 밖 `/root/.config/bustar/solana/<이름>.json`(디렉터리 700, 파일 600). 게이트웨이 컨테이너에는 읽기 전용으로만 건다. **이 문서에는 공개키만 적는다.** 백업: NAS `bustar/wallet-backup-devnet/solana/`(사용자, 2026-12-03). 2026-12-04 · 12-05 작업에서 **지갑** 키쌍은 새로 만들지 않았다(종목 · vKRW mint 키쌍은 생성 트랜잭션에만 쓰고 저장하지 않는다 — 모든 권한이 authority 라 다시 쓸 일이 없다). 2026-12-05 프로그램 키쌍 1개(`bustar_distribution`)를 만들었다 — §1.2. **2026-12-06 부터 가입 투자자의 지갑(수탁형)은 이 표에 없다** — 키는 게이트웨이가 만들어 암호문으로 백엔드 PG 에 두고(§3.12), 공개키는 백엔드가 안다. 이 디렉터리에 사용자 키 파일은 만들지 않는다.

| 이름 | 공개키 | 역할 | 잔액(SOL) · 확인 시각 |
|---|---|---|---|
| authority | `3FPa6eidnYAjtFc3um6MK1aBiFYBX1isudtg3Jc2UjL8` | 프로그램 배포 · 업그레이드 권한(Hook · 분배), mint · freeze 권한, Hook Config 권한자(화이트리스트 관리), 분배 권한자, PermanentDelegate, 메타데이터 수정 권한, vKRW mint 권한, **수수료 지불(모든 트랜잭션의 fee payer)**. 다른 지갑에 SOL 을 나눠 준다 | **4.368260275** · 2026-12-06 00:53 KST(RPC `getBalance`) — 사용자 지갑의 수수료 · 임대료도 낸다(§3.12) |
| issuer | `Ff7UNND2HSiLfKN5nVit9wcxyyn5dHrqP7Gag4sjVEK9` | 발행인(최초 배정분 보유 · 인가 전송의 송신자) | 0.05 · 2026-12-04 09:00 KST |
| investor-a | `6oMQ6S35NtNLfeYhTt6hXUY8dhwKGV6yB5wsuU8RsPKN` | KYC 완료 투자자 A | 0.05 · 2026-12-04 09:00 KST |
| investor-b | `6LRDxK89bj9P1LDix41TxWsoZiVtpDgE24mFUDVHdz8g` | KYC 완료 투자자 B | 0.05 · 2026-12-04 09:00 KST |
| investor-x | `ALRdkSv6wgCdpkhnfrhgZMV5mN5nK9Ssa75xwoZQuUr9` | 비인가 지갑(화이트리스트 밖 — Transfer Hook 거부 시연) | 0.049995 · 2026-12-04 09:00 KST (T03 의 권한 없는 화이트리스트 시도 1건 수수료) |
| treasury | `4wy3cB4KDyZ1jmFFwvtYvq51KPNdjUGsNfZLtFMh7MEG` | 분배 원천(신탁 역할 — vKRW 계정 `2dnJRShK25eTPJGZSDvH3t76pHCZt398upkugqsSZ4L5`). 분배를 열 때 정산액을 금고로 보내는 서명자(SOL 은 쓰지 않는다) | 0.05 · 2026-12-05 23:22 KST |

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
| 분배 배포(잠김) | 0.7734 | **0.6244**(.so 241,680 B — programdata 0.622771 + program 0.000422 + 쓰기 수수료, 2026-12-05) |
| 업그레이드 버퍼(일시, 돌려받음) | 1.0304 | — (Hook 업그레이드 때 약 0.683 이 잠시 든다) |
| 업그레이드 확장 4회 | 0.1055 | — |
| 새 프로그램 ID 재배포 여유 1회 | 1.0309 | — |
| 계정 rent(mint · 메타 목록 · 토큰 계정 · 화이트리스트 · 분배 기록) | 0.4852 | T03 두 번 실행 0.0156(Config · mint 2개 · 토큰 계정 8개 · 항목 8개 · 수수료 포함) + **게이트웨이 devnet 확인 1회 0.00756235**(mint 1 · 메타 목록 · 토큰 계정 4 · 항목 4 · 트랜잭션 16건 수수료) |
| 수수료 | 0.1200 | 위에 포함 |
| 다른 지갑 5개 × 0.05 | 0.2500 | 0.2500 + 수수료 0.000025 |
| vKRW mint + treasury vKRW 계정(2026-12-05) | — | 0.0025 |
| T12 devnet 확인(게이트웨이 e2e 한 회 + 분배 규칙 시험, 2026-12-05) | — | 0.0175 합(나눠 어림: e2e ≈ 0.011 — 처음 한 번 vKRW 계정 3개 rent 0.0023 · 분배 기록 계정 0.0016 포함, 규칙 시험 ≈ 0.0064) |
| 프런트 첫 관통(백엔드 경유 devnet 한 바퀴, mint `C6AdoCbC…`, 2026-12-06 — 메인 세션 전달) | — | 0.00745 |
| **사용자 지갑 devnet 시험(2026-12-06, §2.5)** | — | **0.013659825**(지갑 하나 한 바퀴 ≈ 0.0021) |
| 합계 | 4.83(×1.2 = 5.79) | **1.6317** 사용, **4.36826 남음**(2026-12-06 00:53 KST, RPC `getBalance` 4,368,260,275 lamports) |

**데모 1회분(새 mint 로 발행 · KYC 3명 · 전송 몇 건) ≈ 0.0076 SOL**(실측), 분배 · 소각까지 하면 ≈ 0.01 SOL(분배 기록 계정 0.0016 은 남는다 — 배분 내역). 남은 4.40 SOL 로 Hook · 분배 업그레이드 버퍼(각 약 0.63~0.68, 돌려받음) · 리허설 수백 회를 덮는다. **데모 · 리허설용 최소 2 SOL 선 위 — 지금 추가 SOL 은 필요 없다.**

### 1.2 프로그램

| 이름 | 프로그램 ID | 배포일 | 업그레이드 권한 | 이유 · 메모 |
|---|---|---|---|---|
| bustar_hook (Transfer Hook · 화이트리스트) | `igLsyugv3Pf9tuijnfjMQyHNFh148ETGKrSzikkMbTa` | 2026-12-04 08:24:55 KST, slot 529,188,061 | authority `3FPa6eidnYAjtFc3um6MK1aBiFYBX1isudtg3Jc2UjL8`(2026-12-04 09:00 게이트웨이 `/v1/status` 가 ProgramData 에서 다시 읽음) | ProgramData `8QT59dtNhSyrByBt2qK4BzYXbV9Ko8guzhNhi5MTPS3D`, 264,768 B, SBPF v3. 소스 `chain/programs/bustar_hook`. 키쌍은 저장소 밖 `/root/.config/bustar/solana-programs/bustar_hook-keypair.json`(700/600) + NAS `bustar/wallet-backup-devnet/solana-programs/`(700/600, 해시 일치). IDL 사본 `chain/gateway/idl/bustar_hook.json`(sha256 `61fdcddd…a32a`, `target/idl` 과 같음) |
| bustar_distribution (분배) | `FHB8U6LFR2f4miNNZjTEveiWXpsQyY9vh4dZs9TUc1fH` | 2026-12-05 23:16:31 KST, slot 529,770,476 | authority `3FPa6eidnYAjtFc3um6MK1aBiFYBX1isudtg3Jc2UjL8`(`solana program show` · 게이트웨이 `/v1/status`) | ProgramData `AtrArnTkpkgvVsho8fhZ7vXDXoiV76ds5JpAsgtcBcVf`, 241,680 B, SBPF v3. 소스 `chain/programs/bustar_distribution`. 키쌍은 저장소 밖 `/root/.config/bustar/solana-programs/bustar_distribution-keypair.json`(700/600) + NAS `bustar/wallet-backup-devnet/solana-programs/`(700/600, 해시 일치). IDL 사본 `chain/gateway/idl/bustar_distribution.json` |

Hook 의 고정 주소(devnet):

| 무엇 | 주소 | 시드 |
|---|---|---|
| Config(권한자 = authority) | `6hHJi2iKaf8QxN8Cd89rmofCbSZMSpTRJQnnpdbSK2Jf` | `["config"]` |
| ExtraAccountMetaList | mint 마다(1.3 표) | `["extra-account-metas", mint]` |
| 화이트리스트 항목 | mint · 지갑마다 | `["whitelist", mint, 지갑]` |

분배 프로그램의 주소(devnet, 프로그램 `FHB8U6LF…`):

| 무엇 | 주소 | 시드 |
|---|---|---|
| 분배 기록 `Distribution`(닫지 않음 — 배분 내역) | 분배마다 | `["distribution", 종목 mint, id(u64 LE)]` — id 는 게이트웨이가 무작위로 |
| 금고(vKRW 토큰 계정, 소유 = 분배 기록 PDA) | 분배마다, 닫기 때 닫힘 | `["vault", 분배 기록]` |

재배포 · 업그레이드 이력:

| 날짜(KST) | 프로그램 | 프로그램 ID | 무엇 · 이유 | 서명 |
|---|---|---|---|---|
| 2026-12-04 08:24:55 | bustar_hook | `igLsyugv3Pf9tuijnfjMQyHNFh148ETGKrSzikkMbTa` | 최초 배포(T03) | `4PVDssCLpjdsAjs1FR5XH55yf7hMTXaexBkkA9TwqfJWWf6WwxVeV6ERJFYVNyw9WJwXJ8SqRTNXkuUoycTcHiM6`(finalized) |
| 2026-12-04 08:25:07 | bustar_hook | 〃 | Config 생성(업그레이드 권한자만 가능) | `5qdFT1751rGjPuJf8jUXezrdKTYwaPjEV75fwzYKMhTj8pHyGLXEKwNT6MJrnWahXZbSeFU8ppWhbN2HbdWQ9YuD`(finalized) |
| 2026-12-05 23:16:31 | bustar_distribution | `FHB8U6LFR2f4miNNZjTEveiWXpsQyY9vh4dZs9TUc1fH` | 최초 배포(T12 — 분배). 배포 rent 0.622771 = `solana rent 241725`, 버퍼 남지 않음 | `5svBnFtgGxb4VKzwpiodutUya6kJKjDNpTEJa8ALBmSHyAMiXSQsTvzXn4fiVhMQYSPxQi8H3gUSGs3ug5yPybCT`(finalized, Status Ok) |

게이트웨이 작업(2026-12-04)에서는 프로그램을 다시 배포하지 않았다. 2026-12-05 에도 bustar_hook 은 그대로(.so · IDL 해시 같음).

### 1.3 Mint

| 종목 | mint | 확장 | decimals · 발행량 | 메모 |
|---|---|---|---|---|
| **WAVE-27 (게이트웨이 확인 mint — 2026-12-04 09:00 기준 개발용 기본)** | `GjWbinJBLBW9WSASXidcEg2rEGpCgAGGV4XdDcG21Tpw` | TransferHook(→ `igLsyugv…`) · DefaultAccountState(**frozen**) · MetadataPointer · PermanentDelegate(→ authority) + TokenMetadata — RPC finalized 로 확인 | 0 · **40,000**(공급량 40,000) | 2026-12-04 08:56:16 KST, `POST /v1/securities` 로 발행. ExtraAccountMetaList `4ppFxPhfHYZgZ1GRbbs33WPTvN4VkbSuLasHgYNni1PH`. 메타데이터는 T03 과 같음. [탐색기](https://explorer.solana.com/address/GjWbinJBLBW9WSASXidcEg2rEGpCgAGGV4XdDcG21Tpw?cluster=devnet) |
| WAVE-27 (T03 스파이크 mint) | `7HBnqN7r6KyasLrBqMv5y7JQCauCvkkThsbNDKWks57w` | 같음 | 0 · 40,000 발행 → **현재 39,999**(PermanentDelegate 소각 시험 1주) | 2026-12-04 08:27 KST. mint · freeze 권한 = authority(발행량을 체인에서 잠그지 않음). 메타데이터: name `WAVE-27 광안리 썸머 웨이브 페스티벌`, symbol `WAVE-27`, uri = 공시 링크, 추가 필드 `disclosure` · `notice`(가상 데이터 · 모의 연동 · 원금 비보장 (devnet 시연)) · `unit`(1 token = 1주 = 10,000원). 게이트웨이 `GET /v1/securities` 에 `origin: "t03-script"` 로 나온다. [탐색기](https://explorer.solana.com/address/7HBnqN7r6KyasLrBqMv5y7JQCauCvkkThsbNDKWks57w?cluster=devnet) |
| WAVE-27 (1차 실행, 버림) | `7A2ggziWQCXVr4MkPfXSiHPVvBkkpsSNBSSWRXQEGtzN` | 같음 | 0 · 40,000 | 스크립트 확인 처리 오류로 중간에 멈춘 실행의 mint. investor-a 처분제한이 켜진 채 남음. 쓰지 않는다(`chain/records/devnet-t03-run1-aborted.json`) |
| **vKRW 가상 원화(분배용 — 실제 원화 아님)** | `7qAUNPbvzPCCTasYsJbDqQeLmzrwQMug3iybYAMskJh6` | Token-2022 + MetadataPointer + TokenMetadata(Hook · 동결 기본값 없음) — RPC 로 확인 | **0** · 발행량은 분배 때 정산액만큼(`funding: "mint"`) | 2026-12-05 23:16:57 KST 생성 `2YVxYpr8BSxjZQ6nBiH1wXtP5ng7o54qvbdKeyzaQwuujL1RgavRBBnFjtmTLWJ38ZaAwozNvHrgZ3giqSrgQeU`, treasury 계정 `3qRSrSWS…`. 이름 `BUSTAR 가상 원화 (devnet · 가상)`, symbol `vKRW`, 추가 필드 `notice`(가상 토큰 — 실제 원화 아님 · 가치 없음 · devnet 시연용) · `unit`(1 vKRW = 1원(가상)) · `purpose`. mint 권한 authority, **동결 권한 없음**. 게이트웨이 설정 `chain/gateway/payout-token.json`. [탐색기](https://explorer.solana.com/address/7qAUNPbvzPCCTasYsJbDqQeLmzrwQMug3iybYAMskJh6?cluster=devnet) |
| WAVE-27 (12-06 사용자 지갑 · 백엔드 순서 정산 확인 mint, **공급량 0**) | `DmqseR7dQvga5uo7ahQxP185XMsnUexgvSEu87iDjGBv` | 종목 확장 4개 | 0 · 40,000 → 발행인 잔량 39,870 소각 → 분배(130주) → **전량 소각, 공급량 0**(RPC finalized) | 2026-12-06 00:51 KST. 기록 §2.5 · 대체 기록 12장면의 원천. [탐색기](https://explorer.solana.com/address/DmqseR7dQvga5uo7ahQxP185XMsnUexgvSEu87iDjGBv?cluster=devnet) |
| WAVE-27 (T12 확인 mint — 분배 · 소각 끝, **공급량 0**) | `8BL2sw4GuFGpGy9kUDPtwjPG5sU2hzPefkad6m31MnoF` | 종목 확장 4개(위와 같음) | 0 · 40,000 발행 → 분배 → **전량 소각, 공급량 0**(RPC finalized) | 2026-12-05 23:17 KST `POST /v1/securities`. 기록 §2.3. [탐색기](https://explorer.solana.com/address/8BL2sw4GuFGpGy9kUDPtwjPG5sU2hzPefkad6m31MnoF?cluster=devnet) |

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
| 분배 | §2.3 `distribution`(mint `8BL2sw4G…`) | — | — | 2026-12-05 |
| 소각(공급량 0) | §2.3 `burn`(공급량 40,000 → 0). 1주 소각은 T03 `burn-partial` | — | — | 2026-12-05 |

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

### 2.3 T12 — 분배 · 소각 · 관리 주소 (게이트웨이 경유, 2026-12-05, mint `8BL2sw4G…`)

`scripts/gateway-e2e.ts` 를 devnet 게이트웨이(compose `bustar-chain`)에 한 회 — **47단계 모두 기대대로**. 앞 단계(발행 · KYC · 인가 전송 · 비인가 Hook 거부 · KYC 전 동결 거부 · 철회 · 재승인)는 2.1 과 같은 흐름을 새 mint 로 다시 한 것이라 표에서 줄였다(전문: `chain/records/devnet-gateway-2026-12-05T2319.json`).

| 장면(`scene`) | 무엇 | 결과 | 서명 | 탐색기 | 시각(KST) |
|---|---|---|---|---|---|
| — | 종목 발행(새 mint `8BL2sw4G…`, 트랜잭션 4개 중 ①) | 성공 | `4WuNZBagugF2xqYKrwzLbnXyqiWohhtDKN2Bt9qSsLPyogpNHu6KSHdvpvhG1dKZX3N9XosdsqJsUSPryLM25kTp` | [tx](https://explorer.solana.com/tx/4WuNZBagugF2xqYKrwzLbnXyqiWohhtDKN2Bt9qSsLPyogpNHu6KSHdvpvhG1dKZX3N9XosdsqJsUSPryLM25kTp?cluster=devnet) | 23:18:02 |
| `kyc-limit`(장면 없음) | investor-b 수신 한도 100주 — `POST /v1/kyc/limit` | 성공 | `5bRqGKES1CiLAkXij2MSLWt55WFWosuF3hR9F2tYvJkHSGFztgr7zgobnE3onsv5qtrBeawn7HpRNHa6sNsQUHW7` | [tx](https://explorer.solana.com/tx/5bRqGKES1CiLAkXij2MSLWt55WFWosuF3hR9F2tYvJkHSGFztgr7zgobnE3onsv5qtrBeawn7HpRNHa6sNsQUHW7?cluster=devnet) | 23:18:43 |
| **`transfer-over-limit`** | issuer → investor-b 60주(전송 뒤 110 > 100) | **실패 — Hook** `RECIPIENT_LIMIT_EXCEEDED`(6002) | `37JaufSne4CS7CYhnpyhDRp6piub27ajAuz91661YjZP89yebRYfzJ95PN63zyW4CUUs4fmyPTwemM8U8bHzaH9z` | [tx](https://explorer.solana.com/tx/37JaufSne4CS7CYhnpyhDRp6piub27ajAuz91661YjZP89yebRYfzJ95PN63zyW4CUUs4fmyPTwemM8U8bHzaH9z?cluster=devnet) | 23:18:47 |
| — | investor-b 한도 해제(0) | 성공 | `ZArdYKt78rKCvdrH8fihk96N9or51NZewNTyWfHXPVfePDR1ktpgysrbRL1co1L5gD3iSydMtoMYFVWcAYTsv9m` | [tx](https://explorer.solana.com/tx/ZArdYKt78rKCvdrH8fihk96N9or51NZewNTyWfHXPVfePDR1ktpgysrbRL1co1L5gD3iSydMtoMYFVWcAYTsv9m?cluster=devnet) | 23:18:49 |
| — | investor-a 처분제한 켜기 — `POST /v1/kyc/restriction` | 성공 | `5ZJCxFcjksGhB2idt2BL4saoXQuwQgK6q8UZRBeRUEMXvcfcFxGYosxp6qDXz6ZVCPuVcSM1V9uPQCeWZYQee5hw` | [tx](https://explorer.solana.com/tx/5ZJCxFcjksGhB2idt2BL4saoXQuwQgK6q8UZRBeRUEMXvcfcFxGYosxp6qDXz6ZVCPuVcSM1V9uPQCeWZYQee5hw?cluster=devnet) | 23:18:50 |
| **`transfer-restricted`** | investor-a → investor-b 10주 | **실패 — Hook** `SENDER_RESTRICTED`(6003) | `3bUmj7nGBH4Kb95xRpf39JqfYBBnyHbtt5wTkuqFqNSTgBNqgLzyUSTzRbj9mGZnFAuNzm7PFpWGVmpSHVzdHP3c` | [tx](https://explorer.solana.com/tx/3bUmj7nGBH4Kb95xRpf39JqfYBBnyHbtt5wTkuqFqNSTgBNqgLzyUSTzRbj9mGZnFAuNzm7PFpWGVmpSHVzdHP3c?cluster=devnet) | 23:18:53 |
| — | investor-a 처분제한 끄기 | 성공 | `3CJvHpG1Czzivos5tRpAr1EfY6g9hqLzLtMg2Er77hgYEzJLdtimmTo1tNeCjaVEG6NPQBry4QajA4923h9gPrho` | [tx](https://explorer.solana.com/tx/3CJvHpG1Czzivos5tRpAr1EfY6g9hqLzLtMg2Er77hgYEzJLdtimmTo1tNeCjaVEG6NPQBry4QajA4923h9gPrho?cluster=devnet) | 23:18:54 |
| `kyc-revoke-freeze` | investor-b KYC 철회 + 동결(`freeze: true`, changes `whitelist-remove,freeze`) | 성공 | `5TD6NGJGAv3sFMFezMsoHQPcuvtm8VLqSX3MbLyuWsNkf7YtQsxPgMofRf8xGkVmK4d84NGfB62xPdgUU17ggAE8` | [tx](https://explorer.solana.com/tx/5TD6NGJGAv3sFMFezMsoHQPcuvtm8VLqSX3MbLyuWsNkf7YtQsxPgMofRf8xGkVmK4d84NGfB62xPdgUU17ggAE8?cluster=devnet) | 23:18:58 |
| **`transfer-revoked-frozen`** | 동결 철회된 investor-b → investor-a 10주 | **실패 — Token-2022** `ACCOUNT_FROZEN`(17), `frozen.sender: true` | `5yqEUBzdmtvqGwBc3e8RQd86e339ynKLeHm4JKKfdtrVb5YMRnhi87SLMRoeYeQjvTzxSurUeRe67AQUpe5GV9wN` | [tx](https://explorer.solana.com/tx/5yqEUBzdmtvqGwBc3e8RQd86e339ynKLeHm4JKKfdtrVb5YMRnhi87SLMRoeYeQjvTzxSurUeRe67AQUpe5GV9wN?cluster=devnet) | 23:19:00 |
| — | investor-b 재승인(changes `thaw,whitelist-add`) | 성공 | `39dK8Ugh53NfrbCvYkQB5U9VKazDTrwwk1ecL2r145cWvzaZKa253Mni59JnmKqAX52Ak7Sy2SBuavCVAtPfLVto` | [tx](https://explorer.solana.com/tx/39dK8Ugh53NfrbCvYkQB5U9VKazDTrwwk1ecL2r145cWvzaZKa253Mni59JnmKqAX52Ak7Sy2SBuavCVAtPfLVto?cluster=devnet) | 23:19:03 |
| **`distribution`** (대표) | 분배 열기 — 가상 정산 대금 456,000,000 vKRW 발행 → treasury → 금고, 공급량 40,000 기록, 보유자 3명 스냅샷 → 봉인(로그 `BUSTAR_DIST_OPEN` · `_SNAPSHOT` ×3 · `_SEALED`) | 성공 | `MHje1Af67XDxfTrrYoCPxWQeTc61aDvMVniSsYrov137K5ryDHCdMJe5dp1Ajm7t8RvFG5Ud6nVSQoF9FBwWrGU` | [tx](https://explorer.solana.com/tx/MHje1Af67XDxfTrrYoCPxWQeTc61aDvMVniSsYrov137K5ryDHCdMJe5dp1Ajm7t8RvFG5Ud6nVSQoF9FBwWrGU?cluster=devnet) | 23:19:08 |
| 〃 | 지급 issuer: 보유 39,850주(99.625%) → **454,290,000 vKRW**(`BUSTAR_DIST_PAY`) | 성공 | `WS3WdKEf5HKfdP99tMamY3CGiQzV9fv1cVka16DvSuTj6TAvNpt31ZMHfRiMG1DGweLMjhnFLm1AaLPMSqf71sa` | [tx](https://explorer.solana.com/tx/WS3WdKEf5HKfdP99tMamY3CGiQzV9fv1cVka16DvSuTj6TAvNpt31ZMHfRiMG1DGweLMjhnFLm1AaLPMSqf71sa?cluster=devnet) | 23:19:10 |
| 〃 | 지급 investor-a: 보유 100주(0.250%) → **1,140,000 vKRW**(`BUSTAR_DIST_PAY`) | 성공 | `3jUitA5X61eQtHx2DgFP7PGDn8kbi5JXTR5VhL5qJhuerNHLk96Tt6qTyEKKJCw2SSkzgzCBDZXHZ8L93Db6KtRF` | [tx](https://explorer.solana.com/tx/3jUitA5X61eQtHx2DgFP7PGDn8kbi5JXTR5VhL5qJhuerNHLk96Tt6qTyEKKJCw2SSkzgzCBDZXHZ8L93Db6KtRF?cluster=devnet) | 23:19:12 |
| 〃 | 지급 investor-b: 보유 50주(0.125%) → **570,000 vKRW**(`BUSTAR_DIST_PAY`) | 성공 | `2pu3pXwk9sRrRAYPmECLRnJpFNzroUrof4CMMNWNA6wQ7wQEVEYfkUSPEHG1S9FsnUvFYH9Y6H9jsUdF9gFwxewd` | [tx](https://explorer.solana.com/tx/2pu3pXwk9sRrRAYPmECLRnJpFNzroUrof4CMMNWNA6wQ7wQEVEYfkUSPEHG1S9FsnUvFYH9Y6H9jsUdF9gFwxewd?cluster=devnet) | 23:19:14 |
| 〃 | 분배 닫기 — 지급 합 456,000,000 = 정산액, 단수 0, 금고 닫음(`BUSTAR_DIST_CLOSED`) | 성공 | `a9vnttrWeLR4RmFBJBL7dMFvBkGtdAphZ6A3FoLGGxDheijTnFFw5od9webFPB3EvveRoxhNqSyQzHLJ6WXZFdf` | [tx](https://explorer.solana.com/tx/a9vnttrWeLR4RmFBJBL7dMFvBkGtdAphZ6A3FoLGGxDheijTnFFw5od9webFPB3EvveRoxhNqSyQzHLJ6WXZFdf?cluster=devnet) | 23:19:15 |
| — | investor-a 철회 + 동결(청산 동결 — 소각이 동결 계정도 처리하는지) | 성공 | `4Xb4yRuZf2itRSqoo5L8DwhUPeYMSrFpMAxLVMJAqTBH4UmwtqUNd2ZvQfDbQPvJKMMmd8ve63kG4ydRgyKRFjWY` | [tx](https://explorer.solana.com/tx/4Xb4yRuZf2itRSqoo5L8DwhUPeYMSrFpMAxLVMJAqTBH4UmwtqUNd2ZvQfDbQPvJKMMmd8ve63kG4ydRgyKRFjWY?cluster=devnet) | 23:19:19 |
| **`burn`** | PermanentDelegate(authority) 전량 소각, 보유자 서명 없음: issuer 39,850 · investor-a 100(동결 해제 → 소각 → 다시 동결, 한 트랜잭션) · investor-b 50 | 성공 — **공급량 40,000 → 0** | `29hQPwfCiHEdAFFYjbigboYYiSXFkKyqYxLh4YA25xiQp73Dct8XEMmL2YVypmsgdbWHe5oxEgT18ibmcG8y6Hpx` | [tx](https://explorer.solana.com/tx/29hQPwfCiHEdAFFYjbigboYYiSXFkKyqYxLh4YA25xiQp73Dct8XEMmL2YVypmsgdbWHe5oxEgT18ibmcG8y6Hpx?cluster=devnet) | 23:19:22 |

- 분배 기록 계정(체인): `4PzwpReVVXUvWteCDk7WWfWJ9bhY7yQxa1teB5MpYbAm` — [탐색기](https://explorer.solana.com/address/4PzwpReVVXUvWteCDk7WWfWJ9bhY7yQxa1teB5MpYbAm?cluster=devnet). 상태 `closed`, 보유자 3명 · 잔고 합 40,000 = 공급량, 배정 합 456,000,000 = 정산액, 단수 0. `GET /v1/distributions/4PzwpReVVXUvWteCDk7WWfWJ9bhY7yQxa1teB5MpYbAm` 로 다시 읽힌다.
- 지급액 = floor(정산액 × 보유 ÷ 공급량): 456,000,000 × 39,850/40,000 = 454,290,000 · × 100/40,000 = 1,140,000 · × 50/40,000 = 570,000(1주당 11,400 vKRW). 정산액 4.56억은 **시험 값**(WAVE-27 판매율 85% 시나리오의 투자자 몫 = 원금 4억 + 이익 0.56억) — 실제 데모의 정산액은 백엔드(T17)가 정한다.
- **확인(게이트웨이 밖, RPC 직접)**: 위 서명 13개(배포 · vKRW 생성 · 분배 5 · 소각 · 거부 4 등)를 `getSignatureStatuses` 로 — 모두 `finalized`, 성공/실패가 기록과 같음. mint `8BL2sw4G…` 의 공급량 = **0**(`getParsedAccountInfo` finalized). 분배 기록 계정 소유자 = 분배 프로그램(502 B). 지급 전후 vKRW 잔고 변화(RPC) = 지급액 그대로, treasury 변화 = 단수(0).
- 로컬 validator 에서는 단수가 생기는 값(456,000,001 → 단수 1 이 treasury 로 환급)으로도 확인했다(49단계).

### 2.4 분배 프로그램 규칙 — 거부도 체인에 (2026-12-05, `scripts/dist-negative.ts`)

게이트웨이 없이 프로그램을 직접 불러 **프로그램이 스스로 막는지** 확인 — 21개 모두 기대대로(로컬 · devnet 둘 다). 시험 종목은 확장 없는 Token-2022 mint(공급 100 = issuer 70 · investor-a 30, 동결 권한 authority) — 분배 프로그램은 공급량 · 잔고 · 동결 권한자만 읽는다. 기록: `chain/records/devnet-dist-negative-2026-12-05T2321.json`.

| 무엇 | 기대 · 결과 | 오류(분배 프로그램) | 서명 |
|---|---|---|---|
| 시험 종목 mint(확장 없음, 동결 권한 = authority) | 성공 | — | `5zq196kLYpfn52fy6TVGbPWF2kRk8YzDJzSHKFpH5eQQyth8uizCxahYSo6mXobGLmRW7cmjx7vWrxtFktTL7nAF` |
| issuer 70 · investor-a 30 발행 + vKRW 5,000 → treasury | 성공 | — | `5tgA6QjNAF2oqECGAJXE5fgXnwuRseZkvghDqum2BkobZavtFCcqZzfj6vhvq15iKDhUUoXsipXHVVodmJgsNDnc` |
| investor-x 가 분배를 열려 함(종목 동결 권한자 아님) | **실패(의도)** | 6000 `UNAUTHORIZED` | `4awWhVJcjftLSiKxbKnFaUuPEsjSFcNwEK3vJknHkyMbVSpEtvY7H47MxRoutuFvjAqh1BXB1mTxxpJ2xMNH6esP` |
| 스냅샷에 issuer 계정을 두 번 | **실패(의도)** | 6007 `DUPLICATE_HOLDER` | `seq3wNP19tiAFgHcyondCu4rz2Jm5mgJBuyBMjEg2yreDM79W5L9iDzo3zk753w6LVafKXBBmnCscsCnkpzQKSK` |
| 열기 + issuer 만 스냅샷(70/100 — 봉인 안 됨) | 성공 | — | `4MtDKhaiR2otahHcYJBaJPhseviCrH5avNPiMtxbkorjpYUKWgUn2cM7z83c5KmseuW8LeCa7PsTeYzTfcFpvr2z` |
| 봉인 전 지급 | **실패(의도)** | 6005 `NOT_SEALED` | `MY6VyiMdma3zgSXGQpcoUYVCA7sTpQUA2AXbfKCkPvsssAMrMEeMhuLQEfGEP3MUtn4ncUezSTJshfa25kKdeMm` |
| 지급 0건 상태에서 닫기 = 취소(1,000 전액 환급) | 성공 | — | `22JGSJNnpDYyZfsaRmPBSiWCtorqJTtXviD5uRnQa4YcGVBH874iKLetHMeNQHEo8FNyaE6AvrvLro74sDMDXxng` |
| 열기 + 스냅샷(issuer · investor-a = 100/100 → 봉인, 700 · 300 · 단수 1) | 성공 | — | `39AcfH8Lq1bLNT6ww72RQXLmwJCMAXbyaLsfENabBg5LwNAbdL96ApkwH9sHxiR4Yq3SsUTqZeUMAV4gfyQtsfQP` |
| 봉인 뒤 스냅샷 다시 | **실패(의도)** | 6004 `NOT_OPEN` | `5DyU2yEjfGvqLGSRPYtCKjj4Jto8Aor4wfEHsntxrfRgQF6BQaZSzVhqSaNE1tBnHKM1qkQTEeRcx93B6bfyKnxk` |
| issuer 몫을 investor-a 계정으로 | **실패(의도)** | 6012 `WRONG_RECIPIENT` | `3Qr6EzCe4aeZxuPGumonF4VkHzD9ftSkssBHSQrYzFVbRiKexWVsZ1JMSrWoWA7bweXM2bXaW4GonSwruG2ozyEE` |
| issuer 에게 700 | 성공 | — | `2LgxskmLKDEnRcgiKnHDAyw3YQFHHVUbAdqS84RXjkrKcCEuPeU9h9VWnZLvUQy9HTcJ3Qav5jrUoC2GYokTeiuo` |
| issuer 에게 다시 | **실패(의도)** | 6011 `ALREADY_PAID` | `2MFzzWETmWCgKtj55w2PEqqkm24dhgRytSnp31BUNqjBh48TFLwrMDg5LQMrex14k69ES7XEqCqK9SfNHe56LwQu` |
| 다 주기 전 닫기 | **실패(의도)** | 6013 `CANNOT_CLOSE` | `4AVFq57BLw7L7kuiPRgRxnEJuJtxq6wJfHzbpVtsf1uyrhsJzj9tjAr2vMAPNK5QNoZyCb7RvCKXpdShWrQZv2sf` |
| investor-a 에게 300 | 성공 | — | `456nxye8YZrAPviRwXXXaH2kFYtqP4CFDwawcvJZQcrgCd1cNg113bJG9vF51qesxkzrNKkZPV5T6ahdiY6S7TGX` |
| 닫기(단수 1 환급) | 성공 | — | `kgUmrQwqpnoKwr5VoS3dPYCyCisnaa5K8y66AJwQGvkxqDp1TURzDMG8mCWArh3bFgAprervHpmZKWuEPBvc3pQ` |
| 열기(스냅샷 없음, 공급 100 기록) | 성공 | — | `33y7XpJzMbBPeniGB1s9QQx1nSwEaqtFvGMMa2gccvML4FDdqNV7wVWaMhK5mhpPXxXTphiUgaaPJuMwDaSRG4St` |
| issuer 에게 1주 더 발행(공급 101) | 성공 | — | `4HoziFdgmHwcyH1iZhFx2YtAmguwGqQfgKmUTRSyrHY1TnquxkKNNDkxdscJG1Rd7HqhGQzaTDy8D4WB2T9YYE7K` |
| 스냅샷 issuer 71 + investor-a 30 = 101 > 100 | **실패(의도)** | 6008 `SNAPSHOT_EXCEEDS_SUPPLY` | `3DKiNp43WbkAqDqzYEYbJ5MGpzsQSwZX1pJdTFKSJgA6XNXGy6XMk7qet1Q9Jrn7quY1JmFi82mPa1ybcptHXjZM` |
| 취소(환급) | 성공 | — | `ZLxc3NzSyp5eDxPjbm1zznXPgtq7dEg3ednGHi4cRqfaZjdCuVhnLv1AGHgusQcz1EbULi1dDAfo46KrqbbjVp5` |

- 상태 확인(계정 읽기): 취소한 분배는 `cancelled` · 환급 1,000, 정상 분배는 `closed` · 지급 700 · 300 · 단수 1 환급.
- 탐색기: `https://explorer.solana.com/tx/<서명>?cluster=devnet`

### 2.5 사용자 지갑(수탁형) · 배정 일괄 전송 · 백엔드 순서 정산 — 2026-12-06 (게이트웨이 경유, mint `DmqseR7d…`)

`scripts/wallet-e2e.ts` 를 새 코드의 게이트웨이(시험용 별도 컨테이너 — 운영 `bustar-chain` 은 그대로 두고)에 devnet 한 회 — **게이트웨이 단계 44개 모두 기대대로**(끝의 스크립트 쪽 비용 집계만 공용 RPC `getTransaction` 429 로 멈춤 → 아래 비용은 간격을 두고 RPC 로 다시 잼, 스크립트도 고침). 계약은 §3.12 · §3.5. 기록: `chain/records/devnet-wallet-main-2026-12-06T0052.json`(**암호문은 `<redacted>` — 기록 · 대체 기록 · 로그에 암호문 · 열쇠 없음 확인**).

- 시험 사용자 지갑(가입 역 — walletRef `e2e-20261205155132-user-1` · `-2`, 암호문은 기록하지 않아 버린 지갑): **지갑 1 `DhdaPmubrsDR6TYD9vkXXRiomBUrn4Qds3nseGLQuLbV`** · **지갑 2 `8J7CaDggnRYn5wRj1n5EY3VquzpX8fXTKBuALQXiyjgo`**. SOL 잔액 0 그대로(수수료 · 임대료는 authority).
- 종목 mint `DmqseR7dQvga5uo7ahQxP185XMsnUexgvSEu87iDjGBv`(확장 4개 + 메타데이터, 40,000 → **공급량 0** — RPC finalized 로 따로 확인).

| 장면(`scene`) | 무엇 | 결과 | 서명 |
|---|---|---|---|
| `security-create` | 종목 발행(4 트랜잭션 중 ①) | 성공 | `35SUx5UMT3soJkCrHWdxzzqomX7mwSQ2CQrBeydbFzhCxSRJoXEcGkL88YbNXLXLZXbuDSwrkSnrAU5ERPVfmcXB` |
| — | **가입 — 지갑 1 만들기 + 종목 토큰 계정(기본 동결)** `POST /v1/wallets { walletRef, mint }` | 성공 — `accountState: frozen` · 화이트리스트 밖 | `3qUPFHxd8hpZgXMYThrur8k8HzoK2LGH2FrC2a8rVP8ixsRy93YzT9RtgEcmo9P1hyAhsXRV1hCcppjAQoUXcH3a` |
| — | 가입 — 지갑 2(`mint` 없이 — 체인 쓰기 없음) | 성공, 서명 없음 | — |
| — | 같은 키 다시 → 같은 공개키 · 같은 암호문 / 다른 키 · 같은 walletRef → 같은 지갑(`existing: true`) / walletRef 꼴 틀림 → 400 | 기대대로 | — |
| — | 잔고 읽기 `GET /v1/wallets/{지갑 1}?mint=` — KYC 전: 0주 · `frozen: true` · `whitelisted: false` · `kind: user` · SOL 0 | 기대대로 | — |
| — | KYC 전 issuer → 지갑 1 10주(가입 때 만든 동결 계정) | **실패 — Token-2022 `ACCOUNT_FROZEN`** | `4arPRKkSEDfNqgBTLyALvT8tzd3UvQJMzWY5UdQ7PeczPVpCyoXeWn5xk7Mje2KpJfjtP1TMc3ptAeDn99dm24ha` |
| `kyc-approve` | investor-a KYC 승인 | 성공 | `3H1DGThZEgVRS22CYtN7f4xyBUTg6LCW5L33G2RhV6xDkcEaXh6KAfGqVPYh5sJvRFNhAo9E6X6bcYGACfU8HPB` |
| — | **지갑 1 KYC 승인**(공개키로 — `thaw,whitelist-add`) | 성공 | `4voUkqjKn3RkTc32cEp4xZQcW7WSscMFYSbXtmeto14MLPWck5uWamKM66X59cEHrTtBt1JrupuCPM6fNwCeBEo1` |
| — | **지갑 2 KYC 승인**(`create-token-account,thaw,whitelist-add`) | 성공 | `5SPDvEzqxpP1zMqeFZhYqXcmVE2UGh4QjNoA6SrPqTqWh4Y2Vr71raczkWpi58JqkTLXqREigqwVMd6fdLp6PZRz` |
| `transfer-authorized` | issuer → investor-a 40주 — `BUSTAR_HOOK_PASS` | 성공 | `3E2aKkLPNNYXf8L5WePfd4NmvZqB4AR2w44F6CXoVV8rLYtCvLSGzj97qpKYTJiRpCtyemc5M2nMt8T4J397gvch` |
| `token-account-thaw-only` | investor-x 토큰 계정 + 동결만 해제 | 성공 | `4KhDd2zHKw29djEPBSFJBBb9b4GkwJrw4SkiD6VSAAnG3urhDzp5opXvHwhP2pW6s15CjS1WWCk3ZURPRb5bXNnS` |
| **`transfer-unauthorized`** | issuer → investor-x 10주 | **실패 — Hook `RECIPIENT_NOT_WHITELISTED`** | `Kvnma4TQygzeVXV3B28qCU158pdXULfnBmdomrXsLGxJz7tkvVvRkzFSm27uquZCYxXPyBqcw6GauRsVrY5uyKK` |
| `transfer-frozen` | KYC 전 issuer → investor-b 20주 | **실패 — Token-2022 `ACCOUNT_FROZEN`** | `2j3B5SVwrjoWkWSgJv7oe3CLUHg7ip7Nu6bhWukUgTFRRcjYhE8KkxLfYdQH4sJwVFN6xNuZe5a1Q88uJ58DEngo` |
| — | investor-b KYC 승인 | 성공 | `3ynmuMLBf95so33mM3be4y6bQGSi6RM357NFDYFge3rAcmYBmY6RFxHe1D1YeHc7AziPQ462GpUhk9VMBsuSGB8c` |
| — | 일괄 전송 합 40,000 > 발행인 잔고 → `409 INSUFFICIENT_TOKEN_BALANCE`(체인 쓰기 없음) | 기대대로 | — |
| **`transfer-batch`** | **배정분 일괄 전송** issuer → 지갑 1 40 · 지갑 2 30 · investor-b 20(사람마다 서명) | 성공 3/3 | 지갑 1 `Jng1mxtQJrDzGb6G1H866bMB3do2AiL5eMHwps7pFYMw6HyDWBqQByeVLUAdGcTHbx58yX3ZcKdZAj9QwrSfuW5` · 지갑 2 `3jrQL7UcNft7xgdHEs4cUYsnTFsioNYutiRc8CejEnoFcZvAjj7uyZm9ZEpL1V9fSGXZdGncTXefXF67FYeJpNNF` · investor-b `45nL3tPfNE9THbPzDyirsKBwiu1Fp5DSD6Jm4TufosB137ste2kTqDitggvzfqAaBtMeAuhA81niMfTj8YjF4Rfv` |
| — | 같은 키로 일괄 전송 다시 → 같은 결과(체인 쓰기 0) · 잔고 읽기 지갑 1 = 40주 · 동결 해제 · 화이트리스트, 5초 안 다시 → `cache.hit` | 기대대로 | — |
| — | 사용자 서명 오류(체인에 가지 않음): signer 없음 `SIGNER_NOT_HELD` · walletRef 다름 / 다른 지갑 암호문 `WALLET_DECRYPT_FAILED` · 공개키 불일치 `WALLET_PUBLIC_KEY_MISMATCH` · keyVersion 2 `WALLET_KEY_VERSION_UNSUPPORTED` · 데모 지갑에 signer 400 | 기대대로 | — |
| **`wallet-transfer-authorized`** | **사용자 서명** 지갑 1 → 지갑 2 5주(허가 지갑) — `BUSTAR_HOOK_PASS`, 35 · 35 | 성공 | `2vke3JWe6S1PpFcj9psoKLLStU9d89Y3oJ2qTxSBKoaC5D1XQgCTS3hYzumi8XfYdfzEd6LmiFUzYeG3mM2hQ9Ps` |
| **`wallet-transfer-unauthorized`** | **사용자 서명** 지갑 1 → investor-x 5주 | **실패 — Hook `RECIPIENT_NOT_WHITELISTED`**, 잔고 그대로 | `37bW7yzJHoNHottVKSBDwa1CXXFJWGhbtVpRciMVd3hwNQc3EjjvFSyRTsWY8FbVyunZoCwLwKo9uNQ9jHbHJ4HF` |
| **`burn-issuer-remainder`** | 정산 ① 발행인 잔량 부분 소각 39,870주(데모 지갑 밖 배정분) — 공급량 40,000 → 130 | 성공 | `59wQfGEa7XBRp2jQPp2Ewh5Bi4gexeDWNo9sf8xhK9CUj2rcWCVugLG4bYnqVUn9c7T9t1MMGQbf8qBrmnKz15Zk` |
| **`distribution`** | 정산 ② 분배(투자자 보유분만) — 130주 × 1주당 11,420 = **1,484,600 vKRW(가상)**, 단수 0. 분배 기록 `fkFyCZ58dikkuQ41JTbV8ymYfnkQb6mKZhPKHPCgeFv` | 성공(열기) | `2DjgdjpWrNsT3KQpiHNwFZmtAike24pwiJLzDuBTUsDiY1u8LesJFFpzGxHXTEf5V4Zs2VfvTFqGV9fBVQXg3EJS` |
| 〃 | 지급 investor-a 40 → 456,800 | 성공 | `mB4ikj9SfNqaDFcdDvPWWAxwxq2M33eEg6dx1UXjpjG9XxP45AqYs23UTgjWnZ9PSJdpUm8hqhT7CKkEDnTNDuD` |
| 〃 | 지급 지갑 2 35 → 399,700 | 성공 | `5xu3rznYu91eSqB6wdi7UAkDQqhjxapYbYngAq2LUxjQwfSeqG4eSbr2y2UqNL5eEWagPghDZVR6bhqLAgZiiCAu` |
| 〃 | 지급 지갑 1 35 → 399,700 | 성공 | `3Af3hrPn9tPYVa8BkzDVPyWuR8sQmgezXVDin6qxB2JtvVAQgzerwYZg7j36uSCCBuXY9BrkxvvrkrNBEw9QmKAh` |
| 〃 | 지급 investor-b 20 → 228,400 | 성공 | `64HaJzA1WUY747xgbZ9HQkmXyvvgedi8PTwKupj4UBP2XAvKFTnnPKD341gWFJDBL15TJraeVCc5y2NTQ75eZxC6` |
| **`burn`** | 정산 ③ PermanentDelegate 전량 소각(사용자 지갑 포함, 보유자 서명 없음) — 공급량 130 → **0** | 성공 | `2HcjRVm6TfkRfziDuXAMBKEpvmcpESu45i9WJ3PQTuBnX3XHGVeWq4eWeXQEE9iwvtS6XxxP4G4kWzAvCAxiEEa4` |
| — | 잔고 읽기 지갑 1 — 종목 0주 · vKRW 399,700 / RPC 직접(finalized): mint 공급량 0, 지갑 1 = WAVE-27 0 · vKRW 399,700 · SOL 0 | 기대대로 | — |

탐색기: `https://explorer.solana.com/tx/<서명>?cluster=devnet` · 지갑 `https://explorer.solana.com/address/DhdaPmubrsDR6TYD9vkXXRiomBUrn4Qds3nseGLQuLbV?cluster=devnet`

**지갑 하나당 SOL(authority 가 냄, devnet 실측 — 트랜잭션 메타의 authority 잔액 변화):**

| 무엇 | lamports | SOL | 내역 |
|---|---|---|---|
| 지갑 만들기(`mint` 없이) | 0 | 0 | 키쌍만 — 체인 쓰기 없음 |
| 지갑 만들기 + 종목 토큰 계정(동결) | 785,225 | 0.000785 | 토큰 계정 임대료 780,225(175 B) + 수수료 5,000 |
| KYC 승인(토큰 계정 있음) | 545,750 | 0.000546 | 화이트리스트 항목 임대료 540,750 + 수수료(철회하면 항목 임대료는 돌아온다) |
| KYC 승인(토큰 계정까지 만듦) | 1,325,975 | 0.001326 | 위 둘 + 수수료 |
| 배정분 받기(일괄 전송 한 사람) | 10,000 | 0.00001 | 수수료(서명 2개 — authority · issuer) |
| 사용자 보내기(성공이든 Hook 거부든) | 10,000 | 0.00001 | 수수료(서명 2개 — authority · 사용자) |
| 분배 받기(처음 — vKRW 계정 생성) | 772,350 | 0.000772 | vKRW 계정 임대료 767,350 + 수수료. 두 번째 분배부터 수수료만 |
| **한 사용자 한 바퀴(가입 + KYC + 배정 + 분배)** | **≈ 2,113,000** | **≈ 0.0021** | 새 데모 회차(새 mint)마다 토큰 계정 + 화이트리스트 ≈ 0.0013 이 다시 든다 |

하루 상한 30 × 0.0021 ≈ **0.063 SOL/일**이 최대(가입이 상한까지 차고 모두 한 바퀴 돌 때).

- 이 devnet 시험 전체: **0.013659825 SOL**(4.381920100 → 4.368260275, 2026-12-06 00:51~00:53 KST — 새 mint 1 · 토큰 계정 · 항목 · 분배 기록 계정 · 트랜잭션 약 30건).
- 로컬 validator(같은 날, `scripts/wallet-local-e2e.sh`): main 46 + 재시작 3(`WALLET_SECRET_NOT_RETAINED` · `WALLET_REF_EXISTS` · 재시작 뒤 PG 암호문으로 서명 → 체인까지 감) + 열쇠 없음 4(만들기 · 서명 503, 읽기 200) + 다른 열쇠 1(`WALLET_DECRYPT_FAILED`) — **모두 기대대로**, 하루 상한 4 로 띄워 5번째 → `429 WALLET_DAILY_LIMIT`, 게이트웨이 로그 · `/data` · 기록 38개 파일에 시험 열쇠 · 암호문 없음.
- **지갑 암호화 열쇠**: `deploy/dev/chain.env` 의 `BUSTAR_WALLET_ENCRYPTION_KEY`(2026-12-06 00:51 KST `openssl rand -base64 32`, 600). NAS 백업 `/mnt/nas/bustar/wallet-backup-devnet/wallet-encryption/BUSTAR_WALLET_ENCRYPTION_KEY.v1`(디렉터리 700 · 파일 600, **원본과 sha256 일치**). `keyCheck` = `dc1a4a16`(`/v1/status` — 백업과 대조용). 저장소 안에 열쇠 원문 없음(검색으로 확인). 사용자 지갑 키 자체는 PG(백엔드)에만 — 암호문, NAS 백업 대상 아님(데모 · devnet).
- 2026-12-06 00:54 KST 운영 게이트웨이(compose `bustar-chain`)를 새 이미지로 다시 만듦(프런트 첫 관통이 끝난 뒤 · 직전 10분 요청 없음 확인): `/v1/health` 200, `/v1/status` `walletVault.configured: true` · `keyCheck dc1a4a16` · `dailyLimit 30`, 대체 기록 19장면, 백엔드 `GET /api/v1/admin/chain/status` → `reachable: true` · 200, 데모 리셋 1회(`default`, `chainReset: false`) 정상.

## 3. 게이트웨이 계약 (T27 — 2026-12-04 완성, devnet 으로 확인 · 2026-12-05 T12 주소 더함 · 2026-12-06 사용자 지갑 더함)

### 3.1 공통

| 무엇 | 값 |
|---|---|
| 주소 | 백엔드(컨테이너)에서 `http://bustar-chain:8090`(cws-shared 망), 호스트에서 `http://127.0.0.1:18410`. **밖에 열지 않는다**(터널 · 0.0.0.0 바인드 없음). |
| 인증 | `/v1/health` 를 뺀 모든 주소에 `Authorization: Bearer <BUSTAR_CHAIN_TOKEN>`. 값은 `deploy/dev/.env`(600)의 `BUSTAR_CHAIN_TOKEN`(64자 hex, 2026-12-04 무작위 생성) — 백엔드는 여기서 읽는다. 게이트웨이는 **2026-12-05 부터 `deploy/dev/chain.env`(600) 에서 같은 값을 읽는다**(최소 권한 분리 — 두 파일의 값이 같아야 한다. 토큰을 바꾸면 둘 다 바꾸고 두 컨테이너를 다시 만든다). 없거나 틀리면 `401 UNAUTHORIZED`. 게이트웨이는 토큰이 32자보다 짧으면 뜨지 않는다. 토큰을 로그 · 응답에 싣지 않는다. |
| 꼴 | JSON 만(`content-type: application/json`), 경로 앞머리 `/v1`, 본문 64KB 이하. |
| 멱등 | **모든 쓰기(POST)는 `Idempotency-Key` 머리 필수**(백엔드의 요청 번호, 영숫자 `.` `_` `:` `-` 1~200자). 규칙은 §3.6. |
| 수량 | 토큰 수량은 **최소 단위 정수**. 요청에는 JSON 숫자(안전 정수) 또는 숫자 문자열, 응답은 늘 **문자열**(`"40000"`). WAVE-27 은 decimals 0 이라 1 = 1주. |
| 지갑 지칭 | `wallet` · `from` · `to` · `issuer` 에 **지갑 이름**(§1.1 의 `issuer` · `investor-a` · `investor-b` · `investor-x` · `treasury` · `authority`) 또는 **base58 공개키**. 서명이 필요한 자리(`from`)는 게이트웨이가 키를 가진 이름만 된다(`422 SIGNER_NOT_HELD`). api.md 의 `walletLabel` 을 그대로 넘기면 된다. **(2026-12-06) 사용자 지갑(§3.12)은 공개키로 부른다** — 받는 자리 · KYC · 읽기는 공개키만, 보내는 자리(`from`)는 공개키 + `signer`(§3.5 `POST /v1/transfers`). |
| 수수료 | authority 가 모든 트랜잭션의 fee payer. 보유자 지갑은 자기 토큰을 보낼 때 소유자 서명만 한다(SOL 이 필요 없다). |
| 순서 | 체인 쓰기는 게이트웨이 안에서 **한 번에 하나씩** 줄을 선다(같은 계정을 동시에 건드려 서로 깨지지 않게, 공용 RPC 429 도 피한다). 읽기는 줄을 서지 않는다. 연속 트랜잭션 사이에 1.5초(`BUSTAR_STEP_DELAY_MS`). |
| 시간 | devnet 실측: 전송 · KYC 2~4초, 종목 발행(트랜잭션 4개) 약 6.5초. RPC 가 느리면 blockhash 만료(약 60~90초)까지 기다린다. **백엔드 HTTP 제한 시간은 120초 이상**으로. `commitment: "finalized"` 를 요청하면 최대 45초 더. |
| 확정 | `getSignatureStatuses` 폴링으로 확인한다(웹소켓을 쓰지 않는다 — 공용 devnet RPC 가 웹소켓을 429 로 막는다). 기본은 `confirmed` 에서 돌려준다. 본문에 `"commitment": "finalized"` 를 넣으면 finalized 까지 기다린다(45초 안에 안 되면 `confirmed` 로 돌려줌). 나중에 `GET /v1/tx/{서명}` 으로 finalized 를 확인할 수 있다. |
| 업무 규칙 | 게이트웨이는 **모른다**(누가 승인했는가 · 투자한도 원화 계산 · 정산액). 백엔드가 정한 값을 체인에 쓰고, 체인이 말한 결과를 그대로 돌려준다. 거부될 전송도 막지 않고 보낸다. |
| 체인 | devnet 만. 게이트웨이 `BUSTAR_CLUSTER` 는 `devnet` · `localnet` 만 받는다. RPC 는 `SOLANA_RPC_URL`(`deploy/dev/chain.env`, 비우면 `https://api.devnet.solana.com`). 응답 · 로그에는 RPC 호스트만 싣는다(유료 RPC 키 보호). |

### 3.2 쓰기 응답의 공통 꼴

체인에 다녀온 쓰기는 성공이든 **체인 거부든 HTTP 200** 이고, `ok` 로 가른다.

| 필드 | 뜻 |
|---|---|
| `ok` | `true` = 모든 트랜잭션 성공. `false` = 체인(또는 사전 시뮬레이션)이 거부 — `error` 를 본다. |
| `source` | `"live"` = 방금 실행 / `"replay"` = §3.8 의 미리 실행한 기록(이때 `scene` · `recordedAt` · `verified` · `notice` 가 붙는다). 쓰기 주소는 늘 `live` 만 돌려준다. |
| `operation` | `security.create` · `kyc.approve` · `kyc.revoke` · `kyc.limit` · `kyc.restriction` · `token-account.open` · `transfer` · `distribution` · `burn`(2026-12-05 더함) · `wallet.create` · `transfer.batch`(2026-12-06 더함) |
| `signature` | 대표 트랜잭션의 서명(실패가 있으면 그 실패 트랜잭션). 체인에 쓸 일이 없었으면(`alreadyApproved` 등) 또는 사전 시뮬레이션에서 막혔으면 `null`. |
| `explorerUrl` | `https://explorer.solana.com/tx/<서명>?cluster=devnet` |
| `commitment` | `"confirmed"` · `"finalized"` · `null`(트랜잭션 없음) |
| `slot` | 대표 트랜잭션의 slot |
| `error` | `null` 또는 §3.3 의 오류 객체 |
| `logs` | 대표 트랜잭션의 체인 로그 전문(문자열 배열). 거부 사유 줄(`BUSTAR_HOOK_REJECT …` · `Program log: Error: Account is frozen`)이 여기 있다. |
| `transactions` | 이 요청이 보낸 트랜잭션 전부(발행은 4개, 분배는 보유자 수 + 2개): `step` · `ok` · `signature` · `explorerUrl` · `commitment` · `slot` · `blockTime` · `feeLamports` · `preflight` · `error` · `logCount` |
| `idempotency` | `{ key, repeated, firstRequestedAt, stored }` — `repeated: true` 면 같은 키의 이전 결과(체인에 다시 쓰지 않았다). `stored: false` 면 이 결과는 굳혀지지 않았다(§3.6). |
| (작업별) | `security` · `kyc` · `tokenAccount` · `transfer` + `before` · `after` · `distribution` · `burn` — §3.5 |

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
| `distribution` | **BUSTAR 분배 프로그램이 거부**(2026-12-05 더함) — 스냅샷 · 지급 규칙 | "분배 프로그램이 거부" — 정상 흐름에서는 나오지 않는다 |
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
| `UNAUTHORIZED` | distribution | 6000 | 종목 동결 권한자(운영 권한자)가 아닌 서명으로 분배 열기 | `4awWhVJc…` |
| `NOT_OPEN` | distribution | 6004 | 봉인된 뒤 스냅샷 | `5DyU2yEj…` |
| `NOT_SEALED` | distribution | 6005 | 스냅샷 잔고 합이 공급량에 못 미친 채 지급 | `MY6VyiMd…` |
| `DUPLICATE_HOLDER` | distribution | 6007 | 같은 보유자 계정을 두 번 기록 | `seq3wNP1…` |
| `SNAPSHOT_EXCEEDS_SUPPLY` | distribution | 6008 | 기록 잔고 합 > 연 때의 공급량 | `3DKiNp43…` |
| `SUPPLY_CHANGED` | distribution | 6009 | 봉인 순간 공급량이 연 때와 다름 | 미확인(방어 검사) |
| `ALREADY_PAID` | distribution | 6011 | 같은 보유자에게 두 번 지급 | `2MFzzWET…` |
| `WRONG_RECIPIENT` | distribution | 6012 | 스냅샷 지갑이 아닌 계정으로 지급 | `3Qr6EzCe…` |
| `CANNOT_CLOSE` | distribution | 6013 | 모두 지급하기 전 닫기(지급 0건이면 취소로 닫힌다) | `4AVFq57B…` |
| 그 밖의 분배 오류 | distribution | 6001~6014 | `ZERO_AMOUNT` · `ZERO_SUPPLY` · `TOO_MANY_HOLDERS` · `INVALID_HOLDER_ACCOUNT` · `INVALID_INDEX` · `MATH_OVERFLOW` | 미확인(코드 매핑만) |
| `TOKEN_2022_ERROR_<n>` · `HOOK_ERROR_<n>` · `DISTRIBUTION_ERROR_<n>` · `TRANSACTION_FAILED` | | | 위에 없는 번호 — `reason` · `logs` 를 그대로 보인다. Anchor 제약 위반(IDL 밖)은 로그의 `Error Code` 를 대문자로(예 `CONSTRAINT_HAS_ONE`) — 2026-12-05 더함 | — |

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
| 409 | `SNAPSHOT_INCOMPLETE` | 분배: 찾은 보유자 잔고 합 ≠ 공급량(`details.supply` · `found` · `holders`) — 체인에 쓰지 않음 | 원인 확인 뒤 새 키로 |
| 409 | `NOTHING_TO_DISTRIBUTE` | 분배: 공급량 0(소각 뒤) | 아니오 |
| 409 | `INSUFFICIENT_PAYOUT_FUNDS` | 분배 `funding: "treasury"`: treasury vKRW 잔고 < 정산액 | `funding: "mint"` 또는 새 키로 |
| 409 | `SNAPSHOT_NOT_SEALED` | 분배: 연 뒤 보유가 바뀌어 봉인 안 됨 — 금고의 정산액은 그대로(드묾, §3.5 복구) | bustar-solanadev |
| 409 | `NO_TOKEN_ACCOUNT` | 부분 소각: 토큰 계정이 없는 지갑 | 고쳐서 |
| 404 | `DISTRIBUTION_NOT_FOUND` | `GET /v1/distributions/{address}` — 분배 기록이 없음 | 아니오 |
| 422 | `TOO_MANY_HOLDERS` | 분배: 보유자 64명 초과 | 아니오(프로그램 상한) |
| 503 | `PAYOUT_TOKEN_NOT_CONFIGURED` · `TREASURY_KEY_MISSING` | 게이트웨이 설정 문제(vKRW mint · treasury 키) | bustar-solanadev |
| 413 | `BODY_TOO_LARGE` | 본문 64KB 초과 | 아니오 |
| 422 | `UNKNOWN_WALLET` · `SIGNER_NOT_HELD` | 모르는 지갑 이름 · 게이트웨이가 키를 갖지 않은 송신자 | 아니오 |
| 422 | `NOT_A_BUSTAR_SECURITY` | Token-2022 가 아니거나 Hook 이 BUSTAR Hook 이 아닌 mint(`details.reason`) | 아니오 |
| 501 | `NOT_IMPLEMENTED` | (2026-12-05 부터 쓰는 주소 없음 — 분배 · 소각 구현) | — |
| 503 | `RPC_UNAVAILABLE` (`layer: "rpc"`) | RPC 불통 · 429 가 재시도(최대 4회, 1·2·4·8초) 뒤에도 계속 | **같은 키로** 다시(§3.6) |
| 503 | `NOT_LANDED` (`layer: "rpc"`) | blockhash 유효 시간 안에 확정되지 않음 — **체인에 없다**(`details.signature` 는 체인에 없는 서명) | **같은 키로** 다시 — 새로 보낸다 |
| 503 | `TX_DETAIL_UNAVAILABLE` (`layer: "rpc"`) | 확정은 됐는데 내용을 아직 못 읽음 | **같은 키로** 다시 — 이어서 읽는다 |
| 500 | `INTERNAL` | 게이트웨이 버그 | 같은 키로 한 번, 그래도면 bustar-solanadev |
| 409 | `WALLET_REF_EXISTS` | (2026-12-06) `POST /v1/wallets`: 이 `walletRef` 로 이미 지갑을 만들었고 그 응답이 메모리(10분)에 없음(`details.publicKey`) | 새 `walletRef` · 새 키로 |
| 409 | `WALLET_SECRET_NOT_RETAINED` | (2026-12-06) `POST /v1/wallets` 같은 키 재요청인데 10분이 지났거나 게이트웨이가 다시 떠서 암호문이 없음(`details.publicKey`) — 첫 응답을 저장하지 못한 경우 | 새 `walletRef` · 새 키로(옛 공개키는 버림) |
| 409 | `INSUFFICIENT_TOKEN_BALANCE` | (2026-12-06) `POST /v1/transfers/batch`: 수량 합 > 보내는 지갑 잔고(`details.balance` · `total`) — 체인에 쓰지 않음 | 고쳐서 |
| 422 | `WALLET_DECRYPT_FAILED` | (2026-12-06) `signer` 복호화 실패 — 암호문 · `walletRef` · `publicKey` · 열쇠 중 하나가 다름(AAD 불일치 포함). 사유에 암호문 · 평문 없음 | 아니오(PG 값 확인) |
| 422 | `WALLET_PUBLIC_KEY_MISMATCH` | (2026-12-06) 복호화한 키의 공개키 ≠ `signer.publicKey`, 또는 `signer.publicKey` ≠ `from` | 아니오 |
| 422 | `WALLET_KEY_VERSION_UNSUPPORTED` | (2026-12-06) 게이트웨이에 그 `keyVersion` 열쇠가 없음(지금은 1 만) | 아니오 |
| 429 | `WALLET_DAILY_LIMIT` | (2026-12-06) `POST /v1/wallets` 하루 생성 상한(KST 0시 기준, 기본 30) — `details: { limit, issuedToday, resetsAt }`. 체인 · 열쇠를 쓰지 않음 | `resetsAt` 뒤 |
| 503 | `WALLET_KEY_UNAVAILABLE` | (2026-12-06) 지갑 암호화 열쇠가 없거나 꼴이 틀림 — **fail closed**: `POST /v1/wallets` · `signer` 가 든 요청만. 읽기는 된다 | bustar-solanadev(열쇠 설정) |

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
| `POST /v1/kyc/revoke` | KYC 철회 = 화이트리스트 제거(+ 선택 동결) | `remove_from_whitelist` (+ FreezeAccount) | **구현 · devnet 확인**(동결 없이 12-04, **동결 포함 12-05**) |
| `POST /v1/kyc/limit` | 수신 한도(토큰 수량, 0 = 없음) | `set_limit` | **구현 · devnet 확인(12-05)** |
| `POST /v1/kyc/restriction` | 처분제한 켜기 · 끄기 | `set_restriction` | **구현 · devnet 확인(12-05)** |
| `POST /v1/token-accounts` | 토큰 계정 열기(+ 선택: 동결만 해제) — 시연 준비용 | ATA 생성 (+ ThawAccount) | **구현 · devnet 확인** |
| `POST /v1/transfers` | 토큰 전송(거부도 서명 · 로그 · 사유) | (받는 ATA 생성) + TransferChecked + Hook 추가 계정 | **구현 · devnet 확인**(성공 · Hook 거부 2종 · Token-2022 거부) |
| `GET /v1/tx/{signature}` | 서명의 지금 상태 · 로그 · 분류된 오류 | 읽기 | **구현 · devnet 확인** |
| `GET /v1/replays` · `GET /v1/replays/{scene}` | 미리 실행한 기록(대체 경로) | 읽기(파일) | **구현 · devnet 기록 19장면(12-06)** |
| `POST /v1/distributions` | 정산 분배 — 정산액(vKRW)을 보유 비율대로 | 분배 프로그램: 열기(+ 가상 정산 대금 발행) · 스냅샷 · 보유자별 지급 · 닫기 | **구현 · devnet 확인(12-05)** |
| `GET /v1/distributions/{address}` | 분배 기록(체인 `Distribution` 계정) + 보유자별 지급 서명 | 읽기 | **구현 · devnet 확인(12-05)** |
| `POST /v1/burns` | PermanentDelegate 소각(기본: 전량 → 공급량 0) | BurnChecked(동결 계정은 해제 → 소각 → 다시 동결) | **구현 · devnet 확인(12-05)** |
| `POST /v1/wallets` | (2026-12-06) 사용자 지갑(수탁형) 만들기 — 키쌍 생성 · 봉투 암호화해 돌려줌(§3.12) | (선택 `mint`) 토큰 계정 생성(기본 동결), 없으면 체인 쓰기 없음 | **구현 · devnet 확인(12-06)** §2.5 |
| `GET /v1/wallets/{publicKey}` | (2026-12-06) 지갑 잔고 — 종목 토큰(수량 · 동결 · 화이트리스트) · vKRW · SOL | 읽기(5초 캐시) | **구현 · devnet 확인(12-06)** |
| `POST /v1/transfers/batch` | (2026-12-06) 배정분 일괄 전송(발행인 → 투자자 여럿, 사람마다 트랜잭션 하나) | 사람마다 (받는 ATA 생성) + TransferChecked | **구현 · devnet 확인(12-06)** |
| `POST /v1/transfers` + `signer` | (2026-12-06) 사용자 지갑이 보내기(내 지갑 "보내기") — 메모리에서만 복호화해 서명 | TransferChecked | **구현 · devnet 확인(12-06)**(성공 · Hook 거부) |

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

2026-12-06 더함: `walletVault`: `{ configured, alg: "AES-256-GCM", keyVersion: 1, keyCheck, dailyLimit, issuedToday, issuedTotal, resetsAt }` — `configured: false` 면 지갑 만들기 · 사용자 서명이 503(§3.12). `keyCheck` 는 열쇠에서 한 방향으로 뽑은 8자(열쇠가 바뀌었는지 · 백업과 같은지 대조용 — 열쇠가 아니다).

2026-12-05 더함(기존 필드는 그대로): `distributionProgram` 의 값이 채워진다 — `{ programId: "FHB8U6LF…", deployed: true, upgradeAuthority, explorerUrl, note: null }`. 새 필드 `payoutToken`: `{ mint: "7qAUNPbv…", exists, symbol: "vKRW", name, decimals: 0, supply, virtual: true, explorerUrl, treasury: { label, wallet, tokenAccount, balance } }`(설정이 없으면 `null`).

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

##### (2026-12-06 더함) 사용자 지갑이 보내기 — `signer`

```json
{ "mint": "…", "from": "<사용자 공개키>", "to": "investor-x", "amount": 5,
  "signer": { "walletRef": "6f1c…", "publicKey": "<from 과 같은 공개키>", "encryptedSecret": "<PG 에 저장한 값>", "keyVersion": 1 } }
```

- `from` 이 게이트웨이 키가 없는 공개키면 `signer` 가 있어야 한다(없으면 지금처럼 `422 SIGNER_NOT_HELD`). `from` 이 데모 이름 지갑(issuer · investor-a …)이면 `signer` 를 넣지 않는다(`400 INVALID_REQUEST`, `field: "signer"`).
- 게이트웨이는 열쇠로 **메모리에서만** 복호화 → 시드로 만든 공개키 = `signer.publicKey` = `from` 인지 확인 → 서명 → 시드 · 비밀키 버퍼를 0 으로 지운다(가능한 만큼). 수수료는 authority, 사용자 지갑에는 SOL 이 필요 없다.
- 오류(체인에 가지 않음): `503 WALLET_KEY_UNAVAILABLE` · `422 WALLET_KEY_VERSION_UNSUPPORTED` · `422 WALLET_DECRYPT_FAILED` · `422 WALLET_PUBLIC_KEY_MISMATCH`(§3.3). 사유 · 로그에 암호문 · 평문을 싣지 않는다.
- 멱등 비교는 `signer.encryptedSecret` 를 빼고 한다(`walletRef` · `publicKey` · `keyVersion` 만 들어감).
- 응답 꼴은 위와 같다(`transfer.from.label: null`).
- **Hook 거부 장면**: 받는 쪽이 "동결은 풀렸지만 화이트리스트 밖"이어야 Hook 이 거부한다(investor-x 를 `POST /v1/token-accounts { thaw: true }` 로 준비 — §3.7 의 3). 토큰 계정이 없는 아무 주소로 보내면 새 계정이 기본 동결이라 **Token-2022 가 먼저 `ACCOUNT_FROZEN`** 으로 거부한다(Hook 아님 — 화면 문구를 `error.layer` 로 가른다).
- 비용: 성공이든 거부든 수수료(5,000 lamports)는 authority 가 낸다 — 공개 데모이므로 **사용자 보내기 횟수 제한은 백엔드가** 둔다(예: 사용자당 분당 몇 회).

#### `POST /v1/transfers/batch` — 배정분 일괄 전송 (2026-12-06)

```json
{ "mint": "…", "from": "issuer",
  "transfers": [ { "to": "<사용자 공개키>", "amount": 40, "ref": "alloc-…" }, { "to": "investor-a", "amount": 40 } ] }
```

- 배정 확정 뒤 발행인 → 투자자 여러 명. `from` 은 게이트웨이가 키를 가진 지갑만(`issuer`, `signer` 없음). `transfers` 1~25개, `to` 는 이름 또는 공개키(겹치면 400), `amount` > 0, `ref`(선택 — 백엔드 배정 id, 1~128자, 응답에 그대로). `createRecipientAccount`(기본 true)는 `POST /v1/transfers` 와 같다.
- **받는 사람마다 트랜잭션 하나** — 사람마다 서명이 따로 있어 "내 지갑"에 자기 서명이 보이고, 한 사람이 거부돼도 나머지는 보낸다. 사전 시뮬레이션 없음(거부도 체인에 남김). 차례대로, 사이 1.5초 — devnet 약 3~5초 × 사람 수. **백엔드 제한 시간(150초) 안에 들게 한 번에 20명 이하 권장.** 끊기면(503 · 제한 시간) **같은 키로** 다시 → 이미 보낸 사람은 다시 보내지 않고 남은 사람부터.
- 보내기 전 확인(체인에 쓰지 않음): 수량 합 > 보내는 지갑 잔고 → `409 INSUFFICIENT_TOKEN_BALANCE`.
- KYC(화이트리스트 + 동결 해제)가 안 된 지갑이 섞이면 그 사람만 체인이 거부한다(`ACCOUNT_FROZEN` 또는 Hook `RECIPIENT_NOT_WHITELISTED`). 누구에게 얼마를 보낼지는 백엔드가 정한다.
- 응답: 공통 꼴(§3.2 — `operation: "transfer.batch"`, `ok` = 모두 성공, `signature` = 첫 실패 또는 첫 전송, `transactions[].step` = `transfer-1` …) +

```json
"batch": { "mint": "…", "from": { "label": "issuer", "wallet": "…", "tokenAccount": "…" },
  "count": 2, "okCount": 2, "failedCount": 0, "requestedAmount": "80", "sentAmount": "80",
  "items": [ { "index": 0, "ref": "alloc-…", "to": { "label": null, "wallet": "…", "tokenAccount": "…" }, "amount": "40",
      "ok": true, "signature": "…", "explorerUrl": "…", "commitment": "confirmed", "error": null, "recipientAccountCreated": false,
      "before": { "tokenAccountExists": true, "accountState": "initialized", "balance": "0", "whitelisted": true, "maxBalance": "0", "restricted": false },
      "after": { "tokenAccountExists": true, "balance": "40", "accountState": "initialized" } } ] }
```

- 한 명이면 기존 `POST /v1/transfers` 를 그대로 써도 된다.

#### `POST /v1/wallets` — 사용자 지갑 만들기 (2026-12-06, §3.12)

```json
{ "walletRef": "6f1c0c1e-…", "mint": "<선택: 지금 종목 mint>" }
```

- 필수 `walletRef`(백엔드의 지갑 id, `[A-Za-z0-9._:-]` 1~128자). 선택 `mint`: 주면 그 종목의 토큰 계정을 같은 요청에서 만든다 — **DefaultAccountState 로 동결 상태로 생긴다**(임대료 authority). 안 주면 체인에 아무것도 쓰지 않는다(지갑은 키쌍일 뿐 — 첫 KYC 승인이 토큰 계정을 만든다).
- 응답(200):

```json
{ "ok": true, "source": "live", "operation": "wallet.create",
  "wallet": { "walletRef": "6f1c…", "publicKey": "…", "explorerUrl": "https://explorer.solana.com/address/…?cluster=devnet",
    "custodial": true, "encryptedSecret": "<base64 80자>", "keyVersion": 1, "alg": "AES-256-GCM",
    "secretFormat": "ed25519-seed-32", "encoding": "base64(nonce12|ciphertext32|tag16)",
    "aad": "bustar-wallet:v1:<walletRef>:<publicKey>", "createdAt": "…" },
  "tokenAccount": { "mint": "…", "tokenAccount": "…", "prepared": true, "changes": ["create-token-account"],
    "after": { "tokenAccountExists": true, "accountState": "frozen", "balance": "0", "whitelisted": false, "maxBalance": null, "restricted": null },
    "signature": "…", "explorerUrl": "…", "error": null },
  "signature": "<토큰 계정 트랜잭션 또는 null>", "explorerUrl": "…", "commitment": "confirmed", "slot": 0, "error": null, "logs": [], "transactions": [],
  "limit": { "daily": 30, "issuedToday": 4, "remainingToday": 26, "resetsAt": "2026-12-07T00:00:00+09:00" },
  "idempotency": { "key": "…", "repeated": false, "firstRequestedAt": null, "stored": true } }
```

- **200 이면 늘 `wallet` 전체(`publicKey` · `encryptedSecret` · `keyVersion` · `walletRef`)를 PG 에 저장한다** — 토큰 계정 준비가 실패해도(`tokenAccount.prepared: false` + `tokenAccount.error`) 지갑은 만들어졌다. 준비는 나중에 `POST /v1/token-accounts { mint, wallet: <publicKey> }` 나 KYC 승인이 한다. `mint` 를 안 주면 `tokenAccount: null` · `signature: null`.
- 멱등: 같은 키 · 같은 본문 → 같은 지갑(10분 안이면 같은 `encryptedSecret`, `idempotency.repeated: true`). 10분이 지났거나 게이트웨이가 다시 떴으면 `409 WALLET_SECRET_NOT_RETAINED` — 첫 응답을 저장하지 못한 경우이니 새 `walletRef` · 새 키로 다시 만든다. 다른 키 · 같은 `walletRef` → 10분 안이면 같은 지갑(`wallet.existing: true`), 아니면 `409 WALLET_REF_EXISTS`.
- 상한을 넘으면 `429 WALLET_DAILY_LIMIT`. 같은 키 재요청 · 같은 `walletRef` 는 상한에 세지 않는다.

#### `GET /v1/wallets/{publicKey}` — 지갑 잔고(체인에서 읽음, 2026-12-06)

`?mint=<m1>,<m2>`(선택, 20개까지): 그 종목만 — 토큰 계정이 없어도 행을 준다(`tokenAccountExists: false`). 없으면 이 지갑의 **BUSTAR 종목 토큰 계정 전부**(Token-2022 `getTokenAccountsByOwner` — 잔고 0 · 동결 계정 포함, 지난 데모 회차의 mint 도 나온다 — 화면은 지금 종목 mint 로 거르는 것을 권함).

```json
{ "ok": true, "source": "live",
  "wallet": { "publicKey": "…", "explorerUrl": "…", "kind": "user", "label": null, "walletRef": "6f1c…", "custodial": true },
  "sol": { "lamports": 0, "sol": 0 },
  "securities": [ { "mint": "…", "symbol": "WAVE-27", "name": "…", "decimals": 0, "supply": "40000", "mintExplorerUrl": "…",
      "tokenAccount": "…", "tokenAccountExists": true, "tokenAccountExplorerUrl": "…",
      "balance": "40", "accountState": "initialized", "frozen": false,
      "whitelisted": true, "maxBalance": "0", "restricted": false } ],
  "payout": { "mint": "7qAUNPbv…", "symbol": "vKRW", "virtual": true, "note": "가상 원화(vKRW) — 실제 원화 아님 · devnet",
      "tokenAccount": "…", "tokenAccountExists": true, "balance": "456800", "explorerUrl": "…" },
  "asOf": { "slot": 529800000, "at": "2026-12-06T01:00:00.000Z", "commitment": "confirmed" },
  "cache": { "hit": false, "ageMs": 0, "ttlMs": 5000, "stale": false } }
```

- `wallet.kind`: `demo`(§1.1 이름 지갑 — `label` 있음) · `user`(이 게이트웨이가 만든 지갑 — `walletRef` 있음) · `external`(모르는 공개키 — 읽기만). `custodial` = 게이트웨이가 서명할 수 있는 지갑인가(user 는 `signer` 와 함께).
- 수량은 문자열(최소 단위, WAVE-27 은 1 = 1주, vKRW 는 1 = 1원(가상)). `accountState`: `initialized` · `frozen` · `null`(계정 없음). `frozen: true` = KYC 전(기본 동결) 또는 철회 + 동결.
- **캐시**: 같은 주소 · 같은 `mint` 질의는 5초 동안 같은 값(`cache.hit: true`, `ageMs`). **게이트웨이가 체인에 쓰면 캐시를 비운다**(전송 직후 읽기는 새 값). 공용 RPC 가 막히면(429 등) 2분 안의 마지막 값을 `cache.stale: true` 로 돌려주고, 그것도 없으면 `503 RPC_UNAVAILABLE`. `source` 는 늘 `live`(대체 기록이 아니다 — 읽은 시각은 `asOf`).
- 열쇠 없이 된다(읽기). 공개키 꼴이 아니면 `400 INVALID_REQUEST`.

#### `POST /v1/distributions` — 정산 분배 (2026-12-05)

```json
{ "mint": "8BL2sw4GuFGpGy9kUDPtwjPG5sU2hzPefkad6m31MnoF", "totalAmount": "456000000", "funding": "mint", "payBatchSize": 1 }
```

- 필수: `mint`(종목) · `totalAmount`(정산액, **vKRW 최소 단위 = 1원(가상)**, 정수 — 숫자 문자열 권장). 선택: `funding`(`"mint"` 기본 = 가상 정산 대금을 정산액만큼 treasury 에 발행해 넣고 쓴다 / `"treasury"` = treasury 의 기존 vKRW 잔고에서) · `payBatchSize`(1~6, 기본 1 = **보유자마다 지급 트랜잭션 하나** → 보유자별 서명).
- **게이트웨이는 정산액을 계산하지 않는다** — 백엔드(정산 원장, T17)가 정한 투자자 몫을 넣는다. 비율 계산 · 지급은 분배 프로그램이 한다: 지급액 = floor(totalAmount × 보유 ÷ 공급량), 나머지(단수)는 treasury 로 환급.
- 대상 = 그 순간 잔고 > 0 인 **모든** 보유자(발행인 포함). 발행인의 미판매분을 빼려면 먼저 `POST /v1/burns { burns: [{ wallet: "issuer", amount }] }` 로 소각해 공급량을 투자자 보유분만 남긴다(업무 판단은 백엔드).
- 트랜잭션(`transactions[].step`): `distribution-open`(vKRW 발행 → treasury → 금고, 공급량 기록, 보유자 스냅샷 → 봉인 — 한 트랜잭션) → [`distribution-snapshot-N`(보유자 11명 이상일 때)] → `distribution-pay-<n>`(보유자 n 번째부터 payBatchSize 명) → `distribution-close`(단수 환급 · 금고 닫기). 대표 `signature` = `distribution-open`. 보유자 3명 devnet 약 11초.
- 보내기 전 확인(체인에 쓰지 않는 409): 공급량 0 → `NOTHING_TO_DISTRIBUTE`, 찾은 보유자 잔고 합 ≠ 공급량 → `SNAPSHOT_INCOMPLETE`, treasury 잔고 부족 → `INSUFFICIENT_PAYOUT_FUNDS`. 체인도 같은 것을 다시 강제한다(§2.4).
- 응답 `distribution`:

```json
{ "complete": true, "address": "4PzwpReVVXUvWteCDk7WWfWJ9bhY7yQxa1teB5MpYbAm", "explorerUrl": "…/address/4Pzwp…?cluster=devnet",
  "programId": "FHB8U6LFR2f4miNNZjTEveiWXpsQyY9vh4dZs9TUc1fH", "securityMint": "8BL2sw4G…", "payoutMint": "7qAUNPbv…", "payoutSymbol": "vKRW",
  "funding": "mint", "status": "closed", "id": "…", "authority": "3FPa6eid…", "vault": "…", "refundTo": "2dnJRShK…",
  "totalAmount": "456000000", "snapshotSupply": "40000", "allocatedAmount": "456000000", "paidAmount": "456000000", "dust": "0", "refunded": "0",
  "holderCount": 3, "paidCount": 3,
  "holders": [ { "index": 0, "label": "issuer", "wallet": "Ff7UNND2…", "tokenAccount": "…", "balance": "39850", "share": "0.996250",
                 "amount": "454290000", "paid": true, "payoutTokenAccount": "…", "signature": "WS3WdKEf…", "explorerUrl": "…/tx/WS3WdKEf…?cluster=devnet" }, "…" ],
  "check": { "balancesEqualSupply": true, "allocatedPlusDustEqualsTotal": true, "paidEqualsAllocated": true },
  "slots": { "created": 529770…, "sealed": 529770…, "closed": 529770… } }
```

  - `status`: `open`(스냅샷 중) · `sealed`(지급 중) · `closed`(모두 지급 · 단수 환급) · `cancelled`(지급 0건에서 닫음 · 전액 환급). `complete` = `closed` 까지 갔는가.
  - `holders[].signature` = 그 보유자에게 지급한 트랜잭션(화면의 "보유자별 분배 서명"), `amount` = 받은 vKRW, `share` 는 표시용(계산은 체인이 정수로).
  - **백엔드 저장**: `distribution.address` · `holders[].{wallet, amount, signature}` · `totalAmount` · `dust`.
- 같은 키로 다시 → 같은 결과(체인 쓰기 0). 중간에 끊기면(503) **같은 키로** 다시 → 남은 단계부터(이미 지급한 보유자는 건너뜀 — 체인이 `ALREADY_PAID` 로도 막는다).
- 복구(드묾, `SNAPSHOT_NOT_SEALED`): 지급 0건이면 분배 프로그램의 닫기가 **취소**로 동작해 전액을 treasury 로 돌려준다 — 지금은 게이트웨이 주소가 없고 bustar-solanadev 가 스크립트로 한다.

#### `GET /v1/distributions/{address}` (2026-12-05)

`{ ok, distribution: { address, explorerUrl, programId, securityMint, payoutMint, funding, idempotencyKey, openSignature, closeSignature, …위와 같은 필드(status · totalAmount · holders[] · check · slots) }, commitment: "confirmed" }`. 값은 체인의 분배 기록 계정에서 읽고, 보유자별 지급 서명은 게이트웨이가 남긴 기록에서 붙인다(게이트웨이 밖에서 만든 분배면 `signature: null`). 없으면 `404 DISTRIBUTION_NOT_FOUND`.

#### `POST /v1/burns` — 소각 (2026-12-05)

```json
{ "mint": "8BL2sw4GuFGpGy9kUDPtwjPG5sU2hzPefkad6m31MnoF" }
{ "mint": "…", "burns": [ { "wallet": "issuer", "amount": 1000 } ] }
```

- `burns` 가 없으면 **잔고 > 0 인 모든 보유자의 전량**(`scope: "all"`, 목표 공급량 0). 있으면 그 지갑 · 수량만(`scope: "partial"`, 1~64개).
- PermanentDelegate(authority)가 **보유자 서명 없이** BurnChecked. 소각은 전송이 아니라 Hook 을 거치지 않는다. 동결된 계정(철회 + 동결)은 같은 트랜잭션에서 동결 해제 → 소각 → 다시 동결(`refrozen: true`). 트랜잭션 하나에 보유자 8명씩(`burn-1`, `burn-2` …), 대표 `signature` = `burn-1`.
- 응답 `burn`: `{ mint, explorerUrl, scope, holders: [{ label, wallet, tokenAccount, amount, refrozen, signature, explorerUrl }], totalBurned, supplyBefore, supplyAfter, complete, alreadyEmpty }`. `complete` = (all) 공급량이 `"0"` 이 됐는가. 이미 공급량 0 이면 체인에 쓰지 않고 `signature: null`, `alreadyEmpty: true`.
- **게이트웨이는 분배가 끝났는지 모른다** — 소각 순서(분배 뒤)는 백엔드가 지킨다. 소각 뒤 `/supply` 가 `"0"`.
- mint 권한은 남는다(데모 재발행을 위해) — 공급량 0 이 체인에서 영구히 잠기지는 않는다(§4).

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
7. (T12, 2026-12-05 devnet 확인) 정산 뒤 `POST /v1/distributions { mint, totalAmount }` → 응답 `distribution.holders[].signature` 저장 → `POST /v1/burns { mint }` → `GET /v1/securities/{mint}/supply` 가 `"0"`. 청산 동결을 보이려면 소각 전에 `POST /v1/kyc/revoke { freeze: true }`(소각이 동결 계정도 처리한다)

투자자 앱(D-30, 2026-12-06) — 위 1~7 사이에 끼운다:

- 가입 · 첫 로그인: `POST /v1/wallets { walletRef, mint? }` → **`wallet` 전체를 PG 에 저장**(지금 종목 mint 를 주면 "동결된 토큰 계정"까지 생겨 KYC 전 상태가 체인에 보인다).
- 운영자 KYC 승인 · 철회: `POST /v1/kyc/approve { mint, wallet: <공개키>, maxBalance }` · `POST /v1/kyc/revoke { mint, wallet: <공개키>, freeze }` — 데모 지갑과 같다(사용자 서명 없음).
- 배정 확정 뒤: `POST /v1/transfers/batch { mint, from: "issuer", transfers: [{ to: <공개키>, amount, ref }] }`(한 명이면 `POST /v1/transfers`).
- 내 지갑: `GET /v1/wallets/{공개키}?mint=<지금 종목>` — 수량 · 동결 · 화이트리스트 · vKRW · `asOf`. 서명 · 탐색기 링크는 백엔드가 저장한 전송 · 분배 응답의 것.
- (선택) 내 지갑 "보내기": `POST /v1/transfers { mint, from: <공개키>, to, amount, signer }` — 허가 지갑(KYC 된 다른 투자자)이면 성공, investor-x(3 에서 준비)면 Hook 거부.
- 정산 뒤(백엔드 순서, api.md §5.7): 발행인 잔량 부분 소각 `POST /v1/burns { burns: [{ wallet: "issuer", amount }] }` → 분배 `POST /v1/distributions`(사용자 지갑도 보유 비율대로 vKRW 를 받는다) → 전량 소각 `POST /v1/burns { mint }`(사용자 지갑 보유도 0).

### 3.8 대체 기록(replay)

- `GET /v1/replays` → `{ ok, generatedAt, note, scenes: [{ scene, title, recordedAt, txOk, signature, errorCode, verified }] }`
- `GET /v1/replays/{scene}` → 그 장면의 **라이브 응답과 같은 꼴** + `source: "replay"` · `scene` · `title` · `recordedAt`(체인 blockTime, KST) · `verified{at, confirmationStatus: "finalized", matches: true}` · `notice: "미리 실행해 devnet 에 남긴 기록입니다 — 방금 실행한 결과가 아닙니다."`. `idempotency` 는 없다.
- 장면(2026-12-05, **15개**): `security-create` · `kyc-approve` · `transfer-authorized` · `token-account-thaw-only` · **`transfer-unauthorized`** · **`transfer-frozen`** · `kyc-revoke` · `transfer-sender-not-whitelisted`(이상 게이트웨이 · mint `GjWbin…`, 12-04) · `transfer-over-limit` · `transfer-restricted` · `kyc-revoke-freeze` · `transfer-revoked-frozen` · **`distribution`** · **`burn`**(공급량 0)(이상 게이트웨이 · mint `8BL2sw4G…`, 12-05) · `burn-partial`(T03 · mint `7HBnqN…`).
- 2026-12-05 바뀜: `transfer-over-limit` · `transfer-restricted` 가 T03 스크립트 꼴(`t03` 필드, `transfer` · `before` · `after` 없음) → **게이트웨이 라이브와 같은 꼴**로(서명도 새 것). 나머지 8장면은 그대로.
- **게이트웨이는 라이브 실패를 스스로 replay 로 바꾸지 않는다.** 대체할지는 백엔드가 정하고(데모 모드 · 라이브 503 등), 대체했으면 화면에 "사전 실행" 표시를 낸다(architecture §4). replay 를 live 로 보이게 하지 않는다.
- 다시 만들기: `node scripts/build-replays.ts <T03 기록> <게이트웨이 기록> [게이트웨이 기록 …]`(앞의 게이트웨이 기록이 먼저 차지) — 모든 서명을 RPC 로 finalized · 성공/실패 일치 확인한 뒤에만 쓴다. 바뀐 파일은 이미지를 다시 빌드해야 반영된다.
- **2026-12-06 다시 남김 — 백엔드 순서(19장면, 모두 finalized · 일치)**: `build-replays.ts records/devnet-t03-2026-12-04T0828.json records/devnet-wallet-main-2026-12-06T0052.json records/devnet-gateway-2026-12-05T2319.json records/devnet-gateway-2026-12-04T0857.json`.
  - mint `DmqseR7d…`(12-06, §2.5)에서 — 바뀜: `security-create` · `kyc-approve` · `transfer-authorized`(이제 40주) · `token-account-thaw-only` · `transfer-unauthorized` · `transfer-frozen`(이제 investor-b 20주) · **`distribution`**(이제 **투자자 보유분만** — 발행인이 받지 않는다, 보유자 4명 · 1주당 11,420 · 합 1,484,600 vKRW) · **`burn`**(130 → 0). **새 장면**: `burn-issuer-remainder`(발행인 잔량 부분 소각 39,870 — `/v1/burns` partial 꼴, api.md §5.7 의 `preBurn`) · `transfer-batch`(배정분 일괄 전송 3명) · `wallet-transfer-authorized` · `wallet-transfer-unauthorized`(사용자 서명 보내기 성공 · Hook 거부).
  - 그대로: `transfer-over-limit` · `transfer-restricted` · `kyc-revoke-freeze` · `transfer-revoked-frozen`(12-05, `8BL2sw4G…`) · `kyc-revoke` · `transfer-sender-not-whitelisted`(12-04, `GjWbin…`) · `burn-partial`(T03 1주).
  - 장면 제목은 실행 기록의 단계 설명 그대로(수량 포함). 대체 기록에는 암호문이 없다(전송 응답에 signer 가 실리지 않음, 기록은 `<redacted>`).
  - 백엔드 `replayScenes`(api/chain.go)가 새 장면을 쓰려면 목록에 더해야 한다(지금은 `distribution` · `burn` · 전송 4장면 · `security-create` 만 받음).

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
- (2026-12-05) 분배: 정산액(`totalAmount`, vKRW = 원 단위 정수, 투자자 몫)을 백엔드가 계산해 넘긴다. 저장: `distribution.address` · `holders[].{wallet, amount, signature, explorerUrl}` · `dust`. 화면에는 "가상 원화(vKRW) — 실제 원화 아님" 표시. 소각은 분배 뒤에만 부른다(게이트웨이는 순서를 모른다). 새 `operation`(`distribution` · `burn`) · `error.layer: "distribution"` 을 받아도 깨지지 않게.
- (2026-12-05) **bustar-api 컨테이너에 지금 `BUSTAR_CHAIN_TOKEN` 이 없다**(토큰을 `.env` 에 넣기 전에 만든 컨테이너) — 다음 재생성 때 들어간다. 그 전에는 게이트웨이가 401.
- (2026-12-06, 사용자 지갑 §3.12) PG 에 저장: `walletRef`(보낸 그대로 — AAD 에 들어간다) · `publicKey` · `encryptedSecret` · `keyVersion` · `alg`. 열쇠는 백엔드에 두지 않는다(게이트웨이만). 암호문을 화면 · 로그 · API 응답(`/api/v1/me/wallet` 등)에 싣지 않는다 — 공개키만.
- (2026-12-06) 지갑 만들기 응답이 200 이면 `tokenAccount.prepared` 와 상관없이 저장한다. 409 `WALLET_SECRET_NOT_RETAINED` · `WALLET_REF_EXISTS` 를 받으면 새 `walletRef` 로 다시 만든다. 429 `WALLET_DAILY_LIMIT` 는 가입 화면에 "오늘 지갑 발급이 끝났습니다"류로(`details.resetsAt`).
- (2026-12-06) 사용자 보내기(`signer`)는 백엔드가 횟수를 제한한다(수수료는 authority). 배정분 전송은 `ref` 에 배정 id 를 넣으면 응답 `batch.items[].ref` 로 짝을 맞출 수 있다.
- (2026-12-06) 내 지갑 잔고는 `GET /v1/wallets/{publicKey}`(5초 캐시)로 — 화면이 자주 부르면 백엔드도 짧게 캐시해도 된다. `cache.stale: true` 면 "잠시 전 값" 표시.

### 3.11 운영 메모

- 띄우기: `cd /workspace/bustar/deploy/dev && docker compose up -d --no-deps --build bustar-chain`(bustar-api 를 건드리지 않는다).
- env(2026-12-05 분리 — 최소 권한): bustar-chain 은 **`deploy/dev/chain.env`(600 · git 제외)만** 읽는다 — `BUSTAR_CHAIN_TOKEN`(`.env` 와 같은 값) · `SOLANA_RPC_URL`(비우면 공용 devnet). DB 접속 주소 · JWT · AI 키는 이 컨테이너에 없다(컨테이너 안 env 이름으로 확인). `.env` 는 그대로(백엔드가 씀).
- 가상 원화 mint 는 `chain/gateway/payout-token.json`(이미지에 들어감, 공개 정보). 다시 만들려면 `node scripts/setup-payout-token.ts`(이미 있으면 아무것도 보내지 않음). 이미지 `bustar-chain:dev`(`chain/gateway/Dockerfile`, 컨텍스트 `chain/`, 허용 목록 `gateway/Dockerfile.dockerignore`).
- 컨테이너: `read_only` · `cap_drop: ALL` · `no-new-privileges` · `/tmp` tmpfs, 키 `/keys` 읽기 전용(프로그램 키쌍 디렉터리는 걸지 않음), 데이터 볼륨 `/data`, `restart: unless-stopped`, healthcheck `/v1/health`, `stop_grace_period: 60s`(진행 중인 쓰기를 마치고 내린다).
- 로그: 요청마다 한 줄(JSON — 경로 · 상태 · 시간 · 멱등 키 · 작업 · 서명 · 오류 코드). 본문 · 토큰 · 키는 싣지 않는다. 헬스체크 성공은 남기지 않는다. `docker logs bustar-chain`.
- 대체 RPC: `deploy/dev/chain.env` 의 `SOLANA_RPC_URL=` 에 넣고 위 명령으로 다시 만든다(2026-12-05 부터 `.env` 가 아님)(유료 RPC 키가 필요하면 사용자에게 요청). 응답 · 로그에는 호스트만 나온다.
- 공용 devnet RPC 429: 웹소켓을 쓰지 않음(확정 = 폴링), 쓰기 직렬화 + 1.5초 간격, 상태 10초 캐시, `getTokenLargestAccounts` 를 쓰지 않음. HTTP 429 는 web3.js 가 1·2·4·8초로 다시 시도하고, 그래도 막히면 `503 RPC_UNAVAILABLE`.
- 로컬 확인: `chain/scripts/gateway-local-e2e.sh`(로컬 validator + 게이트웨이 + e2e 27단계 + 재시작 이어 하기). devnet 확인: `scripts/gateway-e2e.ts`(TOOLCHAIN.md §4.3).
- (2026-12-06) 사용자 지갑: 로컬 `chain/scripts/wallet-local-e2e.sh`(시험용 열쇠를 컨테이너 안에서 만듦 — main · 재시작 · 열쇠 없음 · 다른 열쇠 · 비밀 흔적 검사), devnet `scripts/wallet-e2e.ts`(TOOLCHAIN.md §4.4). 운영 게이트웨이를 건드리지 않고 시험하려면 새 이미지(`bustar-chain:next`)를 별도 망 · 별도 데이터 볼륨으로 띄워 거기에 돌린다(§2.5 가 그렇게 함).
- (2026-12-06) 열쇠 `BUSTAR_WALLET_ENCRYPTION_KEY` 는 `chain.env` 에만. 게이트웨이는 읽은 뒤 `process.env` 에서 지우지만 **컨테이너 env(`docker inspect`)에는 보인다**(내부 토큰과 같다 — 이 PC 의 root 만). 열쇠를 바꿀 때는 v1 을 그대로 두고 새 열쇠를 `BUSTAR_WALLET_ENCRYPTION_KEY_V2` 로 더한 뒤 `BUSTAR_WALLET_KEY_VERSION=2` 로 새 지갑을 싼다(§3.12) — 코드는 v2 이상 열쇠를 읽지만 지금 설정은 v1 하나뿐이고, 옛 암호문을 새 열쇠로 다시 싸는 주소는 아직 없다. 상한 `BUSTAR_WALLET_DAILY_LIMIT`(compose, 기본 30). 사용자 지갑 발급 목록은 `/data/wallets-issued.json`(비밀 없음).

### 3.12 사용자 지갑 — 수탁형 · 봉투 암호화 (2026-12-06, D-30)

투자자가 Google 이메일로 가입 · 로그인하면 백엔드가 지갑 하나를 만든다(`POST /v1/wallets`). 키쌍은 게이트웨이가 만들고, 비밀은 게이트웨이만 가진 열쇠로 싸서 백엔드에 돌려준다 — **백엔드는 암호문을 PG 에 저장하고, 서명이 필요할 때 암호문을 다시 넘긴다.**

| 무엇 | 정한 것 |
|---|---|
| 누가 무엇을 갖나 | **게이트웨이**: 지갑 암호화 열쇠 `BUSTAR_WALLET_ENCRYPTION_KEY`(`deploy/dev/chain.env` 에만, 600) · 서명하는 순간의 평문(메모리). **백엔드 · PG**: `walletRef` · `publicKey` · `encryptedSecret` · `keyVersion`. 열쇠는 백엔드 · DB 에 없다 — DB 가 새도 열쇠 없이는 열리지 않고, 열쇠가 새도 DB 없이는 키가 없다. |
| 게이트웨이가 남기는 것 | 발급 목록 `/data/wallets-issued.json`(`walletRef` · `publicKey` · 시각 — 하루 상한 · 중복 확인용, 비밀 없음). **평문 키 · 암호문은 디스크 · 로그 · 멱등 기록에 남기지 않는다.** 같은 키 재요청에 답하려고 암호문만 **메모리에 10분**(재시작하면 사라짐). |
| 암호 | AES-256-GCM. 열쇠 32바이트(base64 로 env 에). nonce 무작위 12바이트, 태그 16바이트. 싸는 것 = **ed25519 시드 32바이트**(Solana 비밀키 64바이트의 앞 32바이트 — 시드로 키쌍이 그대로 다시 나온다). |
| `encryptedSecret` | base64( nonce 12B ‖ 암호문 32B ‖ 태그 16B ) = 60바이트 → base64 80자. |
| AAD | UTF-8 `bustar-wallet:v1:<walletRef>:<publicKey>` — 암호문을 다른 지갑 행에 옮겨 쓰면 복호화가 실패한다(`WALLET_DECRYPT_FAILED`). **백엔드는 `walletRef` 를 보낸 그대로 저장한다.** |
| `walletRef` | 백엔드의 지갑 id(예: UUID). `[A-Za-z0-9._:-]` 1~128자. `walletRef` 하나에 지갑 하나. |
| `keyVersion` | 지금 `1` 만. 열쇠를 바꿀 때 `BUSTAR_WALLET_ENCRYPTION_KEY_V2` 를 더하고 새 지갑은 2 로 싼다 — 옛 암호문은 자기 `keyVersion` 의 열쇠로 연다(다시 싸는 주소는 그때 더한다). |
| 열쇠가 없거나 꼴이 틀리면 | **fail closed** — `POST /v1/wallets` 와 `signer` 가 든 요청은 `503 WALLET_KEY_UNAVAILABLE`. 읽기(`GET /v1/wallets/{publicKey}`)와 다른 주소(데모 지갑 · KYC · 배정 전송 · 분배 · 소각)는 그대로 된다 — 비밀이 필요 없다. `/v1/status` 의 `walletVault.configured` 로 보인다. |
| 열쇠 백업 | NAS `/mnt/nas/bustar/wallet-backup-devnet/wallet-encryption/`(디렉터리 700 · 파일 600, 원본과 sha256 비교) — §2.5. **열쇠를 잃으면 모든 사용자 지갑을 잃는다**(devnet 데모라 돈은 아니지만 사용자 보유 · 서명 이력이 끊긴다). 출력 · 커밋 금지(이름에 KEY — pre-commit 검사가 원문을 잡는다). |
| 수수료 · 임대료 | 모두 authority(fee payer). **사용자 지갑에는 SOL 을 보내지 않는다**(잔액 0). 지갑 하나의 실측 비용은 §2.5. |
| 하루 생성 상한 | **30개/일(KST 0시 기준)** — compose `BUSTAR_WALLET_DAILY_LIMIT`(0 = 만들지 않음). 넘으면 `429 WALLET_DAILY_LIMIT`. 공개 데모라 가입이 이어지면 authority SOL 이 빠지는 것을 막는다. |
| 데모 지갑 | issuer · investor-a · investor-b · investor-x · treasury(파일 키, §1.1)는 그대로 — 이름으로 부르면 지금처럼 게이트웨이가 서명한다. |
| 범위 | devnet 만. 사용자 키 자체는 NAS 백업 대상이 아니다(데모 · devnet — 암호문은 PG, 백업하는 것은 열쇠뿐). |

사용자 서명이 필요한 것:

| 작업 | 사용자 서명 | 주소 |
|---|---|---|
| 지갑 만들기 · 토큰 계정 준비(동결) | 아니오(authority) | `POST /v1/wallets` · `POST /v1/token-accounts` |
| KYC 승인 · 철회 · 한도 · 처분제한 | 아니오(authority) | `POST /v1/kyc/*` — `wallet` 에 공개키 |
| 배정분 받기(발행인 → 투자자) | 아니오(issuer) | `POST /v1/transfers/batch` · `POST /v1/transfers` — `to` 에 공개키 |
| 분배 받기 · 소각 | 아니오(분배 프로그램 · PermanentDelegate) | `POST /v1/distributions` · `POST /v1/burns` |
| **내 지갑 "보내기"(투자자 → 다른 주소)** | **예** — `signer` | `POST /v1/transfers { from: <공개키>, signer }` |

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
| Permanent Delegate 소각(청산) | **구현** — 보유자 서명 없이 authority 가 전량 소각 → 공급량 0(`POST /v1/burns`). 동결 계정도 해제 → 소각 → 다시 동결로 처리. **단 mint 권한을 거두지 않아** 공급량 0 이 체인에서 영구히 잠기지는 않는다(데모 재발행용 — 덱의 "소각 = 종료"를 체인이 강제하지는 않음) | `29hQPwfC…`(공급량 40,000 → 0) · `22izEq6Y…`(1주) |
| 정산 후 분배(Anchor 분배 프로그램) | **구현** — `bustar_distribution`: 정산액을 금고에 잠그고, 보유자 스냅샷 잔고 합 = 공급량일 때만 봉인, 지급액 = floor(정산액 × 보유 ÷ 공급량) 을 **프로그램이 계산**, 보유자마다 한 번만 · 스냅샷 지갑에게만 지급, 단수는 원천으로 환급, 배분 내역(`Distribution` 계정)을 체인에 남긴다. **덱과 다른 점**: ① 지급 자산은 **devnet 가상 원화 토큰 vKRW**(실제 원화 · 원화 스테이블코인 아님, D-10 기본값) ② **정산액은 체인이 계산하지 않는다** — 정산 원장(매출 − 비용, 원금 우선 + 이익 40%)은 백엔드, 체인은 받은 금액을 비율대로 나눌 뿐 ③ 스냅샷 동안 전송을 체인에서 잠그지 않는다(게이트웨이가 쓰기를 한 줄로 세우고, 보유자 10명 이하면 열기 · 스냅샷이 한 트랜잭션) ④ 보유자 64명 상한 ⑤ 발행인 보유분도 비율대로 받는다(뺄지는 백엔드가 소각 · 이전으로 정함) | `MHje1Af6…`(열기 · 봉인) · `WS3WdKEf…` · `3jUitA5X…` · `2pu3pXwk…`(보유자별 지급) · `a9vnttrW…`(닫기), 규칙 거부 §2.4 |
| Metadata = 공시 링크 | **구현** — TokenMetadata uri · `disclosure` 필드. 링크 대상 화면은 아직 없음(자리표시) | `5FctdP8h…` · `4sTVDVrs…` |
| 화이트리스트 관리는 권한자만 | **구현** — Config 권한자(has_one), Config 는 프로그램 업그레이드 권한자만 생성 | `tXyN2Th7…`(거부) |

**시연 때 주의 — 두 겹의 거부.** KYC 를 한 번도 받지 않은 지갑의 토큰 계정은 동결 상태라 **Token-2022 가 먼저 거부(`layer: token-2022`, `ACCOUNT_FROZEN`)하고 Hook 까지 가지 않는다.** "Transfer Hook 이 거부" 장면은 **동결은 풀렸지만 화이트리스트에 없는 지갑**(investor-x — `POST /v1/token-accounts { thaw: true }` 로 준비)으로 보인다(`layer: hook`). 화면 · 발표 문구는 `error.layer` · `error.code` 로 둘을 나눠 말해야 한다.

그 밖에 덱과 다른 점:
- 화이트리스트는 **종목(mint)마다** 따로다(투자자 전체 공용 아님). 새 종목마다 KYC 승인(화이트리스트 등록)을 다시 한다 — 데모 리셋 뒤 새 mint 에도(§3.9).
- 모든 권한(mint · freeze · Hook Config · PermanentDelegate · 메타데이터 · 업그레이드)이 **authority 한 키**에 있다. Maker/Checker 결재는 체인에 없다(백엔드).
- mint 권한을 거두지 않았다 — 발행량 40,000 이 체인에서 잠기지 않는다(데모 재발행을 위해).
- 게이트웨이가 모든 지갑 키를 가진다(투자자가 자기 지갑으로 서명하는 구조가 아니다 — 데모용 수탁 구조). 투자자 지갑 연결은 범위 밖. **(2026-12-06)** 가입 투자자의 지갑은 **수탁형 · 봉투 암호화**(§3.12): 키는 게이트웨이가 만들고 AES-256-GCM 암호문을 백엔드 PG 에 둔다, 열쇠는 게이트웨이 env 에만. 투자자 본인이 키를 갖거나 내보내는 길은 없다(덱이 "투자자 지갑"을 말하면 "수탁 지갑"으로 읽어야 한다). HSM · KMS 가 아니라 env 의 열쇠 하나다(데모 · devnet 수준).
- 사용자 보내기는 수수료를 authority 가 내므로(사용자 SOL 0) 횟수 제한을 백엔드가 둔다 — 체인에는 없다.
- 분배 권한자 = 종목 mint 의 동결 권한자(= authority). 분배를 여는 것은 그 한 키뿐이고(§2.4 `UNAUTHORIZED`), 신탁 · 증권사의 다자 결재는 체인에 없다.
