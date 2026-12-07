import { ButtonLink } from "@bustar/ui";
import { ExternalLink } from "lucide-react";
import { Section } from "./Demo";

export function Frame({
  src,
  title,
  width,
  height,
  scale,
}: {
  src: string;
  title: string;
  width: number;
  height: number;
  scale: number;
}) {
  return (
    <div
      className="overflow-hidden rounded-lg border border-line-strong bg-bg"
      style={{ width: width * scale, height: height * scale }}
    >
      <iframe
        title={title}
        src={src}
        loading="lazy"
        className="origin-top-left border-0"
        style={{ width, height, transform: `scale(${scale})` }}
      />
    </div>
  );
}

function MobileSet({
  id,
  title,
  note,
  frames,
}: {
  id: string;
  title: string;
  note: string;
  frames: { src: string; title: string; small?: boolean }[];
}) {
  return (
    <article id={id} className="scroll-mt-20">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="m-0 text-h3 font-bold text-fg">{title}</h3>
          <p className="m-0 text-xs text-fg-muted">{note}</p>
        </div>
        <ButtonLink href={frames[0]?.src ?? "#"} external size="sm" iconEnd={<ExternalLink />}>
          전체 화면으로 열기
        </ButtonLink>
      </div>
      <div className="flex flex-wrap items-start gap-6">
        {frames.map((f) => (
          <div key={f.src} className="flex flex-col gap-1.5">
            <Frame
              src={f.src}
              title={f.title}
              width={f.small ? 360 : 390}
              height={f.small ? 740 : 844}
              scale={1}
            />
            <p className="m-0 max-w-96 text-xs text-fg-muted">{f.title}</p>
          </div>
        ))}
      </div>
    </article>
  );
}

