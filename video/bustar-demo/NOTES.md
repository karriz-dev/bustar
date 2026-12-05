# 이 PC 에서 영상 만드는 법 — bustar-demo 작업 메모

2026-12-05 견본(`out/pilot.mp4`)을 만들며 확인한 것. 다음 녹화 · 렌더는 이 순서를 그대로 쓴다.
비밀번호 · 토큰 · 키는 여기에 적지 않는다.

## 도구 (12-05 점검)

- `HYPERFRAMES_NO_TELEMETRY=1 npx hyperframes doctor` → ok. HyperFrames **0.10.15**(프로젝트 `pilot/package.json` 이 이 판으로 고정), Node 24.20, FFmpeg/FFprobe 8.0.1, Chrome Headless Shell **158.0.8127.88**(`~/.cache/hyperframes/chrome/`).
  - 처음 doctor 때 Chrome 이 없다고 나와 `npx hyperframes browser path` 를 돌렸더니 이 Chrome(약 283 MB)을 내려받았다. 정의 파일이 말한 "이미 있는 Chrome" 은 이 판이 아니었다.
  - whisper-cpp · Kokoro · MusicGen 은 없음(선택 항목, 쓰지 않음).
- `fc-match "Pretendard:lang=ko"` → `Pretendard-Regular.otf`. 구성에는 설치 글꼴 대신 파일을 넣는다: `frontend/node_modules/pretendard/dist/web/variable/woff2/PretendardVariable.woff2` → `pilot/assets/fonts/`(OFL, 라이선스 파일 함께 복사).
- Playwright: 새로 설치하지 않고 `/workspace/stp/mint/admin` 의 Playwright 1.64(Chromium 1248)를 `createRequire("/workspace/stp/mint/admin/package.json")` 로 빌려 쓴다.
- `npx hyperframes init <dir> --skip-skills --non-interactive --resolution landscape` 로 뼈대. `add <이름>` 은 `compositions/components/` 에 소스를 내려 받는다(견본은 `outline-draw` 를 장면에 합쳐 씀).

## 녹화 (tools/rec-pilot.mjs 가 견본)

- **로그인**: 비밀번호는 환경변수로만 넘긴다. api.md 에서 뽑아 화면에 안 찍히게:
  `export BUSTAR_DEMO_PW=$(grep -o 'bustar-demo-[0-9]\{4\}' docs/api.md | head -1)` → 스크립트가 `POST /api/v1/auth/login` 으로 토큰을 받아 `sessionStorage["bustar-admin-session"] = {state:{token,user,expiresAt},version:2}` 로 넣는다(addInitScript). 로그인 화면을 거치지 않으므로 비밀번호 입력이 녹화에 남지 않는다. 로그인 화면을 찍어야 하면 비밀번호 칸을 가린다(화면이 공통 비밀번호를 미리 채워 둔다).
