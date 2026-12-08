import { Button, ButtonLink, Card, CardHeader, FlagBadge } from "@bustar/ui";
import { useQueryClient } from "@tanstack/react-query";
import { FileDown, Lock, Printer } from "lucide-react";
import { useState } from "react";
import { errorMessage } from "../../api/client";
import { useApprovalRecord } from "../../api/queries/approval";
import type { Event } from "../../api/types";
import { statusRank } from "../../lib/permissions";
import { filingPrintHref } from "./FilingPrintButton";
import { downloadFilingDocx, loadApprovedFilingInput } from "./filingDownload";
import { approvedVersionOf } from "./filingText";

/*
 * ③ 증권신고서 — 승인본 내려받기. 승인(⑤)된 판(GET /approval 의 filingVersion, §5.2.1)을
 * Word(.docx — 고칠 수 있음) · PDF(인쇄본 — 브라우저 인쇄 창의 "PDF로 저장")로 받는다.
 * 승인 전에는 잠긴 단추(LockedDownloadButton)만 위 단추 줄에 둔다. 초안 인쇄("PDF로 저장 · vN")는 그대로 따로 있다.
 */

export const WORD_LABEL = "Word (.docx) · 수정 가능";
export const PDF_LABEL = "PDF · 인쇄본";

/** Word 단추 — 누르면 문서를 만들어 저장하고, 결과(저장 · 오류)를 단추 아래 한 줄로 */
export function useWordDownload() {
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const run = async (make: () => Promise<string>) => {
    setBusy(true);
    setSaved(null);
    setError(null);
    try {
      setSaved(await make());
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return { busy, saved, error, run };
}

export function DownloadResult({ saved, error }: { saved: string | null; error: string | null }) {
  return (
    <>
      <p role="status" className="m-0 text-xs text-fg-body empty:hidden">
        {saved ? `${saved} 을 내려받았습니다.` : ""}
      </p>
      {error && (
        <p role="alert" className="m-0 text-sm text-danger">
          Word 파일을 만들지 못했습니다 — {error}
        </p>
      )}
    </>
  );
}

export function isApprovedStatus(event: Event): boolean {
  return statusRank(event.status.code) >= statusRank("approved");
}

/** 승인 전 — 무엇을 언제 받는지 글자로 적은 잠긴 단추 */
export function LockedDownloadButton() {
  return (
    <Button variant="secondary" size="sm" iconStart={<Lock />} disabled>
      승인 뒤 내려받기(Word · PDF)
    </Button>
  );
}

/** 승인 뒤 — 승인본 Word · PDF 카드 */
export function ApprovedFilingDownloads({ event, latest }: { event: Event; latest: number }) {
  const client = useQueryClient();
  const record = useApprovalRecord(event.id, isApprovedStatus(event));
  const version = approvedVersionOf(event, latest, record.data, record.isError);
  const word = useWordDownload();

  const settled = record.isSuccess || record.isError;
  const onWord = () => {
    if (version === null) return;
    void word.run(async () =>
      downloadFilingDocx(
        await loadApprovedFilingInput(
          client,
          event,
          version,
          latest,
          record.data?.approval ?? null,
        ),
      ),
    );
  };

  return (
    <Card padding="md">
      <CardHeader
        eyebrow="승인 완료"
        title={version !== null ? `승인본 내려받기 · v${version}` : "승인본 내려받기"}
        level={2}
        meta={<FlagBadge kind="virtual" />}
      />
      <div className="flex flex-col gap-3">
        {settled && version === null ? (
          <p className="m-0 text-sm text-fg-body">승인 기록에 신고서 판이 없습니다.</p>
        ) : (
          <>
            <p className="m-0 text-sm text-fg-body">
              승인된 증권신고서를 고칠 수 있는 Word와 인쇄용 PDF로 받습니다.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="primary"
                size="md"
                iconStart={<FileDown />}
                disabled={version === null}
                loading={word.busy || !settled}
                onClick={onWord}
              >
                {WORD_LABEL}
              </Button>
              {version !== null ? (
                <ButtonLink
                  href={filingPrintHref(event.id, version)}
                  target="_blank"
                  rel="opener"
                  size="md"
                  variant="secondary"
                  iconStart={<Printer />}
                >
                  {PDF_LABEL}
                  <span className="sr-only">(새 탭)</span>
                </ButtonLink>
              ) : (
                <Button variant="secondary" size="md" iconStart={<Printer />} disabled>
                  {PDF_LABEL}
                </Button>
              )}
            </div>
            <p className="m-0 text-xs text-fg-muted">
              가상 문서 — 실제 증권신고서가 아닙니다. PDF는 새 탭의 인쇄 창에서 'PDF로 저장'.
            </p>
            <DownloadResult saved={word.saved} error={word.error} />
          </>
        )}
      </div>
    </Card>
  );
}
