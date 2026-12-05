import { Alert, Button, Checkbox, KycStatus, toKycStatus } from "@bustar/ui";
import { useState } from "react";
import { errorMessage } from "../../api/client";
import { useApplyKyc } from "../../api/queries/me";
import type { KycInfo } from "../../api/types";
import { formatDateTime } from "../../lib/datetime";

/**
 * 투자자 확인(KYC) 칸 — design.md 12.9. 데모 KYC(실제 신원 확인 아님): 이름 · 생년월일 · 신분증 칸을 두지 않는다.
 * 신청(POST /me/kyc) → 운영자 승인(콘솔) → 허가 목록 등록. 확인 체크는 미리 하지 않는다.
 * 배지 글은 컴포넌트 기본 글(백엔드 label 을 넘기지 않는다 — 디자이너 결정).
 */
export function KycSection({ kyc, level = 2 }: { kyc: KycInfo; level?: 2 | 3 }) {
  const apply = useApplyKyc();
  const [ack, setAck] = useState(false);
  const status = toKycStatus(kyc.status.code);
  return (
    <KycStatus
      level={level}
      status={status}
      {...(kyc.appliedAt ? { requestedAt: formatDateTime(kyc.appliedAt) } : {})}
      {...(kyc.decidedAt ? { decidedAt: formatDateTime(kyc.decidedAt) } : {})}
      action={
        // 미신청 · 반려 · 철회는 다시 신청할 수 있다(§5.3.3). 상태는 응답 코드 그대로(추정하지 않는다)
        status === "none" || status === "rejected" || status === "revoked" ? (
          <>
            <Checkbox
              checked={ack}
              onCheckedChange={setAck}
              label="데모 KYC 임을 확인했습니다 — 실제 신원 정보를 넣지 않습니다"
              disabled={apply.isPending}
            />
            <Button block loading={apply.isPending} disabled={!ack} onClick={() => apply.mutate()}>
              KYC 신청하기
            </Button>
            {apply.isError && (
              <Alert variant="danger" title="KYC 를 신청하지 못했습니다" live>
                <p>{errorMessage(apply.error)}</p>
              </Alert>
            )}
          </>
        ) : undefined
      }
    >
      {kyc.notice && <p className="m-0 text-xs text-fg-muted">{kyc.notice}</p>}
    </KycStatus>
  );
}
