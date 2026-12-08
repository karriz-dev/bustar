import { BRAND_FILES } from "@bustar/ui";
import type { QueryClient } from "@tanstack/react-query";
import { api } from "../../api/client";
import { agentKeys } from "../../api/queries/agent";
import { publicKeys } from "../../api/queries/approval";
import type {
  ApprovalRecord,
  Event,
  FilingDiffResponse,
  FilingResponse,
  PublicEvent,
} from "../../api/types";
import { formatDateTime } from "../../lib/format";
import type { FilingDocInput } from "./filingDocx";
import { filingFileBase } from "./filingText";

/*
 * 승인본 Word(.docx) 내려받기 — docx 라이브러리(filingDocx)는 단추를 누를 때 불러온다(첫 화면 묶음에 넣지 않는다).
 * 파일은 브라우저에서 만들어 바로 저장한다(서버 파일 없음 · 새 창 없음). 읽기만 한다 — GET 만 부른다.
 */

/** Blob 을 파일로 저장 — 숨은 <a download> 를 누른다(window.open 없음) */
export function saveBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.hidden = true;
  document.body.append(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function docxFileName(code: string, version: number): string {
  return `${filingFileBase(code, version)}.docx`;
}

/** 표지 로고(흰 종이판 PNG) — 못 받으면 글자로 대신한다 */
async function loadLogo(): Promise<ArrayBuffer | null> {
  try {
    const r = await fetch(BRAND_FILES.printLight);
    return r.ok ? await r.arrayBuffer() : null;
  } catch {
    return null;
  }
}

/** 받은 값으로 .docx 를 만들어 저장한다. 파일 이름을 돌려준다 */
export async function downloadFilingDocx(input: Omit<FilingDocInput, "logo">): Promise<string> {
  const [{ filingDocxBlob }, logo] = await Promise.all([import("./filingDocx"), loadLogo()]);
  const blob = await filingDocxBlob({ ...input, logo });
  const name = docxFileName(input.event.code, input.res.filing.version);
  saveBlob(blob, name);
  return name;
}

/**
 * 콘솔 신고서 화면에서 — 승인된 판 · 정정 대비 · 공시 투자 정보를 (캐시에 있으면 캐시로) 읽어 문서 입력을 만든다.
 * 쿼리 키 · 주소는 인쇄본(FilingPrintPage)의 조회와 같다. 정정 대비 · 투자 정보를 못 받으면 인쇄본처럼 빼고 만든다.
 */
export async function loadApprovedFilingInput(
  client: QueryClient,
  event: Event,
  version: number,
  latest: number,
  approvalRecord: ApprovalRecord | null,
): Promise<Omit<FilingDocInput, "logo">> {
  const id = event.id;
  const res = await client.fetchQuery({
    queryKey: agentKeys.filingVersion(id, version),
    queryFn: ({ signal }) =>
      api.get<FilingResponse>(`/events/${id}/filing?version=${version}`, { signal }),
  });
  const [diff, pub] = await Promise.all([
    version >= 2
      ? client
          .fetchQuery({
            queryKey: agentKeys.filingDiff(id, version - 1, version),
            queryFn: ({ signal }) =>
              api.get<FilingDiffResponse>(
                `/events/${id}/filing/diff?from=${version - 1}&to=${version}`,
                { signal },
              ),
          })
          .catch(() => null)
      : Promise.resolve(null),
    client
      .fetchQuery({
        queryKey: publicKeys.event(event.code),
        queryFn: ({ signal }) =>
          api.get<PublicEvent>(`/public/events/${encodeURIComponent(event.code)}`, {
            signal,
            auth: false,
          }),
      })
      .catch(() => null),
  ]);
  return {
    event,
    res,
    latest,
    diff,
    metrics: pub?.metrics.disclosed ? pub.metrics : null,
    printedAt: formatDateTime(new Date().toISOString()),
    approvalRecord,
  };
}
