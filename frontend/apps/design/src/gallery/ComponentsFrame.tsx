import {
  AppHeader,
  AppLink,
  BottomNav,
  Button,
  ButtonLink,
  EventCard,
  EventCover,
  FlagBadge,
  IconButton,
  type LinkComponentProps,
  SceneBadge,
  Sidebar,
  UIProvider,
  Wordmark,
} from "@bustar/ui";
import { Bell, ExternalLink, Home, PieChart, RotateCw, Share2, Ticket, Wallet } from "lucide-react";
import { createContext, useContext, useState } from "react";
import { Demo, Label, Section } from "./Demo";
import { Frame } from "./Screens";

/** 갤러리용 가짜 라우터 — 문서를 새로 받지 않고 받은 주소만 적는다(앱에서는 react-router 의 Link) */
const DemoNavigate = createContext<(to: string) => void>(() => {});

function DemoRouterLink({ href, ref, onClick, ...rest }: LinkComponentProps) {
  const navigate = useContext(DemoNavigate);
  return (
    <a
      ref={ref}
      href={href}
      {...rest}
      onClick={(e) => {
        onClick?.(e);
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault();
        navigate(href);
      }}
    />
  );
}

function LinkInjectionDemo() {
  const [path, setPath] = useState("/");
  const [tab, setTab] = useState("home");
  return (
    <DemoNavigate value={setPath}>
      <UIProvider linkComponent={DemoRouterLink}>
        <div className="flex flex-col gap-4">
          <p className="m-0 text-sm text-fg-body" aria-live="polite">
            라우터가 받은 주소: <code className="font-mono text-fg">{path}</code>{" "}
            <span className="text-xs text-fg-muted">(문서를 새로 받지 않았다)</span>
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <ButtonLink href="/events/WAVE-27" variant="primary" size="sm">
              종목 보기
            </ButtonLink>
            <AppLink href="/disclosures" className="text-sm font-semibold text-fg underline">
              공시 목록
            </AppLink>
            <ButtonLink
              href="https://example.com/booking"
              external
              size="sm"
              iconEnd={<ExternalLink />}
            >
              예매처로 가기
            </ButtonLink>
            <span className="text-xs text-fg-muted">← external 은 늘 새 창(주입과 무관)</span>
          </div>
          <div className="max-w-app overflow-hidden rounded-md border border-line">
            <BottomNav
              position="static"
              value={tab}
              onNavigate={setTab}
              items={[
                { id: "home", label: "홈", icon: <Home />, href: "/" },
                { id: "invest", label: "내 투자", icon: <PieChart />, href: "/portfolio" },
                { id: "tickets", label: "예매", icon: <Ticket />, href: "/tickets" },
                { id: "wallet", label: "내 지갑", icon: <Wallet />, href: "/wallet" },
              ]}
            />
          </div>
        </div>
      </UIProvider>
    </DemoNavigate>
  );
}

