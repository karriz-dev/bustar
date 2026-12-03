# BUSTAR 체인 게이트웨이 계약 · 배포 기록

갱신: 2026-12-04 08:30 KST(= 12-03 23:30 UTC) — **T03 스파이크 완료**: SOL 분배, Hook 프로그램 devnet 배포, 종목 mint(확장 4개) 발행, devnet 인가 전송 성공 · **비인가 전송(investor-x) 실패** 서명, 덱 08 검사 항목별 거부 서명. 이전: 2026-12-03 최초 작성(지갑 생성 · 툴체인 고정). 작성 · 관리: bustar-solanadev

- 이 문서는 **백엔드 ↔ 체인 게이트웨이(`bustar-chain`) 계약**과 **devnet 에 실제로 남은 것(주소 · 서명)의 정본**이다.
- 클러스터는 **devnet 만** 쓴다(genesis hash `EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG`). mainnet-beta 에는 아무것도 보내거나 배포하지 않는다. 스크립트는 genesis hash 를 확인한 뒤에만 보낸다.
- 표의 값은 실제 RPC 로 확인한 것만 적는다. 확인하지 못한 것은 "미확인"으로 적는다.
- **탐색기 화면은 이 서버에서 열어 보지 못했다** — explorer.solana.com · solscan · orb 가 이 서버의 요청을 429/403(봇 차단)으로 막는다. 같은 데이터(트랜잭션 상태 · 로그 · mint 확장)는 RPC `finalized` 로 확인했다. 브라우저로 링크를 여는 확인이 남아 있다.
- 툴체인 판은 `chain/TOOLCHAIN.md`. 스크립트 실행 기록(서명 · 로그 전문)은 `chain/records/`.

## 1. 배포 기록

### 1.1 지갑 (devnet)

키쌍 파일은 저장소 밖 `/root/.config/bustar/solana/<이름>.json`(디렉터리 700, 파일 600). 게이트웨이 컨테이너에는 읽기 전용으로만 건다. **이 문서에는 공개키만 적는다.** 백업: NAS `bustar/wallet-backup-devnet/solana/`(사용자, 2026-12-03).

| 이름 | 공개키 | 역할 | 잔액(SOL) · 확인 시각 |
|---|---|---|---|
| authority | `3FPa6eidnYAjtFc3um6MK1aBiFYBX1isudtg3Jc2UjL8` | 프로그램 배포 · 업그레이드 권한, mint · freeze 권한, Hook Config 권한자(화이트리스트 관리), PermanentDelegate, 메타데이터 수정 권한, **수수료 지불(모든 트랜잭션의 fee payer)**. 다른 지갑에 SOL 을 나눠 준다 | 5.05035975 · 2026-12-04 08:30 KST |
| issuer | `Ff7UNND2HSiLfKN5nVit9wcxyyn5dHrqP7Gag4sjVEK9` | 발행인(최초 배정분 보유 · 인가 전송의 송신자) | 0.05 · 2026-12-04 08:30 KST |
| investor-a | `6oMQ6S35NtNLfeYhTt6hXUY8dhwKGV6yB5wsuU8RsPKN` | KYC 완료 투자자 A | 0.05 · 2026-12-04 08:30 KST |
| investor-b | `6LRDxK89bj9P1LDix41TxWsoZiVtpDgE24mFUDVHdz8g` | KYC 완료 투자자 B | 0.05 · 2026-12-04 08:30 KST |
| investor-x | `ALRdkSv6wgCdpkhnfrhgZMV5mN5nK9Ssa75xwoZQuUr9` | 비인가 지갑(화이트리스트 밖 — Transfer Hook 거부 시연) | 0.049995 · 2026-12-04 08:30 KST (권한 없는 화이트리스트 시도 1건의 수수료) |
| treasury | `4wy3cB4KDyZ1jmFFwvtYvq51KPNdjUGsNfZLtFMh7MEG` | 분배 원천(devnet 가상 원화 토큰 보유 — T12) | 0.05 · 2026-12-04 08:30 KST |

