import { Button, ButtonLink, EmptyState, FlagBadge, Spinner } from "@bustar/ui";
import { FileDown, FileText, Printer, X } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { useFiling, useFilingDiff, useFilingVersion } from "../../api/queries/agent";
import { useApprovalRecord, usePublicEvent } from "../../api/queries/approval";
import { useEvent } from "../../api/queries/events";
import type { FilingResponse } from "../../api/types";
import { formatDateTime } from "../../lib/format";
import { useConsole } from "../../stores/console";
import { LoadError } from "../score/view";
import { RequireSession } from "../shell/ConsoleShell";
import {
  DownloadResult,
  isApprovedStatus,
  PDF_LABEL,
  useWordDownload,
  WORD_LABEL,
} from "./ApprovedFilingDownloads";
import { FilingPrintDocument } from "./FilingPrintDocument";
import { downloadFilingDocx } from "./filingDownload";
import { approvalOf, approvedVersionOf, filingFileBase, kindLabelOf } from "./filingText";
import { printCss } from "./printStyles";

/*
 * 증권신고서 PDF · 인쇄 — /issue/filing/print?event=<종목 id>&version=<판>(판을 빼면 최신 판).
 * 콘솔 셸 없이 A4 문서만 그리고, 브라우저 인쇄 창의 "PDF로 저장"으로 벡터 PDF 를 만든다(서버 PDF 없음 · 새 의존성 없음).
 * 읽기만 한다: GET /events/{id} · /filing(?version=) · /filing/diff · /public/events/{code}(승인 뒤 투자 정보) · /approval(승인 기록).
 * 승인된 판이면 머리 줄에 "승인본 내려받기"(Word .docx · PDF 인쇄본)를 둔다 — Word 는 이 화면이 받은 값 그대로 만든다.
 * 앱은 어두운 테마지만 이 화면은 라이트 토큰(흰 바탕 · 검은 글자)으로 그리고, 떠나면 되돌린다.
 */

function parseVersion(raw: string | null): number | null {
  if (raw === null) return null;
  const n = Number(raw);
  return Number.isInteger(n) && n >= 1 ? n : null;
}

/** 이 화면에 있는 동안만 라이트 토큰 */
function useLightTheme() {
  useEffect(() => {
    const root = document.documentElement;
    const prev = root.dataset.theme;
    root.dataset.theme = "light";
    return () => {
      if (prev === undefined) delete root.dataset.theme;
      else root.dataset.theme = prev;
    };
  }, []);
}

/** 저장 파일 이름의 기본값이 된다 — 증권신고서_BRF-27_v3 */
function useDocumentTitle(title: string | null) {
  useEffect(() => {
    if (!title) return;
    const prev = document.title;
    document.title = title;
    return () => {
      document.title = prev;
    };
  }, [title]);
}

/** 글꼴(Pretendard 부분 글꼴)이 다 받아진 뒤 인쇄 창을 연다 */
export async function printWhenFontsReady(): Promise<void> {
  const fonts: FontFaceSet | undefined = document.fonts;
  if (fonts) await fonts.ready;
  window.print();
}

function Centered({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-bg p-6">
      <div className="flex w-full max-w-md flex-col gap-3">{children}</div>
    </div>
  );
}