- **쓰기 막기**: `ctx.route("**/*")` 에서 GET/HEAD/OPTIONS 만 통과, 허용 목록(예: `POST /events/{id}/score/reinforce` — 저장 안 하는 비교 계산, api.md §4.10 · backend `events.go`)만 열고 나머지는 abort + 기록. 녹화 앞뒤로 `GET /events/{id}` 를 비교해 `dataUnchanged` 를 남긴다(견본: 같음). `/cdn-cgi/rum`(Cloudflare 측정)은 막혀도 화면에 영향 없음.
- **화면 방송**: CDP `Page.startScreencast`(jpeg q92, 1920×1080 · deviceScaleFactor 2 → 3840×2160 프레임). 프레임은 화면이 바뀔 때만 온다. `frame.metadata.timestamp` 는 벽시계 초.
- **30fps 로 굽기**: ffconcat 의 `duration` 방식은 길이가 늘어났다(10.6초 녹화가 14.6초). 대신 출력 프레임 k(시각 k/30)마다 그때까지 들어온 마지막 방송 프레임을 심볼릭 링크로 번호 붙여 `ffmpeg -framerate 30 -i seq/%06d.jpg` → 길이가 정확히 N/30. 인코딩: `scale=2560:1440:flags=lanczos,format=yuv420p`, libx264 CRF 16, `-g 30`, faststart. 확대를 많이 쓸 장면은 3840×2160 으로 구울 것(견본은 ×2 확대에서 2560 원본을 1.33배 늘림 — 읽히지만 약간 무름).
- **조작 기록**: `events.json` 에 cursor · move-start/end · click · scroll-start/end · result-visible · end 를 방송 시작 기준 초로 남긴다. 헤드리스 녹화에는 커서가 안 찍히므로 구성이 이 기록으로 커서 · 클릭 고리를 그린다. 견본의 첫 프레임 차이는 0.001초.
- **조작 방식**: 목표 요소의 `boundingBox()` 가운데로 `page.mouse.move(x, y, {steps: 24})` → 250ms 쉬고 click. 스크롤은 본문 `main` 을 `scrollTo({behavior: "smooth"})`(약 1.1초).
- **조심**: 백오피스 · 투자자 앱은 Vite 개발 서버다. 다른 에이전트가 파일을 고치면 페이지가 다시 불러와진다(조사 중 `Execution context was destroyed` 를 겪음). 녹화 스크립트는 `framenavigated` 로 다시 불러옴을 세고(견본 0회), 본 녹화 시간대에는 배포 · 수정을 멈춰 달라고 미리 알린다.
- **견본 화면 사실**: WAVE-27 은 이미 구조 확정(입력 v2, 78점)이라, 보강 토글 둘(우천 보험 · 협찬 선입금)을 끄면 "합계 78 → 72 (−6) · 조건부추진"(현금흐름 10 → 6, 신용보강 17 → 15). 첫 토글을 끄면 위쪽 "구조 설계 확정됨" 상자가 사라져 패널이 약 84px 올라간다. 이때 다이얼 아래 글이 "보강 전 78점" 으로 보여 헷갈린다(fe 에 전달). "AI 근거 만들기" · "구조 설계 확정" 은 누르지 않는다(AI 는 하루 상한이 없음).
- **Solana 탐색기**: 12-05 헤드리스 Chromium 으로 `explorer.solana.com/address/<mint>?cluster=devnet` 이 열렸다(응답 200, 약 12초 기다림, 공급량 · 확장 · 실패한 Transfer Checked 가 보임). 정의 파일의 "봇 차단으로 안 열림" 은 지금은 맞지 않는다 — 본 녹화 직전에 다시 확인.

## 구성 (pilot/index.html 이 견본)

- 배치: 검정 바탕 1920×1080. 녹화 틀 `left 208 · top 76 · 1504×846`(원 화면의 0.7833배, 모서리 12px, 테두리 `--line`). 위 왼쪽에 꼬리표 칩(28px), 아래 띠에 자막 한 줄 42px(글자 아래 끝이 화면 바닥에서 약 80px).
- 녹화 안의 것(커서 · 클릭 고리 · 강조 상자)은 `#cam`(1920×1080, `transform-origin: 0 0`) 안에 **원 화면 좌표 그대로** 두고, `#cam` 을 GSAP 로 `scale` · `x` · `y` 만 움직인다. 확대: `scale = 0.7833 × Z`, `x = 752 − CX × scale`, `y = 423 − CY × scale`(CX, CY 는 원 화면 좌표의 중심). `#cam` 에 `data-layout-allow-overflow`.
- 조작 기록 시각 + 녹화 시작 시각(견본 2.0초) = 구성 시각. 커서 이동은 `power1.inOut`, 클릭 때 커서 0.85배로 0.08초, 고리는 지름 64px · 4px 핑크 테두리가 0.3 → 1배로 커지며 0.5초에 사라짐.
- 강조 상자: registry `outline-draw` 의 conic 테두리를 장면에 합쳤다(`@property --od-progress` 를 0 → 100, 0.8초). 상자는 확대가 멈춘 뒤 그려지고 확대가 풀리기 전에 사라진다(견본: 10.45 → 12.45초, 확대 풀림 12.55초).
- 글꼴 `@font-face` Pretendard(variable, weight 45–920). 브랜드: lucide Star(핑크 채움) + 기울인 굵은 "BUSTAR". 색은 design.md 토큰만.
- `npx hyperframes check --json` 결과: 오류 0. 경고 `nested_structure_needs_subcomposition`(표지 · 꼬리표 · 자막 · 끝 카드가 루트 안에 중첩) — 본편은 장면마다 `compositions/<장면>.html` 로 나눈다. `first_frame_empty`(0초가 빈 화면) 경고가 났었다 — 첫 프레임이 썸네일이므로 0초에 무언가 보이게. 본편 첫 프레임은 로고만이 아니라 실제 화면으로.
- 점검: `npx hyperframes snapshot --at <초,...>` 로 PNG 를 보고(`.hyperframes/artifacts/snapshots/`), 렌더 뒤 `ffmpeg -ss <t> -i out/x.mp4 -frames:v 1` 로 장면 경계 · 확대 시작/끝 · 상자 사라진 뒤 프레임을 직접 본다. contact sheet 의 작은 칸은 배율이 달라 보일 수 있으니 의심되면 한 장씩.