탐색기: `https://explorer.solana.com/address/<공개키>?cluster=devnet`

잔액 확인: `solana balance <공개키> --url devnet`(개발 이미지 안에서). RPC 에어드롭은 닫혀 있음(410).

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
| 계정 rent(mint · 메타 목록 · 토큰 계정 · 화이트리스트 · 분배 기록) | 0.4852 | T03 두 번 실행 0.0156(Config · mint 2개 · 토큰 계정 8개 · 항목 8개 · 수수료 포함) |
| 수수료 | 0.1200 | 위에 포함 |
| 다른 지갑 5개 × 0.05 | 0.2500 | 0.2500 + 수수료 0.000025 |
| 합계 | 4.83(×1.2 = 5.79) | **0.9496** 사용, **5.0504 남음** |

남은 5.05 SOL 로 분배 프로그램 배포(약 0.5~0.8) · Hook 업그레이드 버퍼(약 0.68, 돌려받음) · 데모 리허설을 덮는다. **지금 추가 SOL 은 필요 없다.**

### 1.2 프로그램

| 이름 | 프로그램 ID | 배포일 | 업그레이드 권한 | 이유 · 메모 |
|---|---|---|---|---|
| bustar_hook (Transfer Hook · 화이트리스트) | `igLsyugv3Pf9tuijnfjMQyHNFh148ETGKrSzikkMbTa` | 2026-12-04 08:24:55 KST, slot 529,188,061 | authority `3FPa6eidnYAjtFc3um6MK1aBiFYBX1isudtg3Jc2UjL8` | ProgramData `8QT59dtNhSyrByBt2qK4BzYXbV9Ko8guzhNhi5MTPS3D`, 264,768 B, SBPF v3. 소스 `chain/programs/bustar_hook`. 키쌍은 저장소 밖 `/root/.config/bustar/solana-programs/bustar_hook-keypair.json`(700/600) + NAS `bustar/wallet-backup-devnet/solana-programs/`(700/600, 해시 일치) |
| bustar_distribution (분배) | 미배포 | — | authority | T12 |

Hook 의 고정 주소(devnet):

| 무엇 | 주소 | 시드 |
|---|---|---|
| Config(권한자 = authority) | `6hHJi2iKaf8QxN8Cd89rmofCbSZMSpTRJQnnpdbSK2Jf` | `["config"]` |
| ExtraAccountMetaList(WAVE-27 T03 mint) | `4ANGpLagSVjUiyVy3WgwaZVbtCYsjBPer4ZrEeda1zCs` | `["extra-account-metas", mint]` |
| 화이트리스트 항목 | mint · 지갑마다 | `["whitelist", mint, 지갑]` |

재배포 · 업그레이드 이력:

| 날짜(KST) | 프로그램 | 프로그램 ID | 무엇 · 이유 | 서명 |
|---|---|---|---|---|
| 2026-12-04 08:24:55 | bustar_hook | `igLsyugv3Pf9tuijnfjMQyHNFh148ETGKrSzikkMbTa` | 최초 배포(T03) | `4PVDssCLpjdsAjs1FR5XH55yf7hMTXaexBkkA9TwqfJWWf6WwxVeV6ERJFYVNyw9WJwXJ8SqRTNXkuUoycTcHiM6`(finalized) |
| 2026-12-04 08:25:07 | bustar_hook | 〃 | Config 생성(업그레이드 권한자만 가능) | `5qdFT1751rGjPuJf8jUXezrdKTYwaPjEV75fwzYKMhTj8pHyGLXEKwNT6MJrnWahXZbSeFU8ppWhbN2HbdWQ9YuD`(finalized) |

### 1.3 Mint

