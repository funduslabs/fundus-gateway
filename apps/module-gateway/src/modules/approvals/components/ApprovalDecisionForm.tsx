import { Alert, Button } from "@fundusstack/module-sdk/components";
import type { ReactElement } from "react";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IApprovalDecisionFormProps } from "../interfaces/IApprovalDecisionFormProps.ts";
import { approvalKindOf } from "../services/approvalKindOf.ts";
import { approvalRefusalKeyOf } from "../services/approvalRefusalKeyOf.ts";
import { ApprovalDecisionDialog } from "./ApprovalDecisionDialog.tsx";

/** Texts of `pages.approvals.detail`. */
const DETAIL = "pages.approvals.detail";

/**
 * "Approve" and "Reject" on a pending request, with the reminder that the
 * gateway's check does not replace reading the definitions, the refusal of
 * the last decision, and the dialog that asks for the reason.
 * @param props The pending request to decide, and the state of its decision.
 * @returns The notice with its buttons and the dialog.
 */
export function ApprovalDecisionForm({ approval, decision }: IApprovalDecisionFormProps): ReactElement {
  const i18n = useI18n();
  const { decide, open, outcome } = decision;
  return (
    <>
      <Alert
        tone="warning"
        title={i18n.fixed(`${DETAIL}.pendingTitle`)}
        actions={
          <>
            <Button variant="primary" onClick={(event) => open("approve", event.currentTarget)}>
              {i18n.fixed(`${DETAIL}.approve`)}
            </Button>{" "}
            <Button variant="danger" onClick={(event) => open("reject", event.currentTarget)}>
              {i18n.fixed(`${DETAIL}.reject`)}
            </Button>
          </>
        }
      >
        {i18n.fixed(`${DETAIL}.pendingDescription.${approvalKindOf(approval)}`)}{" "}
        {i18n.fixed(`${DETAIL}.checkLimits`)}
      </Alert>
      {decide.isError && outcome === undefined ? (
        <Alert tone="danger" role="alert" title={i18n.fixed(`${DETAIL}.failedTitle`)}>
          {i18n.fixed(approvalRefusalKeyOf(decide.error))}
        </Alert>
      ) : null}
      <ApprovalDecisionDialog approval={approval} decision={decision} />
    </>
  );
}
