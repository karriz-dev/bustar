import {
  BottomSheet,
  Button,
  Card,
  CardHeader,
  Checkbox,
  ConfirmDialog,
  EmptyState,
  Field,
  IconButton,
  Input,
  Select,
  Skeleton,
  Spinner,
  Table,
  TabPanel,
  Tabs,
  TBody,
  TD,
  Textarea,
  TH,
  THead,
  Toast,
  ToastViewport,
  Toggle,
  TR,
} from "@bustar/ui";
import { ArrowRight, Copy, FileText, Share2, Ticket } from "lucide-react";
import { useEffect, useState } from "react";
import { Demo, Label, Row, Section } from "./Demo";

/** 토스트 자리 — 그림(정적) + 실제로 띄워 보기(fixed) */
function ToastPlacementDemo() {
  const [live, setLive] = useState<"app" | "console" | null>(null);
  useEffect(() => {
    if (!live) return;
    const t = setTimeout(() => setLive(null), 3000);
    return () => clearTimeout(t);
  }, [live]);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-4">
        <div className="min-w-72 flex-1">
          <Label>console — 오른쪽 아래 · 최대 400px · 끝에서 24px</Label>
          <div
            aria-hidden
            className="relative flex h-56 overflow-hidden rounded-md border border-line"
          >
            <div className="w-1/5 shrink-0 border-r border-line bg-bg p-3">
              <Skeleton className="mb-2 h-3 w-3/4" />
              <Skeleton className="mb-2 h-3 w-2/3" />
              <Skeleton className="h-3 w-1/2" />
            </div>
            <div className="flex-1 bg-bg p-4">
              <Skeleton className="mb-3 h-4 w-1/3" />
              <Skeleton className="h-24 w-full rounded-md" />
            </div>
            {/* 축소 그림 — 실제는 max-w-toast(400px) · p-6 */}
            <div className="absolute right-0 bottom-0 flex w-3/5 flex-col gap-2 p-3">
              <Toast tone="success">배정을 확정했습니다</Toast>
            </div>
          </div>
        </div>
        <div>
          <Label>app — 아래 가운데 · 내용 폭</Label>
          <div
            aria-hidden
            className="relative h-56 w-64 overflow-hidden rounded-md border border-line bg-bg"
          >
            <div className="p-3">
              <Skeleton className="mb-2 h-20 w-full rounded-md" />
              <Skeleton className="h-3 w-2/3" />
            </div>
            <div className="absolute inset-x-0 bottom-0 p-3">
              <Toast tone="success">서명을 복사했습니다</Toast>
            </div>
          </div>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="secondary" onClick={() => setLive("console")}>
          console 자리에 띄우기
        </Button>
        <Button size="sm" variant="secondary" onClick={() => setLive("app")}>
          app 자리에 띄우기
        </Button>
      </div>
      <ToastViewport placement={live ?? "app"}>
        {live && (
          <Toast tone="success" onDismiss={() => setLive(null)}>
            {live === "console" ? "배정을 확정했습니다" : "서명을 복사했습니다"}
          </Toast>
        )}
      </ToastViewport>
    </div>
  );
}

