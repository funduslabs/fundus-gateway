import { useApproval } from "@fundusstack/gateway-sdk/react";
import type { ReactElement } from "react";
import { ConsolePage } from "../../../components/ConsolePage.tsx";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IApprovalPageProps } from "../interfaces/IApprovalPageProps.ts";
import { approvalKindOf } from "../services/approvalKindOf.ts";
import { ApprovalDetail } from "./ApprovalDetail.tsx";
import { ApprovalsBreadcrumb } from "./ApprovalsBreadcrumb.tsx";
import { ApprovalSubject } from "./ApprovalSubject.tsx";

/** Texts of `pages.approvals.detail`. */
const DETAIL = "pages.approvals.detail";

/**
 * One approval request: what is to be approved, exactly as it was when the
 * request was opened (a server's URL, credential mode and tool
 * definitions, or the diff of a changed definition), who asked and why,
 * and the decisions. Approvers approve or reject it here, with a reason.
 * @param props The request the page shows.
 * @returns The page.
 */
export function ApprovalPage({ approvalId }: IApprovalPageProps): ReactElement {
  const i18n = useI18n();
  return (
    <ConsolePage
      area={consoleAreas.approvals}
      textKey="approvals"
      title={<ApprovalTitle approvalId={approvalId} />}
      description={i18n.fixed(`${DETAIL}.description`)}
      breadcrumb={<ApprovalsBreadcrumb current={<ApprovalTitle approvalId={approvalId} />} />}
    >
      <ApprovalDetail approvalId={approvalId} />
    </ConsolePage>
  );
}

/** "Approve the server Jira", once the request is read. */
function ApprovalTitle({ approvalId }: { readonly approvalId: string }) {
  const i18n = useI18n();
  const approval = useApproval(approvalId);
  if (approval.data === undefined) return <>{i18n.fixed(`${DETAIL}.title`)}</>;
  return (
    <>
      {i18n.fixed(`pages.approvals.kind.${approvalKindOf(approval.data)}`)}{" "}
      <ApprovalSubject approval={approval.data} />
    </>
  );
}