| 종목 | mint | 확장 | decimals · 발행량 | 메모 |
|---|---|---|---|---|
| WAVE-27 (T03 스파이크 mint) | `7HBnqN7r6KyasLrBqMv5y7JQCauCvkkThsbNDKWks57w` | TransferHook(→ `igLsyugv…`) · DefaultAccountState(**frozen**) · MetadataPointer(→ 자기 자신) · PermanentDelegate(→ authority) + TokenMetadata | 0 · 40,000 발행 → **현재 39,999**(PermanentDelegate 소각 시험 1주) | 2026-12-04 08:27 KST. mint · freeze 권한 = authority(발행량을 체인에서 잠그지 않음). 메타데이터: name `WAVE-27 광안리 썸머 웨이브 페스티벌`, symbol `WAVE-27`, uri = 공시 링크, 추가 필드 `disclosure` · `notice`(가상 데이터 · 모의 연동 · 원금 비보장 (devnet 시연)) · `unit`(1 token = 1주 = 10,000원). [탐색기](https://explorer.solana.com/address/7HBnqN7r6KyasLrBqMv5y7JQCauCvkkThsbNDKWks57w?cluster=devnet) |
| WAVE-27 (1차 실행, 버림) | `7A2ggziWQCXVr4MkPfXSiHPVvBkkpsSNBSSWRXQEGtzN` | 같음 | 0 · 40,000 | 스크립트 확인 처리 오류로 중간에 멈춘 실행의 mint. investor-a 처분제한이 켜진 채 남음. 쓰지 않는다(`chain/records/devnet-t03-run1-aborted.json`) |
| 가상 원화(분배용) | 미발행 | — | 미정 | T12. "가상" 표시, 실제 원화 아님 |

공시 링크 `https://bustar.carl-lee.dev/disclosures/WAVE-27` 은 **자리표시**다(그 경로의 화면은 아직 없다). 메타데이터 수정 권한(authority)으로 바꿀 수 있다.

T03 mint 의 보유 상태(2026-12-04 08:28 KST, RPC):

| 지갑 | 토큰 계정 | 잔고 | 계정 상태 | 화이트리스트 |
|---|---|---|---|---|
| issuer | `4P8G8nZgoNDyk3KDuqqP95hm77MyKPj15P1foPXFKqEe` | 39,850 | 동결 해제 | 등록(한도 없음) |
| investor-a | `E1yafpF7ZCoYGiF9gT8i1Rv7pHkVqtCjrkJRrTkwsRyj` | 99 | 동결 해제 | 등록(한도 없음) |
| investor-b | `8EtDpU3QGnU66KHxsNdj4Kd2u44oDgwNMjwQ81FNM2Gx` | 50 | 동결 해제 | 등록(한도 없음) |
| investor-x | `3BjxfiPGN7EK4zcbXtc7AX7cBuuEESUBxDjWYLC7TUJa` | 0 | **동결 해제(화이트리스트 밖)** | 없음 |

## 2. 데모 기록 (미리 실행한 서명 — 대체 경로)

라이브가 막힐 때 `source: "replay"` 로 돌려줄 서명. 실패 트랜잭션도 실제로 devnet 에 남은 것만 적는다. 아래는 모두 2026-12-04 RPC 로 **finalized** 를 확인했다. 12-13 리허설 때 분배 · 소각까지 한 mint 로 다시 남긴다(T20).

| 장면 | 결과 | 서명 | 탐색기 | 실행 시각(KST) |
|---|---|---|---|---|
| mint 생성(확장 4개) | 성공 | `4sTVDVrsv6F6q45mVW8Dk7GqrYLmnRjJ3bYEdMGghWheueAMAwqS5z9ejsc3WGcCCws7ZForn8PYTFRZC9oU2Pyk` | [tx](https://explorer.solana.com/tx/4sTVDVrsv6F6q45mVW8Dk7GqrYLmnRjJ3bYEdMGghWheueAMAwqS5z9ejsc3WGcCCws7ZForn8PYTFRZC9oU2Pyk?cluster=devnet) · [mint](https://explorer.solana.com/address/7HBnqN7r6KyasLrBqMv5y7JQCauCvkkThsbNDKWks57w?cluster=devnet) | 2026-12-04 08:27:26 |
| 발행 40,000(issuer) | 성공 | `28VPcShvDZRAmQreez2E26v6QejkYKxj3LJUd7UhFkiggjMQ9JckZARfLr3EguYumizryr1Lv8nJ15AtTJ2Dazht` | [tx](https://explorer.solana.com/tx/28VPcShvDZRAmQreez2E26v6QejkYKxj3LJUd7UhFkiggjMQ9JckZARfLr3EguYumizryr1Lv8nJ15AtTJ2Dazht?cluster=devnet) | 2026-12-04 08:27:36 |
| 인가 전송(issuer → investor-a 100주) | 성공 — 로그 `BUSTAR_HOOK_PASS` | `5GeGtEVVBHtma4AaAUbCmCRakvdacpTWtmwdcbzojboCPD65ppQNAGtGJav1zbb2C99UY3Kxr3xyxwTiyyJnLcMk` | [tx](https://explorer.solana.com/tx/5GeGtEVVBHtma4AaAUbCmCRakvdacpTWtmwdcbzojboCPD65ppQNAGtGJav1zbb2C99UY3Kxr3xyxwTiyyJnLcMk?cluster=devnet) | 2026-12-04 08:27:42 |
| **비인가 전송(issuer → investor-x 10주)** | **실패 — Hook 거부** `custom program error: 0x1771`(6001 RecipientNotWhitelisted), 로그 `BUSTAR_HOOK_REJECT code=RECIPIENT_NOT_WHITELISTED wallet=ALRdkSv6…` | `32saiDqmTivqfQMf8DqFUMPxztA9vtXYJf7bsuEBrdUMkv9UTgjpwzzYDLe3F9698aPwSdaSxavf566oLgEw5QVU` | [tx](https://explorer.solana.com/tx/32saiDqmTivqfQMf8DqFUMPxztA9vtXYJf7bsuEBrdUMkv9UTgjpwzzYDLe3F9698aPwSdaSxavf566oLgEw5QVU?cluster=devnet) | 2026-12-04 08:27:49 |
| 분배 | — (T12) | — | — | — |
| 소각(공급량 0) | — (T12). PermanentDelegate 소각 자체는 아래 2.1 에서 1주로 확인 | — | — | — |

### 2.1 T03 추가 검증 (덱 08 검사 항목별, 같은 mint `7HBnqN7r…`)

모두 finalized. 실패 행은 의도한 실패이고 사유는 체인 로그 그대로다. 로그 전문은 `chain/records/devnet-t03-2026-12-04T0828.json`.

| 무엇 | 기대 · 결과 | 오류(로그) | 서명 |
|---|---|---|---|
| issuer KYC 승인(토큰 계정 + 동결 해제 + 화이트리스트, 한 트랜잭션) | 성공 | — | `3uaCbAk8vrcBUVbiQTZKLLRTYN9RJqMBitHUj17LqHBMafFXk6siM8B3JMZWwh4a97h74QfYVQgNxoXNCniUyQ9k` |
| investor-a KYC 승인 | 성공 | — | `26LAMTLKGMzoKZzRbsh1PWpEtyTk1cJxU4KiSdsnRFyrKVZkFtB3Dkkch1gTihTy8PbB2q5thkDTHJMPLr5PiXN1` |
| investor-x 토큰 계정 생성 + 동결만 해제(화이트리스트 미등록) | 성공 | — | `3xnqcUuz6ef2MfBwnHJsHnoJgnuirkukhaBywbY2PavniJqYbqtGaKdDdccivyiCr2za5WGqqa5T4xtpr7QyTtz8` |
| investor-b 토큰 계정만 생성(기본 동결) | 성공 | — | `h1AohCB2yan6bcJTcveJqHWyNSFFEkwFS6QSrh4HXz2P7aXXVTmRkPZ4aqENPy2VzvxrCZGneALpyDvuQxvs4iM` |
| **KYC 전 받기** issuer → investor-b 50주 | **실패**(Token-2022 가 거부 — Hook 까지 가지 않음) | `Account is frozen`(custom 0x11) | `5WTcvsSP78nrXtaGMrJ4gcZ6wpmC1WZKPCfCK7UKEVRgmivpohb7wd7o8DC55LoqhgFfaU1s2vbBkguyBsmEquLK` |
| investor-b KYC 승인 | 성공 | — | `xtK6zpKa2wYSceupUCdCZkP2bW8vGdAhexNugazS6rx9dgucn6jouyWrAtWJRsD5D848Zwyccdc4whzoyq7xpBj` |
| **KYC 뒤 받기** issuer → investor-b 50주 | 성공 | — | `3eBwd1dBx6hYKZT33BVRm5S1tQQzWjypGitsEMRUNdXxEaHxbzZko7dAPruQJAvfiEg4RjJYcYjYkrGdECQ9LTFb` |
| investor-b 한도 100주 설정 | 성공 | — | `4w9K4bnBgcugRh7j5VnEm4t5sur4m3cFtTge82tFW51AKbR8iUwcwP2esG1S2E2vm35MiRAs9hHekkusBz89ivTa` |
| **한도 초과** issuer → investor-b 60주(전송 뒤 110 > 100) | **실패**(Hook) | 6002 RecipientLimitExceeded `RECIPIENT_LIMIT_EXCEEDED` | `3kiBXu83jkkNw7g4tmZafWWUbjxs4M73HX8YDN7QguUZ99x24P78ZgKEpWEpbgvFHXePqoDTEyyioRGWxcqgcLrV` |
| investor-b 한도 해제(0) | 성공 | — | `ZaWHHwfFPeKsmsMqM9DGaxe3oT3Vq4AusvrqEU6rzEhMjnVPneAQ73ov1aYxpdHLasV7NFeL5M78qkxgdqdAe3x` |
| investor-a 처분제한 켜기 | 성공 | — | `5paDHsH967pY38jrr5A8hYEBUPryeBzHYHGVwkXstuJVyzBHidi3Gdz4tx6mm8RN7WM4kQG9Dm8zL5Xr8Y2aAzWS` |
| **처분제한** investor-a → investor-b 10주 | **실패**(Hook) | 6003 SenderRestricted `SENDER_RESTRICTED` | `52FpDabxk6hqzq1puYzNvAXWULhhS6ZXvVaixiYxRJUfNRFk1T3U7kW3o4q4pVzk6s9GR8esQoJ64GQ6ow6RED6J` |
| investor-a 처분제한 끄기 | 성공 | — | `2gARp264DRPdgnciC6bVZbWfUnSP2NZTHLXqVzHozFbpMpYN35enmKXEDigL63kgNiaQ7e6WAmBVnr6hFd9vbN31` |
| investor-a 화이트리스트 제거(KYC 철회) | 성공 | — | `49qskhVaLounRtcfGjAWNk7vmS1fcX9vUyDE7aB9j9gvRaLpDgoEzhtLGcdxeoFiquRH7Rcx3xTstCoVUDxUiSRT` |
| **송신자 미등록** investor-a → investor-b 10주 | **실패**(Hook) | 6000 SenderNotWhitelisted `SENDER_NOT_WHITELISTED` | `2Z1rmomXJR7adU9AHMzVvAbyAWCaJjJRkpSSKfsHwNzCAG43VhgCGZDW3GDq2nvrZnkt4VKtj7fAZL6DrxbMkZET` |
| investor-a 재등록 | 성공 | — | `4LrcBi57NuuZ5FnEXYrvSXp76UkruPosuAaaRPe3ef3an4z4JXcZ8Cy5DrR3pPcpfTUceCpaE6UK3fEb2NSMsC1L` |
| **권한자 밖 관리** investor-x 가 자기를 화이트리스트에 넣으려 함 | **실패**(Hook) | 6005 Unauthorized(config has_one) | `tXyN2Th7pM6vkgGGk6XgD8SDKC5Kt4xVeZaosgeyuBmhQjFe5HJRcFu3Ua9MJVYPdhr8etAnu49xAJJkdC3jZwu` |
| **Execute 직접 호출**(Token-2022 우회) | **실패**(Hook) | 6004 NotTransferring | `2JkBGhQsrQFpBXbiV3SUiDh7GpcjDRtoBkUuEe7Y96fKLqf2BiawmVRTZLiDnZaCLngHdpSHqzeoLHiJJne6pLbV` |
| **PermanentDelegate 소각** authority 가 investor-a 보유분 1주 소각(보유자 서명 없음) | 성공 — 공급량 40,000 → 39,999 | — | `22izEq6YYknDGxxD2SByhAYFvN1MM83R3DFhhegM9n7UvmjSxYfkQPXnYdiu34YyDs6mTdHi81JeL2zs3kvErBBB` |

탐색기: `https://explorer.solana.com/tx/<서명>?cluster=devnet`

## 3. 게이트웨이 계약 (뼈대 — 세부는 T27, 12-06)

### 3.1 공통

- 주소: 백엔드에서 `http://bustar-chain:8090`(cws-shared 망), 호스트에서 `http://127.0.0.1:18410`. 밖에 열지 않는다.
- JSON 만. 경로 앞머리 `/v1`.
- **모든 쓰기 요청은 `Idempotency-Key` 머리(백엔드의 요청 번호)를 받는다.** 같은 키가 다시 오면 체인에 다시 쓰지 않고 처음 결과를 그대로 돌려준다(요청 본문이 다르면 `409 IDEMPOTENCY_CONFLICT`).
- 게이트웨이는 업무 규칙을 모른다(누가 승인했는지 · 정산액 계산은 백엔드). 받은 값을 체인에 쓰기만 한다.
- 수수료는 authority 가 낸다(모든 트랜잭션의 fee payer). 보유자 지갑은 자기 토큰을 보낼 때 소유자 서명만 한다.
- 쓰기 응답의 공통 필드(초안):

```json
{
  "ok": true,
  "signature": "<base58>",
  "explorerUrl": "https://explorer.solana.com/tx/<서명>?cluster=devnet",
  "commitment": "confirmed",
  "source": "live",
  "slot": 0,
  "logs": ["..."],
  "error": null
}
```

- `source`: `live` = 방금 실행 / `replay` = 2장의 미리 실행한 기록으로 대체(이때 `recordedAt` 을 함께 싣는다). replay 를 live 로 보이게 하지 않는다.
- 체인에서 거부된 트랜잭션(예: Hook 거부)은 HTTP 200 + `ok: false` + 서명 · 로그 · `error.code` · `error.reason` 으로 돌려준다. 의도한 실패도 사전 시뮬레이션을 건너뛰고 체인에 남긴다(서명이 있다). 게이트웨이 자체 오류(입력 잘못 · RPC 불통)는 4xx/5xx.
- 확정 확인은 `getSignatureStatuses` 폴링(웹소켓을 쓰지 않는다 — 공용 devnet RPC 가 웹소켓을 429 로 자주 막는다). blockhash 가 만료될 때까지 확정되지 않으면 `ok: false`, `error.code = "NOT_LANDED"`(체인에 없을 수 있음).

### 3.2 체인 거부 사유 코드 (`error.code`) — T03 에서 devnet 로 확인

| `error.code` | 누가 거부 | 체인 오류 | 뜻 | 확인 서명 |
|---|---|---|---|---|
| `RECIPIENT_NOT_WHITELISTED` | Hook | 6001 (0x1771) | 받는 지갑이 이 종목 화이트리스트에 없음 | `32saiDqm…` |
| `SENDER_NOT_WHITELISTED` | Hook | 6000 (0x1770) | 보내는 지갑이 화이트리스트에 없음(KYC 철회 등) | `2Z1rmomX…` |
| `RECIPIENT_LIMIT_EXCEEDED` | Hook | 6002 (0x1772) | 전송 뒤 받는 지갑 잔고가 한도(토큰 수량)를 넘음 | `3kiBXu83…` |
| `SENDER_RESTRICTED` | Hook | 6003 (0x1773) | 보내는 지갑 보유분에 처분제한 | `52FpDabx…` |
| `ACCOUNT_FROZEN` | Token-2022 | 17 (0x11) `Account is frozen` | 받는(또는 보내는) 토큰 계정이 동결 — KYC 승인 전 | `5WTcvsSP…` |
| `Unauthorized` | Hook | 6005 | 권한자 아닌 서명으로 화이트리스트 관리 | `tXyN2Th7…` |
| `NotTransferring` | Hook | 6004 | Execute 를 Token-2022 밖에서 부름(우회 시도) | `2JkBGhQs…` |

`error.reason` 에는 체인 로그 줄을 그대로 싣는다. Hook 은 거부할 때 `BUSTAR_HOOK_REJECT code=<코드> wallet=<지갑> amount=<수량>`(한도는 `balance_after` · `max_balance` 도) 한 줄을 남기고, 통과하면 `BUSTAR_HOOK_PASS from=… to=… amount=…` 를 남긴다.

### 3.3 주소 목록(초안)

| 메서드 · 경로 | 무엇 | 체인에서 하는 일(T03 에서 확인한 명령) | 상태 |
|---|---|---|---|
| `GET /v1/status` | 지갑 공개키 · 잔액, 프로그램 ID, mint, RPC 상태 | 읽기 | 미구현 |
| `POST /v1/securities` | 종목 mint 발행(확장 4개 + 메타데이터 공시 링크, 발행량) | ① 계정 생성 + 확장 4개 + InitializeMint2 + TokenMetadata ② 추가 필드 + Hook `initialize_extra_account_meta_list` ③ 발행인 KYC ④ MintToChecked | 미구현(스크립트로 확인) |
| `POST /v1/kyc/approve` | 동결 해제 + 화이트리스트 등록(한 흐름) | 한 트랜잭션: ATA 생성(있으면 그대로) → ThawAccount → Hook `add_to_whitelist(wallet, max_balance)` | 미구현(스크립트로 확인) |
| `POST /v1/kyc/revoke` | 화이트리스트 제거(+ 동결 여부 선택) | Hook `remove_from_whitelist`(+ FreezeAccount) | 미구현(제거만 확인) |
| `POST /v1/holdings/limit` · `/restriction` | 수신 한도(토큰 수량) · 처분제한 켜기/끄기 | Hook `set_limit` · `set_restriction` | 미구현(스크립트로 확인) |
| `POST /v1/transfers` | 토큰 전송(의도적 실패 포함 — 실패도 서명 · 로그 · 사유) | TransferChecked + Hook 추가 계정(송 · 수신자 항목 PDA) | 미구현(스크립트로 확인) |
| `POST /v1/distributions` | 분배(보유자 스냅샷 → 비율대로 가상 원화 전송) | T12 | 미구현 |
| `POST /v1/burns` | PermanentDelegate 로 보유분 소각 | BurnChecked(권한자 = PermanentDelegate) | 미구현(1주 소각 확인) |
| `GET /v1/securities/{mint}/supply` | 공급량 | 읽기 | 미구현 |
| `GET /v1/securities/{mint}/holders` | 보유자 · 수량 · 동결 · 화이트리스트 상태 | 읽기 | 미구현 |

요청 · 응답 · 오류의 세부는 T27(12-06)에 이 절에 채운다.

## 4. 덱 주장 대 구현

덱 08 의 Transfer Hook 흐름(송신자 화이트리스트 → 수신자 화이트리스트 · 한도 → 처분제한 → 통과/취소) 중 실제로 코드가 강제하는 것. Hook 은 이 순서대로 검사한다(`chain/programs/bustar_hook/src/lib.rs`).

| 덱 주장 | 구현 | 확인 서명(devnet) |
|---|---|---|
| 송신자 화이트리스트 | **구현** — 송신 토큰 계정 소유자의 항목 PDA 가 없으면 거부 | `2Z1rmomX…`(거부) |
| 수신자 화이트리스트 | **구현** — 수신 토큰 계정 소유자의 항목 PDA 가 없으면 거부 | `32saiDqm…`(거부) · `5GeGtEVV…`(통과) |
| 수신자 한도 | **부분 구현 — 토큰 수량(주식 수) 기준 보유 한도만.** 항목마다 `max_balance`(0 = 없음), 전송 뒤 잔고로 검사. **원화 기준 투자한도(연간 · 누적 · 투자자 유형별)는 체인에 없다** — 백엔드가 계산해 KYC 승인 때 `max_balance` 로 넘기거나 전송 전에 막아야 한다 | `3kiBXu83…`(거부) |
| 처분제한 | **구현** — 송신자 항목의 `restricted` 가 켜져 있으면 내보내기 거부. 단 **권한자의 강제 이전(압류 집행 이전)은 미구현** — 처분제한이 켜진 지갑에서는 권한자도 transfer 로 옮길 수 없다(소각은 Hook 을 거치지 않아 가능) | `52FpDabx…`(거부) |
| 통과: 이전 + 계좌부 반영 큐 | **이전만 체인에서.** "계좌부 반영 큐"는 체인 밖 — Hook 은 `BUSTAR_HOOK_PASS` 로그만 남긴다. 반영은 백엔드가 게이트웨이 응답(서명)으로 한다 | `5GeGtEVV…` |
| 실패: 트랜잭션 취소 | **구현** — Hook 오류로 TransferChecked 전체가 취소(잔고 변화 없음, 수수료만) | `32saiDqm…` |
| Default Frozen(KYC 전 받기 불가) | **구현** — 새 토큰 계정은 동결, KYC 승인(동결 해제 + 화이트리스트)이 한 트랜잭션 | `5WTcvsSP…`(거부) · `3eBwd1dB…`(승인 뒤 성공) |
| Permanent Delegate 소각 | **구현 확인(1주)** — 보유자 서명 없이 authority 가 소각. 공급량 0 까지 소각은 T12 | `22izEq6Y…` |
| Metadata = 공시 링크 | **구현** — TokenMetadata uri · `disclosure` 필드. 링크 대상 화면은 아직 없음(자리표시) | `4sTVDVrs…` |
| 화이트리스트 관리는 권한자만 | **구현** — Config 권한자(has_one), Config 는 프로그램 업그레이드 권한자만 생성 | `tXyN2Th7…`(거부) |

**시연 때 주의 — 두 겹의 거부.** KYC 를 한 번도 받지 않은 지갑의 토큰 계정은 동결 상태라 **Token-2022 가 먼저 거부(`ACCOUNT_FROZEN`)하고 Hook 까지 가지 않는다.** "Transfer Hook 이 거부" 장면은 **동결은 풀렸지만 화이트리스트에 없는 지갑**(investor-x — 토큰 계정 동결만 해제한 상태)으로 보인다. 화면 · 발표 문구는 `error.code` 로 둘을 나눠 말해야 한다.

그 밖에 덱과 다른 점:
- 화이트리스트는 **종목(mint)마다** 따로다(투자자 전체 공용 아님). 새 종목마다 KYC 승인(화이트리스트 등록)을 다시 한다.
- 모든 권한(mint · freeze · Hook Config · PermanentDelegate · 메타데이터 · 업그레이드)이 **authority 한 키**에 있다. Maker/Checker 결재는 체인에 없다(백엔드).
- mint 권한을 거두지 않았다 — 발행량 40,000 이 체인에서 잠기지 않는다(데모 재발행을 위해).