## 소리

- 내레이션 파일은 `narration/`(원본) → 손질본을 `pilot/assets/audio/` 로.
- 손질: ffmpeg `loudnorm` 2회(측정 → `measured_*` 값 넣어 `linear=true`), 목표 -16 LUFS · -1.5 dBTP, 48 kHz 모노 wav. 측정값은 셸 변수 하나로 묶지 말고 숫자를 그대로 넣는다(묶었다가 파싱 오류).
- **모노 파일이 스테레오로 섞이면 +3 LU** 로 잰다(견본: -16.4 모노 → 렌더 -13.0). 그래서 `<audio data-volume="0.708">`(-3 dB) → 렌더 결과 **-16.0 LUFS · -4.5 dBTP**.
- 자리 확인: `ffmpeg -af silencedetect=noise=-45dB:d=0.4` 로 소리 시작 · 끝(견본 5.02 → 12.34초)이 구성의 `data-start` 와 맞는지 본다.
- 배치 요령: ElevenLabs 결과의 낱말 시각(`words[].start`)으로 "숫자를 말하는 낱말"이 화면에 그 숫자가 뜬 뒤에 오게 시작 시각을 잡는다(견본: "78점에서"가 결과 표시 0.1초 뒤).
- 배경음 · 효과음은 견본에 없음(작업 지시).

## ElevenLabs (커넥터)

1. `creative_get_model_guide` 로 모델의 한국어 지원 확인 — `eleven_v4` 사용.
2. `creative_list_voices(languages:["ko"])` 에서 고른다(기억으로 id 를 쓰지 않음). 고른 목소리: **JaeGyu – Calm and Trustworthy** `gKJdDVRmX8dROO8aA5I8`. 후보: Jian – Calm Korean Narrator `KNy9usSxeZXzNA3l10Jy`, Jun – Clear Korean Lecturer `4p6UA7mnodF5q7JFFrnW`.
3. `creative_create_flow` 로 흐름 하나 — **"BUSTAR 시연 영상 (bustar-demo)" `da9jrRw9X5RZcFqyHGJA`**. 본편도 이 흐름에 넣는다.
4. `creative_generate_speech(..., estimate_only: true)` 로 값만 본다(과금 없음). 그다음 같은 인자로 **한 번만** 부른다. `generations_count` 는 기본(2벌)으로 둔다. 다시 시도하려고 같은 호출을 반복하지 않는다(그때마다 과금).
5. `creative_get_flow_run_status(flow_id, session_ids)` 를 `poll_after_seconds` 간격으로 `all_completed` 까지. 결과의 `media[].url` 을 `curl` 로 `narration/` 에 받는다(URL 은 서명이 붙은 임시 주소 — 파일에 적지 않음).
6. 견본 비용: 한국어 45자 한 문장 = 2벌 × 51 크레딧 = **102 크레딧**, 각 7.44초. 본편 2:45 에 내레이션 약 100초면 대략 1,300~1,500 크레딧(2벌 기준)으로 어림. 남은 크레딧은 `account_get_usage` 가 권한 부족(scope)으로 실패해 모른다 — 사용자가 커넥터를 다시 연결해 권한을 넓혀야 보인다.
7. 두 벌 중 고른 것: take1(트루 피크가 낮음, 길이 같음). 실존 인물 목소리 흉내 · 복제는 하지 않는다.

## 렌더 · 사본

- `cd pilot && HYPERFRAMES_NO_TELEMETRY=1 npx hyperframes render --quality delivery --fps 30 --video-frame-format png -o ../out/<이름>.mp4` (`--docker` 쓰지 않음). 견본 19.5초가 약 16~19초에 끝남(소프트웨어 GPU 경로).
- 렌더 뒤: `ffprobe` 로 길이가 루트 `data-duration` 과 같은지, 소리 스트림(AAC 48 kHz 2ch)이 있는지, `loudnorm` 요약으로 음량.
- NAS: `/mnt/nas/bustar/video/bustar-demo/` (12-05 에 `video/` 와 이 폴더를 새로 만듦). `timeout` 을 걸고 `cp`, `sha256sum` 비교. 기존 파일 권한은 건드리지 않는다.
- 저장소에 안 올라가는 자리: `assets/` · `out/` · `rec/` · `narration/` · `.hyperframes/`(루트 .gitignore). `pilot/compositions/` · `pilot/index.html` · `tools/` · 이 글들만 올라간다.
