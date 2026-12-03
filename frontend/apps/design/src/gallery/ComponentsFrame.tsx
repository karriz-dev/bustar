import {
  AppHeader,
  BottomNav,
  Button,
  EventCard,
  EventCover,
  FlagBadge,
  IconButton,
  SceneBadge,
  Sidebar,
  Wordmark,
} from "@bustar/ui";
import { Bell, Home, PieChart, Share2, Ticket, Wallet } from "lucide-react";
import { useState } from "react";
import { Demo, Label, Section } from "./Demo";

export function ComponentsFrame() {
  const [nav, setNav] = useState("home");
  const [side, setSide] = useState("score");
  return (
    <Section
      id="c-frame"
      title="컴포넌트 · 틀"
      lead="design.md 7.5 · 11. 머리말 · 하단 탭 · 사이드바 · 행사 카드."
    >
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