export function ComponentsBasic() {
  const [tab, setTab] = useState("all");
  const [tab2, setTab2] = useState("draft");
  const [on, setOn] = useState(true);
  const [check, setCheck] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [danger, setDanger] = useState(false);
  const [sheet, setSheet] = useState(false);
  return (
    <Section
      id="c-basic"
      title="컴포넌트 · 기본"
      lead="design.md 7.1. 모든 예시는 키보드(Tab · 화살표 · Esc)로 써 볼 수 있다."
    >
      <Demo
        id="c-button"
        title="Button · IconButton"
        note="화면당 primary 하나 · 모바일 44px 이상"
        code={`<Button>청약하기</Button>
<Button variant="secondary">예매하기</Button>
<Button variant="ghost" size="sm" iconStart={<FileText />}>근거 보기</Button>
<Button variant="danger">소각 실행</Button>
<Button loading>발행하기</Button>
<Button size="lg" block>청약하기</Button>
<IconButton label="공유" icon={<Share2 />} />`}
      >
        <div className="flex flex-col gap-4">
          <Row>
            <Button>청약하기</Button>
            <Button variant="secondary">예매하기</Button>
            <Button variant="ghost" iconStart={<FileText />}>
              근거 보기
            </Button>
            <Button variant="danger">소각 실행</Button>
          </Row>
          <Row>
            <Button size="sm" iconEnd={<ArrowRight />}>
              구조 설계로
            </Button>
            <Button size="sm" variant="secondary">
              반려
            </Button>
            <Button loading>발행하기</Button>
            <Button disabled>발행하기</Button>
            <span className="text-xs text-fg-muted">승인 전에는 발행할 수 없습니다</span>
          </Row>
          <Row>
            <IconButton label="공유" icon={<Share2 />} />
            <IconButton label="주소 복사" icon={<Copy />} variant="secondary" />
            <IconButton label="공유" icon={<Share2 />} size="sm" />
          </Row>
          <div className="max-w-app">
            <Button size="lg" block>
              청약하기
            </Button>
          </div>
        </div>
      </Demo>

      <Demo
        id="c-field"
        title="Field · Input · Select · Textarea"
        note="라벨 · 도움말 · 오류가 입력과 이어진다"
        code={`<Field label="사업비" hint="아티스트 · 제작 · 운영 · 보험 포함" required>
  <Input inputMode="decimal" defaultValue="7.5" suffix="억 원" />
</Field>
<Field label="티켓 수량" error="0보다 큰 숫자로 적어 주세요.">
  <Input defaultValue="0" suffix="장" />
</Field>
<Field label="장면"><Select>…</Select></Field>`}
      >
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="사업비" hint="아티스트 · 제작 · 운영 · 보험 포함" required>
            <Input inputMode="decimal" defaultValue="7.5" suffix="억 원" />
          </Field>
          <Field label="티켓 수량" error="티켓 수량은 0보다 큰 숫자로 적어 주세요.">
            <Input inputMode="numeric" defaultValue="0" suffix="장" />
          </Field>
          <Field label="장면">
            <Select defaultValue="festival">
              <option value="festival">FESTIVAL</option>
              <option value="stage">STAGE</option>
              <option value="popup">POP-UP</option>
            </Select>
          </Field>
          <Field label="티켓 단가" hint="비활성 예">
            <Input defaultValue="45,000" suffix="원" disabled />
          </Field>
          <Field
            label="홍보 문구"
            hint="STAR Agent 가 행사 홍보 · 투자 광고 · 반려로 분류합니다"
            className="md:col-span-2"
          >
            <Textarea rows={3} placeholder="예: 광안리에서 여름 밤을" />
          </Field>
        </div>
      </Demo>

      <Demo
        id="c-toggle"
        title="Toggle · Checkbox"
        code={`<Toggle checked={on} onCheckedChange={setOn}
  label="우천 취소보험 가입" description="현금흐름 +4" />
<Checkbox checked={ok} onCheckedChange={setOk}
  label="투자 위험과 원금 비보장을 확인했습니다" />`}
      >
        <div className="flex max-w-md flex-col">
          <Toggle
            checked={on}
            onCheckedChange={setOn}
            label="우천 취소보험 가입"
            description="켜면 현금흐름 +4"
          />
          <Toggle
            checked
            disabled
            onCheckedChange={() => {}}
            label="발행인 후순위 2억 원"
            description="기본 구조에 반영됨(잠김)"
          />
          <Checkbox
            checked={check}
            onCheckedChange={setCheck}
            label="투자 위험과 원금 비보장을 확인했습니다"
            description="미리 체크해 두지 않는다"
          />
        </div>
      </Demo>

      <Demo
        id="c-card"
        title="Card · CardHeader"
        code={`<Card>
  <CardHeader eyebrow="ENGINE 1 · 진단" title="STAR Score" meta="Framework v1.0" />
  …
</Card>
<Card tone="inset">카드 안 칸</Card>`}
      >
        <div className="grid gap-3 md:grid-cols-3">
          <Card>
            <CardHeader eyebrow="ENGINE 1 · 진단" title="STAR Score" meta="Framework v1.0" />
            <p className="m-0 text-sm text-fg-body">default — surface</p>
            <Card tone="inset" className="mt-3">
              <p className="m-0 text-sm text-fg-body">inset — surface-2</p>
            </Card>
          </Card>
          <Card tone="outline">
            <CardHeader title="outline" />
            <p className="m-0 text-sm text-fg-body">바탕 위 테두리만</p>
          </Card>
          <Card className="border border-danger">
            <CardHeader title="강조는 1px 전체 테두리" />
            <p className="m-0 text-sm text-fg-body">
              왼쪽 굵은 테두리 · 그림자 · 그라데이션을 쓰지 않는다
            </p>
          </Card>
        </div>
      </Demo>

      <Demo
        id="c-tabs"
        title="Tabs"
        note="← → · Home · End"
        code={`<Tabs id="scene" label="장면 고르기" value={v} onValueChange={setV}
  items={[{ value: "all", label: "전체" }, { value: "festival", label: "FESTIVAL" }, …]} />
<TabPanel tabsId="scene" value="all" selected={v === "all"}>…</TabPanel>`}
      >
        <div className="flex flex-col gap-5">
          <div>
            <Label>pill — 투자자 앱</Label>
            <Tabs
              id="g-scene"
              label="장면 고르기"
              value={tab}
              onValueChange={setTab}
              items={[
                { value: "all", label: "전체" },
                { value: "festival", label: "FESTIVAL" },
                { value: "stage", label: "STAGE" },
                { value: "popup", label: "POP-UP" },
              ]}
            />
            <TabPanel tabsId="g-scene" value={tab} selected className="mt-3 text-sm text-fg-body">
              선택: {tab}
            </TabPanel>
          </div>
          <div>
            <Label>underline — 백오피스</Label>
            <Tabs
              id="g-filing"
              label="신고서 보기"
              variant="underline"
              value={tab2}
              onValueChange={setTab2}
              items={[
                { value: "draft", label: "초안" },
                { value: "diff", label: "정정 이력", count: 2 },
                { value: "evidence", label: "근거 사례" },
              ]}
            />
          </div>
        </div>
      </Demo>

      <Demo
        id="c-table"
        title="Table"
        note="caption 필수 · 숫자 칸 numeric"
        code={`<Table caption="파이프라인(예시)" density="compact">
  <THead><tr><TH>상품</TH><TH numeric>예비 점수</TH></tr></THead>
  <TBody><TR><TD strong>FESTIVAL · 광안리 썸머 웨이브</TD><TD numeric>72</TD></TR></TBody>
</Table>`}
      >
        <Table caption="투자계약증권 파이프라인 (예시 · 예비 점수)" density="compact">
          <THead>
            <tr>
              <TH>상품</TH>
              <TH>수익원</TH>
              <TH numeric>예비 점수</TH>
              <TH>단계</TH>
            </tr>
          </THead>
          <TBody>
            <TR selected>
              <TD strong>FESTIVAL · 광안리 썸머 웨이브</TD>
              <TD>티켓 + 협찬 + F&B/MD</TD>
              <TD numeric>72</TD>
              <TD>1차 발행</TD>
            </TR>
            <TR>
              <TD strong>POP-UP · 영도 창고 로컬브랜드</TD>
              <TD>입장료 + 판매 매출 수수료</TD>
              <TD numeric>70</TD>
              <TD>1차 발행</TD>
            </TR>
            <TR>
              <TD strong>STAGE · 부산 인디 밴드 투어</TD>
              <TD>공연 수익 + 음원 수익</TD>
              <TD numeric>66</TD>
              <TD>구조 보완</TD>
            </TR>
            <TR>
              <TD strong>STAGE · BIFF 야외 상영 이벤트(예시)</TD>
              <TD>티켓 + 협찬</TD>
              <TD numeric>63</TD>
              <TD>구조 보완</TD>
            </TR>
          </TBody>
        </Table>
      </Demo>

      <Demo
        id="c-dialog"
        title="Dialog · ConfirmDialog · BottomSheet"
        note="showModal — 바깥 inert, 초점 갇힘, Esc 닫힘, 닫으면 초점 복귀"
        code={`<ConfirmDialog open={open} onClose={close} onConfirm={ok}
  title="배정을 확정할까요?" description="확정하면 계좌부에 등록되고 되돌릴 수 없습니다."
  confirmLabel="배정 확정" tone="danger" />
<BottomSheet open={open} onClose={close} title="공연 알리기" footer={…}>…</BottomSheet>`}
      >
        <Row>
          <Button variant="secondary" onClick={() => setConfirm(true)}>
            확인 창 열기
          </Button>
          <Button variant="danger" onClick={() => setDanger(true)}>
            되돌리기 어려운 확인
          </Button>
          <Button variant="secondary" onClick={() => setSheet(true)}>
            하단 시트 열기
          </Button>
        </Row>
        <ConfirmDialog
          open={confirm}
          onClose={() => setConfirm(false)}
          onConfirm={() => setConfirm(false)}
          title="신고서 초안을 승인할까요?"
          description="승인하면 ⑤ 승인 · 제출 단계로 넘어갑니다. AI 초안 표시는 이력에 남습니다."
          confirmLabel="승인"
        />
        <ConfirmDialog
          open={danger}
          onClose={() => setDanger(false)}
          onConfirm={() => setDanger(false)}
          title="토큰을 소각할까요?"
          description="소각하면 공급량이 0 이 되고 되돌릴 수 없습니다. 분배가 끝났는지 먼저 확인하세요."
          confirmLabel="소각 실행"
          tone="danger"
        />
        <BottomSheet
          open={sheet}
          onClose={() => setSheet(false)}
          title="공연 알리기"
          description="광안리 썸머 웨이브 페스티벌 2027"
          footer={
            <Button block size="lg" iconStart={<Share2 />} onClick={() => setSheet(false)}>
              링크 복사
            </Button>
          }
        >
          <p className="m-0 text-sm text-fg-body">
            공유 링크는 예매 · 방문에만 쓰이고, 청약을 권유한 대가는 없습니다.
          </p>
        </BottomSheet>
      </Demo>

      <Demo
        id="c-feedback"
        title="EmptyState · Spinner · Skeleton · Toast"
        code={`<EmptyState icon={<Ticket />} title="아직 공시가 없습니다"
  description="판매율 · 수시공시가 올라오면 여기에 쌓입니다." />
<Spinner label="판매율을 불러오는 중" />
<Skeleton className="h-4 w-40" />
<Toast tone="success">서명을 복사했습니다</Toast>`}
      >
        <div className="grid gap-4 md:grid-cols-2">
          <Card tone="outline" padding="none">
            <EmptyState
              icon={<Ticket />}
              title="아직 공시가 없습니다"
              description="판매율 · 수시공시가 올라오면 여기에 쌓입니다."
              action={
                <Button size="sm" variant="secondary">
                  알림 받기
                </Button>
              }
            />
          </Card>
          <div className="flex flex-col gap-4">
            <Spinner label="판매율을 불러오는 중" />
            <div className="flex flex-col gap-2" aria-hidden>
              <Skeleton className="h-28 w-full rounded-lg" />
              <Skeleton className="h-5 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
            </div>
            <Toast tone="success" onDismiss={() => {}}>
              서명을 복사했습니다
            </Toast>
            <Toast
              tone="danger"
              action={
                <Button size="sm" variant="ghost">
                  다시 시도
                </Button>
              }
            >
              점수를 불러오지 못했습니다
            </Toast>
            <Toast>LLM 응답이 늦어 저장된 응답(캐시)을 보여 줍니다</Toast>
          </div>
        </div>
      </Demo>

      <Demo
        id="c-toast"
        title="ToastViewport 자리"
        note="투자자 앱 app(기본) · 백오피스 console"
        code={`// 투자자 앱
<ToastViewport>{toasts}</ToastViewport>
// 백오피스 — 사이드바 · 표를 가로지르지 않게
<ToastViewport placement="console">{toasts}</ToastViewport>`}
      >
        <ToastPlacementDemo />
      </Demo>
    </Section>
  );
}