/** SplashScreen 세 상태 — 화면 전체(fixed · 100dvh) 컴포넌트라 iframe 안에서 연다(?screen=splash) */
function SplashFrames() {
  const [replay, setReplay] = useState(0);
  const frames = [
    { src: "?screen=splash&state=loading", label: 'loading — 3초가 넘으면 "불러오는 중" 글자' },
    { src: "?screen=splash&state=error", label: "error — 다시 시도 → 불러오는 중 → 걷힘" },
    {
      src: "?screen=splash&state=boot",
      label: "leaving — 1.2초 뒤 200ms 페이드 → 로그인(시작 경로)",
    },
  ];
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          variant="secondary"
          iconStart={<RotateCw />}
          onClick={() => setReplay((n) => n + 1)}
        >
          처음부터 다시 보기
        </Button>
        <ButtonLink href="?screen=splash" external size="sm" iconEnd={<ExternalLink />}>
          전체 화면으로 열기
        </ButtonLink>
      </div>
      <div className="flex flex-wrap items-start gap-4">
        {frames.map((f) => (
          <div key={`${f.src}-${replay}`} className="flex flex-col gap-1.5">
            <Frame
              src={f.src}
              title={`SplashScreen ${f.label}`}
              width={360}
              height={740}
              scale={0.72}
            />
            <p className="m-0 max-w-64 text-xs text-fg-muted">{f.label}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ComponentsFrame() {
  const [nav, setNav] = useState("home");
  const [side, setSide] = useState("score");
  return (
    <Section
      id="c-frame"
      title="컴포넌트 · 틀"
      lead="design.md 7.5 · 11. 머리말 · 스플래시 · 하단 탭 · 사이드바 · 행사 카드."
    >
      <Demo
        id="c-link"
        title="UIProvider · AppLink (라우터 링크 주입)"
        note="ButtonLink · BottomNav · Sidebar · EventCard · AppLink 의 안쪽 링크가 주입한 컴포넌트로 — SPA 이동"
        code={`// 앱 뿌리에 한 번 (react-router)
import { Link } from "react-router";
import { UIProvider, type LinkComponentProps } from "@bustar/ui";

function RouterLink({ href, ref, ...rest }: LinkComponentProps) {
  return <Link ref={ref} to={href} {...rest} />;
}

<UIProvider linkComponent={RouterLink}>
  <App />
</UIProvider>

// 평범한 <a> 로 남는 것: external(새 창) · https: · mailto: · // · #앵커 · download`}
      >
        <LinkInjectionDemo />
      </Demo>

      <Demo
        id="c-header"
        title="AppHeader"
        code={`<AppHeader brand actions={<IconButton label="알림" icon={<Bell />} />} />
<AppHeader title="WAVE-27" onBack={back} actions={<IconButton label="공유" icon={<Share2 />} />} />
<AppHeader variant="console" title="① STAR Score" subtitle="WAVE-27 · …" actions={…} />`}
      >
        <div className="flex flex-col gap-4">
          <div className="max-w-app overflow-hidden rounded-md border border-line">
            <AppHeader brand sticky={false} actions={<IconButton label="알림" icon={<Bell />} />} />
          </div>
          <div className="max-w-app overflow-hidden rounded-md border border-line">
            <AppHeader
              title="WAVE-27"
              sticky={false}
              onBack={() => {}}
              actions={<IconButton label="공유" icon={<Share2 />} />}
            />
          </div>
          <div className="overflow-hidden rounded-md border border-line">
            <AppHeader
              variant="console"
              sticky={false}
              title="① STAR Score"
              subtitle="WAVE-27 · 광안리 썸머 웨이브 페스티벌 2027"
              actions={
                <>
                  <FlagBadge kind="virtual" />
                  <Button size="sm">구조 설계로</Button>
                </>
              }
            />
          </div>
        </div>
      </Demo>

      <Demo
        id="c-splash"
        title="SplashScreen — 앱 시작"
        note="투자자 앱만 · 12.15 · 워드마크 · 한 줄 · 고지(지울 수 없음) · 움직임 줄이기면 막대 대신 글자"
        wide
        code={`import { SplashScreen, SPLASH_MIN_MS, SPLASH_FADE_MS } from "@bustar/ui";

// 앱이 세션 · 서버를 확인하는 동안. 최소 0.8초, 준비되면 leaving → 200ms 뒤 뗀다
<SplashScreen />                                   // loading — role="status" "BUSTAR 불러오는 중"
<SplashScreen state="error" onRetry={retry} />     // role="alert" + [다시 시도]
<SplashScreen state="error" message="인터넷 연결이 끊겼습니다. 연결을 확인하고 다시 시도해 주세요." onRetry={retry} />
<SplashScreen leaving />                           // 페이드(움직임 줄이기면 바로) · inert
<SplashScreen notice="화면 예시 · 가상 데이터 · 모의 연동 · 원금 비보장" />  // 비우면 기본 문구`}
      >
        <SplashFrames />
      </Demo>

      <Demo
        id="c-bottomnav"
        title="BottomNav"
        note="3~5개 · 아이콘 + 글자 · 종목 페이지에서는 숨김"
        code={`<BottomNav value={tab} onNavigate={setTab} items={[
  { id: "home", label: "홈", icon: <Home /> },
  { id: "invest", label: "내 투자", icon: <PieChart /> },
  { id: "tickets", label: "예매", icon: <Ticket /> },
  { id: "wallet", label: "내 지갑", icon: <Wallet />, badge: 1 },
]} />`}
      >
        <div className="max-w-app overflow-hidden rounded-md border border-line">
          <BottomNav
            position="static"
            value={nav}
            onNavigate={setNav}
            items={[
              { id: "home", label: "홈", icon: <Home /> },
              { id: "invest", label: "내 투자", icon: <PieChart /> },
              { id: "tickets", label: "예매", icon: <Ticket /> },
              { id: "wallet", label: "내 지갑", icon: <Wallet />, badge: 1 },
            ]}
          />
        </div>
      </Demo>

      <Demo
        id="c-sidebar"
        title="Sidebar"
        note="단계 번호 · 끝남 · 잠김(이유)"
        code={`<Sidebar value={id} onNavigate={setId} groups={[
  { label: "ISSUE", items: [{ id: "register", label: "행사 등록", status: "done" },
                            { id: "score", label: "STAR Score", step: 1 }, …] },
  { label: "OPERATE", items: [{ id: "subscribe", label: "청약 · 배정", status: "locked",
                               lockedReason: "⑤ 승인 뒤에 열립니다" }, …] },
]} />`}
      >
        <div className="h-120 w-fit overflow-hidden rounded-md border border-line">
          <Sidebar
            value={side}
            onNavigate={setSide}
            header={<Wordmark size="sm" />}
            groups={[
              {
                label: "ISSUE",
                items: [
                  { id: "register", label: "행사 등록", status: "done" },
                  { id: "score", label: "STAR Score", step: 1 },
                  { id: "structure", label: "구조 설계", step: 2 },
                  { id: "filing", label: "증권신고서", step: 3 },
                  { id: "ad", label: "광고 심사", step: 4 },
                  { id: "approve", label: "승인 · 제출", step: 5 },
                ],
              },
              {
                label: "OPERATE",
                items: [
                  {
                    id: "subscribe",
                    label: "청약 · 배정",
                    status: "locked",
                    lockedReason: "⑤ 승인 뒤에 열립니다",
                  },
                  {
                    id: "settle",
                    label: "정산 · 분배",
                    status: "locked",
                    lockedReason: "⑤ 승인 뒤에 열립니다",
                  },
                ],
              },
            ]}
          />
        </div>
      </Demo>

      <Demo
        id="c-event"
        title="EventCover · EventCard"
        note="행사 이미지는 장면 무늬 + 이니셜 자리 표시(실제 사진 · 로고 금지)"
        code={`<EventCard scene="festival" place="광안리" initials="W27"
  title="광안리 썸머 웨이브 페스티벌 2027" phase="open" daysLeft={12}
  facts={[{ label: "모집", value: "4억 원" }, { label: "청산", value: "2027.09" }]}
  progress={{ label: "모집률", value: 62, valueLabel: "62%" }}
  actions={<><Button>청약하기</Button><Button variant="secondary">예매하기</Button></>} />`}
      >
        <div className="flex flex-col gap-4">
          <div>
            <Label>EventCover — FESTIVAL · STAGE · POP-UP</Label>
            <div className="grid gap-3 sm:grid-cols-3">
              <EventCover
                scene="festival"
                initials="W27"
                topLeft={<SceneBadge scene="festival" />}
              />
              <EventCover scene="stage" initials="IND" topLeft={<SceneBadge scene="stage" />} />
              <EventCover scene="popup" initials="YD" topLeft={<SceneBadge scene="popup" />} />
            </div>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            <EventCard
              scene="festival"
              place="광안리"
              initials="W27"
              title="썸머 웨이브 페스티벌 2027"
              phase="open"
              daysLeft={12}
              facts={[
                { label: "모집", value: "4억 원" },
                { label: "청산", value: "2027.09" },
              ]}
              progress={{ label: "모집률(가상)", value: 62, valueLabel: "62%" }}
              actions={
                <>
                  <Button>청약하기</Button>
                  <Button variant="secondary">예매하기</Button>
                </>
              }
            />
            <EventCard
              scene="popup"
              place="영도"
              initials="YD"
              title="영도 창고 로컬브랜드 팝업"
              phase="upcoming"
              facts={[
                { label: "모집", value: "5,000만 원" },
                { label: "기간", value: "3주" },
              ]}
            />
          </div>
        </div>
      </Demo>
    </Section>
  );
}