export function FilingPrintPage() {
  useLightTheme();
  const navigate = useNavigate();
  const selectEvent = useConsole((s) => s.selectEvent);
  const [params] = useSearchParams();
  const eventId = params.get("event");
  const wanted = parseVersion(params.get("version"));
  const [printedAt] = useState(() => formatDateTime(new Date().toISOString()));
  const [printing, setPrinting] = useState(false);

  const eventQ = useEvent(eventId);
  const event = eventQ.data;
  const latestQ = useFiling(event);
  const versionQ = useFilingVersion(event, wanted);

  const latestRes = latestQ.data?.data ?? null;
  const from = wanted === null ? (latestQ.data?.from ?? "api") : "api";
  const res: FilingResponse | null = wanted === null ? latestRes : (versionQ.data ?? null);
  const version = res?.filing.version ?? 0;
  const latest = latestRes?.filing.version ?? version;

  // 앞 판과의 정정 대비(부록) — 서버 판일 때만
  const diffQ = useFilingDiff(from === "api" ? event : undefined, version - 1, version);
  const needDiff = from === "api" && version >= 2;
  // 승인된 최신 판이면 공개 종목의 투자 정보(서버 값)를 개요에 싣는다
  const approved = event && res ? approvalOf(event, version, latest).approved : false;
  const pub = usePublicEvent(approved ? event?.code : undefined);
  const metrics = pub.data?.metrics.disclosed ? pub.data.metrics : null;
  // 승인 기록(§5.2.1) — 결재 칸의 역할 · 시각, 승인본(내려받기) 판
  const approvedStatus = event ? isApprovedStatus(event) : false;
  const recordQ = useApprovalRecord(event?.id, approvedStatus);
  const approvalRecord = recordQ.data?.approval ?? null;
  const word = useWordDownload();

  const kind = res ? kindLabelOf(res) : "";
  useDocumentTitle(event && res ? filingFileBase(event.code, version) : null);

  const close = () => {
    if (eventId) selectEvent(eventId);
    window.close();
    // 스크립트가 닫을 수 없는 탭(주소를 직접 연 경우 등)은 콘솔 신고서 화면으로
    window.setTimeout(() => navigate("/issue/filing"), 200);
  };

  if (!eventId) {
    return (
      <Centered>
        <EmptyState
          icon={<FileText />}
          title="어느 종목의 신고서인지 주소에 없습니다"
          description="③ 증권신고서 화면의 'PDF로 저장' 단추로 여세요."
          action={<ButtonLink href="/issue/filing">③ 증권신고서로</ButtonLink>}
        />
      </Centered>
    );
  }
  if (eventQ.isError) {
    return (
      <Centered>
        <LoadError what="종목" error={eventQ.error} retry={() => eventQ.refetch()} />
      </Centered>
    );
  }
  const filingError = latestQ.isError ? latestQ.error : wanted !== null ? versionQ.error : null;
  if (filingError) {
    return (
      <Centered>
        <LoadError
          what={wanted === null ? "신고서" : `신고서 v${wanted}`}
          error={filingError}
          retry={() => (latestQ.isError ? latestQ.refetch() : versionQ.refetch())}
        />
      </Centered>
    );
  }
  if (event && latestQ.isSuccess && latestRes === null) {
    return (
      <Centered>
        <EmptyState
          icon={<FileText />}
          title="아직 신고서 판이 없습니다"
          description="③ 증권신고서에서 초안을 만든 뒤 출력할 수 있습니다."
          action={<ButtonLink href="/issue/filing">③ 증권신고서로</ButtonLink>}
        />
      </Centered>
    );
  }
  if (!event || !res || !latestQ.isSuccess) {
    return (
      <Centered>
        <Spinner label="신고서를 불러오는 중" />
      </Centered>
    );
  }

  const diffSettled = !needDiff || diffQ.isSuccess || diffQ.isError;
  const pubSettled = !approved || pub.isSuccess || pub.isError;
  const recordSettled = !approvedStatus || recordQ.isSuccess || recordQ.isError;
  const ready = diffSettled && pubSettled && recordSettled;
  const diff = needDiff && diffQ.data ? diffQ.data : null;
  // 이 판이 승인된 판이면 승인본 내려받기(Word · PDF)
  const approvedCopy =
    recordSettled && approvedVersionOf(event, latest, recordQ.data, recordQ.isError) === version;

  const onWord = () =>
    void word.run(() =>
      downloadFilingDocx({ event, res, latest, diff, metrics, printedAt, approvalRecord }),
    );

  const onPrint = async () => {
    setPrinting(true);
    try {
      await printWhenFontsReady();
    } finally {
      setPrinting(false);
    }
  };

  return (
    <div className="min-h-dvh bg-bg print:min-h-0 print:bg-surface">
      <style>{printCss(`${event.code} · 증권신고서 v${version} · ${kind}`)}</style>
      <div className="sticky top-0 z-(--bx-z-sticky) border-b border-line bg-surface print:hidden">
        <div className="mx-auto flex max-w-content flex-wrap items-center gap-3 px-6 py-3">
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="text-sm font-bold text-fg">증권신고서 PDF · 인쇄</span>
            <span className="text-xs text-fg-body">
              {event.code} · v{version} · {kind} ·{" "}
              {version === latest ? "최신 판" : `지난 판(최신 v${latest})`}
            </span>
          </div>
          <FlagBadge kind="virtual" />
          {from === "mock" && <FlagBadge kind="mock" label="목업 응답" />}
          {approvedCopy ? (
            <fieldset className="m-0 flex flex-wrap items-center gap-2 border-0 p-0">
              <legend className="float-left mr-1 text-xs font-semibold text-fg">
                승인본 내려받기
              </legend>
              <Button
                variant="secondary"
                size="sm"
                iconStart={<FileDown />}
                disabled={!ready}
                loading={word.busy}
                onClick={onWord}
              >
                {WORD_LABEL}
              </Button>
              <Button
                variant="primary"
                size="sm"
                iconStart={<Printer />}
                disabled={!ready}
                loading={printing}
                onClick={() => void onPrint()}
              >
                {PDF_LABEL}
              </Button>
            </fieldset>
          ) : (
            <Button
              variant="primary"
              size="sm"
              iconStart={<Printer />}
              disabled={!ready}
              loading={printing}
              onClick={() => void onPrint()}
            >
              PDF로 저장 / 인쇄
            </Button>
          )}
          <Button variant="secondary" size="sm" iconStart={<X />} onClick={close}>
            닫기
          </Button>
        </div>
        <div className="mx-auto flex max-w-content flex-col gap-0.5 px-6 pb-3">
          <p className="m-0 text-xs text-fg-body">
            인쇄 창에서 대상 'PDF로 저장'을 고르세요 · 용지 A4 · 쪽 번호와 가상 고지는 문서가 매
            쪽에 넣습니다.
          </p>
          {!ready && (
            <p role="status" className="m-0 text-xs text-fg-muted">
              부록 · 투자 정보를 불러오는 중입니다.
            </p>
          )}
          {approvedCopy && <DownloadResult saved={word.saved} error={word.error} />}
          {needDiff && diffQ.isError && (
            <p role="status" className="m-0 text-xs text-warning">
              정정 대비표를 불러오지 못해 부록 없이 출력합니다.
            </p>
          )}
          {approved && pub.isError && (
            <p role="status" className="m-0 text-xs text-warning">
              공개 종목의 투자 정보를 불러오지 못해 개요에서 뺐습니다.
            </p>
          )}
        </div>
      </div>
      <main className="fp-sheet border border-line bg-surface">
        <FilingPrintDocument
          event={event}
          res={res}
          latest={latest}
          from={from}
          diff={diff}
          metrics={metrics}
          printedAt={printedAt}
          approvalRecord={approvalRecord}
        />
      </main>
    </div>
  );
}

/** 라우트 — 콘솔 로그인 필요(없으면 로그인 뒤 이 주소로 돌아온다), 콘솔 셸 없이 */
export function FilingPrintRoute() {
  return (
    <RequireSession>
      <FilingPrintPage />
    </RequireSession>
  );
}
