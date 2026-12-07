# BRF-27 실제 시연 녹화 — devnet 서명 (운영 live 런, 2026-12-07)

운영 주소(https://bustar-admin.carl-lee.dev · https://bustar.carl-lee.dev)에서 `default` 부터 T1 ~ T12 를 한 번에 찍은 런의 공개 서명이다. 값은 녹화 때 저장한 API 응답(`rec/v7/*/api/*.json`, 저장소에 올라가지 않음)에서 그대로 옮겼다. 공개키 · 서명만 있고 비밀값은 없다.

- mint: `3A1hwosPCb1dkZSvGQfgdu5AMB1vRgzA2PHzbbs8F6Ys` ([Explorer](https://explorer.solana.com/address/3A1hwosPCb1dkZSvGQfgdu5AMB1vRgzA2PHzbbs8F6Ys?cluster=devnet))
- 운영 지갑(수수료 · 권한): `3FPa6eidnYAjtFc3um6MK1aBiFYBX1isudtg3Jc2UjL8`
- 투자자 B 지갑: `6LRDxK89bj9P1LDix41TxWsoZiVtpDgE24mFUDVHdz8g` · 투자자 A 지갑: `6oMQ6S35NtNLfeYhTt6hXUY8dhwKGV6yB5wsuU8RsPKN`
- 분배 토큰(vKRW · 가상 원화, 실제 원화 아님) mint: `7qAUNPbvzPCCTasYsJbDqQeLmzrwQMug3iybYAMskJh6`
- 소각 뒤 공급량: RPC `getTokenSupply` = "0" (2026-12-07 07:35 UTC 조회)
- 사업비 인출 M1 ~ M4 · 신탁 지급은 모의 연동이라 체인 서명이 없다(신탁 원장 기록만).

| 장면 | 무엇 | 테이크 | 서명 | source | 결과 |
|---|---|---|---|---|---|
| #7 | 발행(mint) · Token-2022 · 160,000주 | T6 | [`uQMQkb5y…rdeSAJ`](https://explorer.solana.com/tx/uQMQkb5yNNWTzabV3qS7446EbsgMhNFvyTLdQp8QTYss5RHZkEakiBzdzBPKjHJg2SjZpdwaVu5siByMprdeSAJ?cluster=devnet) | live | 성공 |
| #7 | KYC 승인(허가 목록 · 잠김 풀기) · investor-a | T6 | [`3V7WXvRd…X91esy`](https://explorer.solana.com/tx/3V7WXvRdrsZjhhFkign4n6U6J5moQWAncfDgCcvit6EqZWftJ31BhSHmyPTt3daYpfpCAhCunCBzo587UBX91esy?cluster=devnet) | live | 성공 |
| #7 | 배정분 전송 · investor-a 50주 | T6 | [`f2Ry3GBv…ZcvL2k`](https://explorer.solana.com/tx/f2Ry3GBvCJkQjLGjVmWihmJSjWGeAZ2qXeyAdt2Wq3iKCkjTLbzBy6ARp9EJAqbYV2ig23H68CkTU7gaHZcvL2k?cluster=devnet) | live | 성공 |
| #7 | KYC 승인(허가 목록 · 잠김 풀기) · investor-b | T6 | [`52gNgC8G…if2Pgv`](https://explorer.solana.com/tx/52gNgC8G4eCNThbNzXGafK8pxSPL7TkW3Vhsm5GP4a1ieFKRQ1uEEUPak9EUCbV7Z4s1GMg437doXPF1jtif2Pgv?cluster=devnet) | live | 성공 |
| #7 | 배정분 전송 · investor-b 50주 | T6 | [`5EkDywFR…UdFdnp`](https://explorer.solana.com/tx/5EkDywFRsRC64RpMhhmQDmmJgxMFXxGW5PNdTuuABet1Zb7QVujxU9QmTH56UuD3Vqg5AJ9Vo34a1uxsGpUdFdnp?cluster=devnet) | live | 성공 |
| #9 · #16 | 비인가 전송 issuer → investor-x 10주 · 거부 layer=hook code=RECIPIENT_NOT_WHITELISTED custom 6001 | T7 | [`3zWTE7gv…SohfZn`](https://explorer.solana.com/tx/3zWTE7gvitorEXL2UUCyck9gY5Up4r1CdM9kjrzfA8EmT6WZaCevB6KdyuheYdvbGsJAa8wfNr5L1PdC3oSohfZn?cluster=devnet) | live | 실패(의도) |
| #13 · #15 | 분배 전 발행인 잔량 소각 159900주 (160,000 → 100) | T11 | [`4iPHZ5X9…TGznLH`](https://explorer.solana.com/tx/4iPHZ5X9y8x2rFpchAxckeKUqBnY4s6YdWzbPJRV3fRwmdtE1KsCFgpbsUaPXAbcY7M8iE8h6vrBBTkoJgTGznLH?cluster=devnet) | live | 성공 |
| #13 · #14 | 분배 · investor-b 50주 × 11,848 = 592,400 vKRW | T11 | [`5zAANNsQ…2JENkU`](https://explorer.solana.com/tx/5zAANNsQWxXDAjCwG2HEde9uaabL3jcn2S3Y5QLyQyFzRQa5JR7h63veoE843Hqf94gsiynuTEBLhBCNnR2JENkU?cluster=devnet) | live | 성공 |
| #13 · #14 | 분배 · investor-a 50주 × 11,848 = 592,400 vKRW | T11 | [`3VxNEEgX…ZWzqYF`](https://explorer.solana.com/tx/3VxNEEgX6k2xWBgUUBhMU7nhrakC6oCvDADgQRSvZaky8drNLP9GRNCkcNmCnCHTF7nhJbFTgDQ8AcrHEyZWzqYF?cluster=devnet) | live | 성공 |
| #13 | 분배 기록(체인 분배 계정) | T11 | [`5pbv81Qi…7HiZdt`](https://explorer.solana.com/tx/5pbv81QipnGJb2NdsQ6a2mxEVF45CRGQwWPwdhHhJKcRzDJ3AyebFTofDw6sAnxbW7xNcxktSkeGDFLHLF7HiZdt?cluster=devnet) | live | 성공 |
| #15 · #16 | 최종 소각(Permanent Delegate) 100주 → 공급량 0 | T11 | [`G5sDo5iU…GJBEkz`](https://explorer.solana.com/tx/G5sDo5iUY42efySde1hgrk2ojM8nxfyzGmJNAr9V9v32o4KM7CC4LDD5gTMyA2QZfYwVpUN9YcchmAjdSGJBEkz?cluster=devnet) | live | 성공 |

전체 서명(복사용):

```
T6  uQMQkb5yNNWTzabV3qS7446EbsgMhNFvyTLdQp8QTYss5RHZkEakiBzdzBPKjHJg2SjZpdwaVu5siByMprdeSAJ  발행(mint) · Token-2022 · 160,000주
T6  3V7WXvRdrsZjhhFkign4n6U6J5moQWAncfDgCcvit6EqZWftJ31BhSHmyPTt3daYpfpCAhCunCBzo587UBX91esy  KYC 승인(허가 목록 · 잠김 풀기) · investor-a
T6  f2Ry3GBvCJkQjLGjVmWihmJSjWGeAZ2qXeyAdt2Wq3iKCkjTLbzBy6ARp9EJAqbYV2ig23H68CkTU7gaHZcvL2k  배정분 전송 · investor-a 50주
T6  52gNgC8G4eCNThbNzXGafK8pxSPL7TkW3Vhsm5GP4a1ieFKRQ1uEEUPak9EUCbV7Z4s1GMg437doXPF1jtif2Pgv  KYC 승인(허가 목록 · 잠김 풀기) · investor-b
T6  5EkDywFRsRC64RpMhhmQDmmJgxMFXxGW5PNdTuuABet1Zb7QVujxU9QmTH56UuD3Vqg5AJ9Vo34a1uxsGpUdFdnp  배정분 전송 · investor-b 50주
T7  3zWTE7gvitorEXL2UUCyck9gY5Up4r1CdM9kjrzfA8EmT6WZaCevB6KdyuheYdvbGsJAa8wfNr5L1PdC3oSohfZn  비인가 전송 issuer → investor-x 10주 · 거부 layer=hook code=RECIPIENT_NOT_WHITELISTED custom 6001
T11  4iPHZ5X9y8x2rFpchAxckeKUqBnY4s6YdWzbPJRV3fRwmdtE1KsCFgpbsUaPXAbcY7M8iE8h6vrBBTkoJgTGznLH  분배 전 발행인 잔량 소각 159900주 (160,000 → 100)
T11  5zAANNsQWxXDAjCwG2HEde9uaabL3jcn2S3Y5QLyQyFzRQa5JR7h63veoE843Hqf94gsiynuTEBLhBCNnR2JENkU  분배 · investor-b 50주 × 11,848 = 592,400 vKRW
T11  3VxNEEgX6k2xWBgUUBhMU7nhrakC6oCvDADgQRSvZaky8drNLP9GRNCkcNmCnCHTF7nhJbFTgDQ8AcrHEyZWzqYF  분배 · investor-a 50주 × 11,848 = 592,400 vKRW
T11  5pbv81QipnGJb2NdsQ6a2mxEVF45CRGQwWPwdhHhJKcRzDJ3AyebFTofDw6sAnxbW7xNcxktSkeGDFLHLF7HiZdt  분배 기록(체인 분배 계정)
T11  G5sDo5iUY42efySde1hgrk2ojM8nxfyzGmJNAr9V9v32o4KM7CC4LDD5gTMyA2QZfYwVpUN9YcchmAjdSGJBEkz  최종 소각(Permanent Delegate) 100주 → 공급량 0
```

운영 지갑 잔액: 운영 런의 첫 devnet 쓰기(T6) 앞 21.193642025 SOL → 마지막(T11 소각) 뒤 21.184689325 SOL, 이 런에서 0.008953 SOL. 같은 날 시험 스택 리허설 1회(같은 운영 지갑)가 21.202594725 → 21.193642025 SOL(0.008953 SOL). devnet 런 사용: 리허설 1 + 운영 1 = 2 / 3.
