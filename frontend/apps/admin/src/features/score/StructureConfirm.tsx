import { Button, ConfirmDialog, formatWon } from "@bustar/ui";
import { CheckCheck } from "lucide-react";
import { useState } from "react";
import { errorMessage } from "../../api/client";
import { useStructure } from "../../api/queries/events";
import type { Event, Role, ScoreResult } from "../../api/types";
import { canDo, roleCan, statusRank } from "../../lib/permissions";
import { useToasts } from "../../stores/toast";
import { type BoostSelection, sameSelection, savedSelection } from "./view";

/**
 * 보강 적용 · 구조 설계 확정 — POST /events/{id}/structure(docs/api.md §4.11).
 * 켠 보강을 입력에 저장하므로(inputVersion +1) 확인 창을 거친다. 성공 · 실패는 서버 응답대로만 보인다.
 */
export function StructureConfirm({
  event,
  userRole: role,
  sel,
  preview,
}: {
  event: Event;
  userRole: Role | undefined;
  sel: BoostSelection;
  /** 지금 선택의 비교 결과(저장 전 계산) — 있으면 확인 창에 보인다 */
  preview: ScoreResult | undefined;
}) {
  const [open, setOpen] = useState(false);
  const structure = useStructure(event.id);
  const show = useToasts((s) => s.show);
  if (!roleCan(role, "structure")) return null;
  const confirmed =
    statusRank(event.status.code) >= statusRank("structured") &&
    event.input !== undefined &&
    sameSelection(sel, savedSelection(event.input));
  const allowed = canDo(event, role, "structure") && !confirmed;

  const close = () => {
    if (structure.isPending) return;
    structure.reset();
    setOpen(false);
  };

  return (
    <div className="mt-3 flex flex-col gap-1.5 border-t border-line pt-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p id="structure-why" className="m-0 text-xs text-fg-body">
          {confirmed
            ? "지금 보강으로 구조 설계가 확정되어 있습니다. 토글을 바꾸면 다시 확정할 수 있습니다."
            : allowed
              ? "켠 보강을 입력에 저장하고 구조 설계 채점 기록을 남깁니다."
              : `지금 상태(${event.status.label})에서는 구조 설계를 확정할 수 없습니다.`}
        </p>
        <Button
          size="sm"
          iconStart={<CheckCheck />}
          disabled={!allowed}
          aria-describedby="structure-why"
          onClick={() => setOpen(true)}
        >
          구조 설계 확정
        </Button>
      </div>
      <ConfirmDialog
        open={open}
        onClose={close}
        title="이 보강으로 구조 설계를 확정할까요?"
        description="켠 보강이 입력에 저장되고 입력 버전이 오릅니다. 확정 뒤에는 다시 채점하지 않습니다 — 구조를 바꾸려면 행사 등록에서 입력을 고쳐 처음부터 채점합니다."
        confirmLabel="구조 설계 확정"
        loading={structure.isPending}
        onConfirm={() =>
          structure.mutate(sel, {
            onSuccess: (res) => {
              show(
                `구조 설계를 확정했습니다 — ${res.result.total}점 · ${res.result.verdict.label}`,
                "success",
              );
              setOpen(false);
            },
          })
        }
      >
        <ul className="m-0 flex list-none flex-col gap-1 p-0 text-sm text-fg-body">
          <li>
            발행인 후순위 자기투자:{" "}
            <strong className="text-fg">
              {sel.subordinatedAmount > 0 ? formatWon(sel.subordinatedAmount) : "없음"}
            </strong>
          </li>
          <li>
            우천 · 취소 보험:{" "}
            <strong className="text-fg">{sel.rainInsurance ? "가입" : "없음"}</strong>
          </li>
          <li>
            협찬 선입금:{" "}
            <strong className="text-fg">
              {sel.sponsorPrepayConfirmed ? "확정" : "LOI(확정 전)"}
            </strong>
          </li>
          {preview && (
            <li className="mt-1 text-xs text-fg-muted">
              저장 전 비교 계산: {preview.total}점 · {preview.verdict.label}
            </li>
          )}
        </ul>
        {structure.isError && (
          <p role="alert" className="m-0 text-sm font-medium text-danger">
            확정하지 못했습니다. {errorMessage(structure.error)}
          </p>
        )}
      </ConfirmDialog>
    </div>
  );
}