export function Screens() {
  return (
    <Section
      id="screens"
      title="화면 조합 예"
      lead="design.md 12.2 · 12.4 · 12.6~12.15 의 화면 명세를 라이브러리 컴포넌트로 조립한 예시. 수치는 docs/concept.md · api.md 의 가상 값, 주소 · 서명은 모양만 맞춘 가짜(DEMo…). 투자자 앱에는 STAR Score 가 없다(D-25)."
    >
      <MobileSet
        id="screen-investor-brf"
        title="투자자 앱 · BRF-27 종목 페이지 (덱 v7 · 12.2)"
        note="위험 먼저(관객 손실 시작 42.8% 미만 · 손익분기 65.1% · 금융사 후순위 8.3억) → 두 층 → 판매율 위험 막대 → 공시 일정 · 지난 축제 · 하단 청약하기 · 1만 원부터"
        frames={[
          { src: "?screen=investor-brf", title: "공시 뒤 · 이미지 · 390" },
          { src: "?screen=investor-brf", title: "공시 뒤 · 360", small: true },
          { src: "?screen=investor-brf&risk=pending", title: "승인 전(D-24) · 390" },
          {
            src: "?screen=investor-brf&image=off",
            title: "이미지 못 불러옴 → 자리 표시 · 360",
            small: true,
          },
        ]}
      />
      <article id="screen-console-structure" className="scroll-mt-20">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="m-0 text-h3 font-bold text-fg">콘솔 · ② 구조 설계 (덱 v7 · 12.17)</h3>
            <p className="m-0 text-xs text-fg-muted">
              데스크톱 1440 × 900 축소 · 두 층 · 트랜치 · 워터폴 · 위험 구간 · 발행 게이트 · 민감도
            </p>
          </div>
          <ButtonLink
            href="?screen=console-structure"
            external
            size="sm"
            iconEnd={<ExternalLink />}
          >
            전체 화면으로 열기
          </ButtonLink>
        </div>
        <Frame
          src="?screen=console-structure"
          title="콘솔 구조 설계 — 1440 폭"
          width={1440}
          height={900}
          scale={0.6}
        />
      </article>
      <article id="screen-investor" className="scroll-mt-20">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="m-0 text-h3 font-bold text-fg">투자자 앱 · WAVE-27 종목 페이지</h3>
            <p className="m-0 text-xs text-fg-muted">
              모바일 390 × 844 · 360 × 740 · 승인 전(D-24 — 위험 숫자 대신 "증권신고서와 함께 공시")
            </p>
          </div>
          <ButtonLink href="?screen=investor" external size="sm" iconEnd={<ExternalLink />}>
            전체 화면으로 열기
          </ButtonLink>
        </div>
        <div className="flex flex-wrap items-start gap-6">
          <Frame
            src="?screen=investor"
            title="투자자 앱 WAVE-27 — 390 폭"
            width={390}
            height={844}
            scale={1}
          />
          <Frame
            src="?screen=investor"
            title="투자자 앱 WAVE-27 — 360 폭"
            width={360}
            height={740}
            scale={1}
          />
          <Frame
            src="?screen=investor&risk=pending"
            title="투자자 앱 WAVE-27 승인 전 — 390 폭"
            width={390}
            height={844}
            scale={1}
          />
        </div>
      </article>
      <article id="screen-console-trust" className="scroll-mt-20">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="m-0 text-h3 font-bold text-fg">
              콘솔 · TRUST 신탁 — 신탁 계좌 · 사업비 인출 · 정산 확정 (D-49 · 12.19)
            </h3>
            <p className="m-0 text-xs text-fg-muted">
              데스크톱 1440 × 900 축소 · 머리 자금 흐름 띠 · 신탁(모의) · 발행인 요청 → 신탁 승인 ·
              금융사 A 확인(모의) · 백오피스 로그인 역할 카드(12.8)
            </p>
          </div>
          <ButtonLink href="?screen=console-trust" external size="sm" iconEnd={<ExternalLink />}>
            전체 화면으로 열기
          </ButtonLink>
        </div>
        <div className="flex flex-col gap-6 overflow-x-auto">
          <Frame
            src="?screen=console-trust&view=drawdown"
            title="사업비 인출 — 신탁 로그인(M2 승인 대기) · 1440 폭"
            width={1440}
            height={900}
            scale={0.62}
          />
          <Frame
            src="?screen=console-trust&view=ledger"
            title="신탁 계좌(모의) 원장 — 청산 뒤 · 1440 폭"
            width={1440}
            height={900}
            scale={0.62}
          />
          <Frame
            src="?screen=console-trust&view=settlement&role=issuer"
            title="정산 확정 — 발행인(SPC) 로그인(요청 뒤) · 1440 폭"
            width={1440}
            height={900}
            scale={0.62}
          />
          <Frame
            src="?screen=console-login"
            title="백오피스 로그인 — 역할 카드 · 1440 폭"
            width={1440}
            height={900}
            scale={0.62}
          />
        </div>
      </article>
      <MobileSet
        id="screen-start"
        title="투자자 앱 · 앱 시작 — 스플래시 → 로그인 (12.15)"
        note="최소 0.8초 · 준비되면 200ms 페이드 → 로그인(시작 경로 — 뒤로 단추 없음) · 서버에 못 닿으면 다시 시도"
        frames={[
          { src: "?screen=splash&state=boot", title: "시작 → 로그인 · 390" },
          { src: "?screen=splash&state=loading", title: "불러오는 중 · 360", small: true },
          { src: "?screen=splash&state=error", title: "서버에 못 닿음 · 390" },
        ]}
      />
      <MobileSet
        id="screen-login"
        title="투자자 앱 · 로그인 · 첫 지갑 만들기 (12.8)"
        note="스플래시와 같은 뼈대 · Google 단추(GIS 가 그림 — 갤러리는 자리만) + 데모 계정 시트 · 자세히 시트 · 고지 두 줄(D-49), 첫 로그인 지갑 만들기"
        frames={[
          { src: "?screen=investor-login", title: "로그인 — Google 설정 있음 · 390" },
          {
            src: "?screen=investor-login&google=off",
            title: "로그인 — google.enabled: false · 360",
            small: true,
          },
          { src: "?screen=investor-login&sheet=demo", title: "데모 계정 시트 · 390" },
          { src: "?screen=investor-login&sheet=about", title: "자세히 시트 · 360", small: true },
          { src: "?screen=investor-onboard&state=creating", title: "지갑을 만들고 있습니다 · 390" },
          {
            src: "?screen=investor-onboard&state=ready",
            title: "내 지갑이 생겼습니다 · 360",
            small: true,
          },
          { src: "?screen=investor-onboard&state=limited", title: "상한 초과 — 다시 시도 · 390" },
        ]}
      />
      <MobileSet
        id="screen-subscribe"
        title="투자자 앱 · KYC · 청약 → 접수 → 배정 (12.9 · 12.11)"
        note="데모 KYC 신청 · 대기, 청약 시트(원금 비보장 확인), 청약 접수, 배정 결과(안분 · 환급 · 토큰 받기)"
        frames={[
          { src: "?screen=investor-wallet&kyc=none", title: "KYC 전 — 신청 · 390" },
          { src: "?screen=investor-wallet&kyc=pending", title: "KYC 확인 대기 · 360", small: true },
          { src: "?screen=investor&sheet=form", title: "청약 시트 · 390" },
          { src: "?screen=investor&sheet=applied", title: "청약 접수 · 360", small: true },
          {
            src: "?screen=investor-portfolio&tab=subs&step=allocated",
            title: "내 투자 — 배정 결과 · 390",
          },
        ]}
      />
      <MobileSet
        id="screen-portfolio"
        title="투자자 앱 · 내 투자 — 계좌 요약 · 보유 손익 (12.11 · D-35)"
        note="첫 화면에 총 자산 · 총 손익 · 총 수익률 + 고지(같은 카드 · 같은 굵기) + 보유 종목 첫 줄. 손익색 빨강 = 이익 · 파랑 = 손실"
        frames={[
          { src: "?screen=investor-portfolio", title: "이익(판매율 85%) · 390" },
          {
            src: "?screen=investor-portfolio&pnl=loss",
            title: "손실(판매율 30%) · 360",
            small: true,
          },
          { src: "?screen=investor-portfolio&step=applied", title: "배정 전(청약 중) · 390" },
        ]}
      />
      <MobileSet
        id="screen-wallet"
        title="투자자 앱 · 내 지갑 · 보내기 (12.10)"
        note="수탁형 지갑 · 체인 계정 상태 · 받은 분배(vKRW) · 보내기 → Hook 거부 · 동결 거부 · 성공"
        frames={[
          { src: "?screen=investor-wallet", title: "내 지갑 · 390" },
          { src: "?screen=investor-wallet", title: "내 지갑 · 360", small: true },
          { src: "?screen=investor-wallet&sheet=form", title: "보내기 시트 · 390" },
          { src: "?screen=investor-wallet&sheet=rejected", title: "Transfer Hook 거부 · 390" },
          {
            src: "?screen=investor-wallet&sheet=frozen",
            title: "KYC 전 — 계정 잠김 · 360",
            small: true,
          },
        ]}
      />
      <MobileSet
        id="screen-booking"
        title="투자자 앱 · 예매 · 공유 링크 (12.12 · 12.13)"
        note="가상 예매처 · 모의 연동, 공유 링크 경유 예매(청약 보상 없음)"
        frames={[
          { src: "?screen=investor-booking", title: "예매 · 390" },
          { src: "?screen=investor-booking&done=1", title: "가상 예매 완료 · 360", small: true },
          { src: "?screen=investor-portfolio&tab=hold", title: "내 투자 — 보유 · 공유 링크 · 390" },
        ]}
      />
      <MobileSet
        id="screen-notify"
        title="투자자 앱 · 알림(실시간) — 알림 화면 · 도착 토스트 (12.16)"
        note="열면 모두 읽음(이번에 새것은 떠날 때까지 표시) · 날짜 묶음 · 누르면 link · 도착 토스트는 머리말 아래 — 하단 고정 줄 · 원금 비보장을 가리지 않는다"
        frames={[
          { src: "?screen=investor-notifications", title: "알림 화면 · 390" },
          {
            src: "?screen=investor-notifications&state=empty",
            title: "빈 상태 · 360",
            small: true,
          },
          { src: "?screen=investor-notifications&state=loading", title: "불러오는 중 · 390" },
          {
            src: "?screen=investor-notifications&state=error",
            title: "불러오지 못함 · 360",
            small: true,
          },
          { src: "?screen=investor-arrival&on=wallet", title: "도착 토스트 — 내 지갑 · 390" },
          {
            src: "?screen=investor-arrival&on=event",
            title: "도착 토스트 — 종목 페이지(하단 고정 줄) · 360",
            small: true,
          },
        ]}
      />
      <article id="screen-console-kyc" className="scroll-mt-20">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="m-0 text-h3 font-bold text-fg">
              운영 콘솔 · KYC 대기 · 승인/철회 + 청약 · 배정 Maker/Checker (12.14)
            </h3>
            <p className="m-0 text-xs text-fg-muted">데스크톱 1440 × 900 (여기서는 축소)</p>
          </div>
          <ButtonLink href="?screen=console-kyc" external size="sm" iconEnd={<ExternalLink />}>
            전체 화면으로 열기
          </ButtonLink>
        </div>
        <div className="flex flex-col gap-6 overflow-x-auto">
          <Frame
            src="?screen=console-kyc"
            title="콘솔 KYC 대기 — 1440 폭"
            width={1440}
            height={900}
            scale={0.62}
          />
          <Frame
            src="?screen=console-allocation"
            title="콘솔 청약 · 배정 — 1440 폭"
            width={1440}
            height={900}
            scale={0.62}
          />
        </div>
      </article>
      <article id="screen-console" className="scroll-mt-20">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="m-0 text-h3 font-bold text-fg">발행 콘솔 · ① STAR Score 72점</h3>
            <p className="m-0 text-xs text-fg-muted">데스크톱 1440 × 900 (여기서는 축소)</p>
          </div>
          <ButtonLink href="?screen=console" external size="sm" iconEnd={<ExternalLink />}>
            전체 화면으로 열기
          </ButtonLink>
        </div>
        <div className="overflow-x-auto">
          <Frame
            src="?screen=console"
            title="발행 콘솔 STAR Score — 1440 폭"
            width={1440}
            height={900}
            scale={0.62}
          />
        </div>
      </article>
      <article id="screen-settle" className="scroll-mt-20">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="m-0 text-h3 font-bold text-fg">
              운영 콘솔 · S8 판매율 공시 + S9 정산 · 분배 · 소각
            </h3>
            <p className="m-0 text-xs text-fg-muted">
              데스크톱 1440 × 900 (여기서는 축소) · design.md 12.6 · 12.7
            </p>
          </div>
          <ButtonLink href="?screen=settle" external size="sm" iconEnd={<ExternalLink />}>
            전체 화면으로 열기
          </ButtonLink>
        </div>
        <div className="overflow-x-auto">
          <Frame
            src="?screen=settle"
            title="운영 콘솔 S8 · S9 — 1440 폭"
            width={1440}
            height={900}
            scale={0.62}
          />
        </div>
      </article>
    </Section>
  );
}
