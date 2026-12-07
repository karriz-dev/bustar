# 이미지 출처 · 라이선스 — BRF-27 · BIFF-27

작성 2026-12-07 · bustar-busan-research · 결정 D-37
파일 자리: `frontend/apps/web/public/media/events/<코드>/` (화면 반영은 bustar-frontend)
원본: `docs/research/brf/_orig/` (커밋 안 함 — 루트 `.gitignore` 의 `docs/research/**/_orig/` 로 이미 제외됨 확인)

모든 파일: 메타데이터(EXIF · GPS · 카메라 · 인코더 표시) 지움(ffmpeg `-map_metadata -1 -bitexact`), WebP(품질 80, 실사진 78) + 같은 이름 JPG.

## 파일 표

| 파일 | 크기(px · 바이트) | 내용 | 출처 | 저작자 | 라이선스 | 받은 날 | 손본 것 | 화면 출처 문구 |
|---|---|---|---|---|---|---|---|---|
| `brf-27/hero.webp` · `.jpg` | 1600×900 | **(2026-12-07 v2 — 교체)** 밤 메인 무대 헤드라이너 순간: 빽빽한 인파 · 크라우드 서핑 · 깃발 · 휴대폰 불빛, 배경에 낙동강 다리 조명 · 부산 아파트 불빛 | 사용자가 띄워 둔 대화형 codex 세션에 이어 보낸 요청(`codex exec --remote unix:// resume`), 내장 `image_gen` — 원본 `_orig/codex-tui-v2-night.png`(1774×887) | AI 생성(요청: 메인 세션, 사용자 피드백 "부산 락 페스티벌 느낌이 1도 없다" 뒤) | 생성 이미지 — 사람은 모두 가상 인물, 실존 인물 · 로고 · 글자 없음 | 2026-12-07 | 가운데 1577×887 잘라 1600×900 | **예시 이미지 · AI 생성** |
| `brf-27/card.webp` · `.jpg` | 960×720 | **(v2 — 교체)** 해 질 녘 무대 사이 이동: 억새 · 낙동강 노을 · 맥주컵 든 친구들 어깨동무 · 깃발, 멀리 메인 무대 | 같은 세션 — 원본 `_orig/codex-tui-v2-sunset.png`(1807×870) | 같음 | 같음 | 2026-12-07 | 가운데 1160×870 잘라 960×720 | **예시 이미지 · AI 생성** |
| `brf-27/day.webp` · `.jpg` | 1600×900 | **(v2 — 새로)** 낮 축제의 하루: 로컬 먹거리(어묵 꼬치) 부스 줄 · 슬램 서클 · 우비 · 타월 · 돗자리, 강 · 다리 · 아파트 | 같은 세션 — 원본 `_orig/codex-tui-v2-day.png`(1774×887) | 같음 | 같음 | 2026-12-07 | 가운데 1577×887 잘라 1600×900 | **예시 이미지 · AI 생성** |
| `brf-27/photo-2016-crowd-card.webp` · `.jpg` | 960×720 · 144,376 / 163,856 | 2016-08-26 밤 삼락생태공원 부산국제록페스티벌 메인 무대 앞 군중(뒷모습 · 휴대폰 불빛), 무대는 위쪽에 작게 | [Wikimedia Commons — File:Busan International Rock Festival.jpg](https://commons.wikimedia.org/wiki/File:Busan_International_Rock_Festival.jpg) | 부산광역시(Busan Metropolitan City) — 업로더 User:Appleysj, VRT 허가 티켓 #2018081010000156 확인됨 | **CC BY-SA 4.0** — 출처 표시 · 같은 조건 변경 허락. 상업 이용 가능, 잘라 쓴 파일도 CC BY-SA 4.0 | 2026-12-07 | 원본 4634×3178 에서 (990,1187) 기준 2655×1989 를 잘라 960×720. **잘라서 뺀 것: 축제 공식 로고 풍선, 맥주 협찬 로고 현수막, 연주자가 크게 나온 LED 화면** | **사진: 부산광역시 · Wikimedia Commons · CC BY-SA 4.0 (잘라 씀)** |
| `biff-27/hero.webp` · `.jpg` | 1600×900 · 112,136 / 149,436 | 해운대 해변 밤 야외 상영 — 모래 위 대형 스크린(추상적인 빛만), 뒷모습 관객, 바닷가 고층 불빛 | Codex `image_gen` — 원본 `_orig/ai_biff27-card_codex.png`(1672×941) | AI 생성 | 생성 이미지 — 실존 인물 · 로고 · 글자 없음 | 2026-12-07 | 1600 폭 16:9 | **예시 이미지 · AI 생성** |
| `biff-27/card.webp` · `.jpg` | 960×720 · 57,068 / 75,564 | 위 이미지 가운데 4:3 | 같음 | 같음 | 같음 | 2026-12-07 | 가운데 4:3 → 960×720 | **예시 이미지 · AI 생성** |

## 쓰는 법 · 주의

- 히어로(종목 페이지 머리)는 `brf-27/hero`, 홈 카드는 `brf-27/card`. 실제 사진 `photo-2016-crowd-card` 는 종목 페이지 안 "지난 축제" 같은 보조 자리에 — 카드 · 히어로를 실제 사진으로 쓰면 "2027 현장"으로 오해될 수 있다. 쓸 때는 사진 아래 캡션 "2016 부산국제록페스티벌 · 삼락생태공원"과 출처 문구를 같이.
- CC BY-SA 4.0 표시 조건: 저작자(부산광역시) · 출처(Wikimedia Commons 링크) · 라이선스 이름과 링크(<https://creativecommons.org/licenses/by-sa/4.0/deed.ko>) · 바꿨음(잘라 씀). 화면 글자가 짧으면 캡션은 위 문구, 링크는 정보 아이콘 · 크레딧 화면에 둔다.
- 실제 사진 무대 위 연주자는 작게(얼굴 식별 안 되는 크기) 남아 있다. 이 파일을 크게 늘리지 않는다(그래서 16:9 큰 판은 만들지 않았다 — 원본은 `_orig/` 에 있다).
- AI 이미지 위에는 행사명 · 날짜를 **화면 글자로** 얹는다(이미지에 글자 없음). 왼쪽 1/3 이 어둡게 비어 있어 글자를 얹기 좋다.
- AI 이미지의 갈대 · 강 · 무대 배치는 실제 삼락생태공원 무대 위치가 아니다(분위기 예시).
- 쓰지 않은 것: 공식 누리집 · 보도자료 사진(부산시 보도자료는 공공누리 4유형 — 상업 · 변경 금지), 언론 · SNS 사진, 축제 로고 · 포스터, 후원사 로고 이미지. 한국관광공사 포토코리아에서 부락페 · 삼락생태공원 공공누리 1유형 사진은 이번에 찾지 못했다(검색 도구로 닿지 않음 — 사람이 포토코리아에서 "삼락생태공원"을 직접 찾아보면 갈대숲 풍경 사진이 있을 수 있다).

## 생성 기록 (AI 이미지)

> **v2(2026-12-07)**: 첫 배너(해 질 녘 · 실루엣 · 핑크 조명)는 사용자가 "부산 락 페스티벌 느낌이 1도 없다"고 해서 `brf-27/hero · card` 를 v2 로 바꿨다. 첫 배너는 `_orig/prev-dusk/` 에 보관. v2 요청문 전문은 NAS `bustar/images/codex-2026-12-07/codex-tui-request-v2.txt`(저장소 밖) — 요지: 실제 부락페 현장 보도 사진처럼, 사람 많이 · 생생하게(가상 인물), 리서치로 확인한 특징(삼락 강변 · 억새 · 낙동강 다리 · 부산 아파트 · 밴드 티 · 타월 · 우비 · 돗자리 · 슬램 · 크라우드 서핑 · 깃발 · 로컬 먹거리 줄), 2016 실제 사진(CC BY-SA)을 분위기 참고로만, 글자 · 로고 없음.


- 도구: Codex CLI `/root/.local/bin/codex exec --skip-git-repo-check --ephemeral -s workspace-write -C <빈 작업 폴더>` — 새 비대화식 세션, 사용자의 대화형 세션과 무관. 내장 `image_gen` 1회씩 2장(재시도 없음). 바탕 모델 이름은 codex 가 "알 수 없음"이라고 답함.
- 보낸 것: 아래 요청문뿐(사용자 정보 · 저장소 파일 · 비밀값 없음). 요청문 원본 `_orig/codex-request.txt`, codex 답 `_orig/codex-reply.txt`.

### Codex 가 이미지 도구에 넘긴 프롬프트 전문 — `brf27-banner.png` (→ `brf-27/hero`, `brf-27/card`)

```text
Create one photorealistic, cinematic web banner at the largest available landscape size, ideally 1536 × 1024 or wider. Use deep near-black shadows that blend with a #0b0b0d page, hot pink (#fc2088) and magenta as the primary accent lighting, and touches of warm white. Keep the left third calmer and darker for an app text overlay. Keep the main subject near the center so it survives centered 16:9 and 4:3 crops. Absolutely no text, letters, numbers, signage, written banners, logos, trademarks, brand marks, or watermarks anywhere. Show people only as small backlit silhouettes or from behind, with no recognizable faces, identifiable people, real artists, or celebrities.

A large open-air rock festival at dusk on the flat ecological parkland of the Nakdong River estuary in Busan, Korea. Tall golden reeds and silver grass sway in the foreground, catching the last light. In the midground, a centered outdoor main stage has steel truss rigging, a glowing magenta-pink LED wall with abstract light only, and sweeping white and pink beams cutting through light haze. A dense crowd of silhouettes raises hands between the reeds and the stage. Behind the stage, a wide calm river reflects a sunset that grades from deep orange on the horizon to near-black indigo overhead, with distant low hills. The mood is energetic but controlled.
```

### 프롬프트 전문 — `biff27-card.png` (→ `biff-27/hero`, `biff-27/card`)

```text
Create one photorealistic, cinematic web banner at the largest available landscape size, ideally 1536 × 1024 or wider. Use deep near-black shadows that blend with a #0b0b0d page, hot pink (#fc2088) and magenta as the primary accent lighting, and touches of warm white. Keep the left third calmer and darker for an app text overlay. Keep the main subject near the center so it survives centered 16:9 and 4:3 crops. Absolutely no text, letters, numbers, signage, written banners, logos, trademarks, brand marks, or watermarks anywhere. Show people only as small backlit silhouettes or from behind, with no recognizable faces, identifiable people, real artists, or celebrities.

An outdoor film screening at night on Haeundae Beach in Busan, Korea. A large cinema screen stands on the sand near the center, glowing with soft abstract warm light only, with no words or figures on the screen. Small audience silhouettes are seen from behind, sitting on the sand and in low beach chairs. Gentle waves reach the shoreline, the sea is dark, and distant high-rise lights trace the curve of the bay. Add a faint magenta-pink sky glow or rim light. The mood is calm, cinematic, and festive.
```

### 검수 (2026-12-07, 눈으로 확인)

- 두 이미지 모두 글자 · 로고 · 워터마크 없음. 사람은 실루엣 · 뒷모습, 무대 위 연주자는 작은 그림자.
- BIFF 이미지의 바닷가 고층 건물 · 곶은 해운대를 닮은 가상 풍경(실제 건물 아님).
