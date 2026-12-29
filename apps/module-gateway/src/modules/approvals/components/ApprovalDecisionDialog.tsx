import {
  Alert,
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  Textarea,
} from "@fundusstack/module-sdk/components";
import type { ReactElement } from "react";
import { STACK_CLASS } from "../../../constants/STACK_CLASS.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IApprovalDecision } from "../interfaces/IApprovalDecision.ts";
import type { IApprovalDecisionDialogProps } from "../interfaces/IApprovalDecisionDialogProps.ts";
import { approvalKindOf } from "../services/approvalKindOf.ts";
import { approvalRefusalKeyOf } from "../services/approvalRefusalKeyOf.ts";
import { focusAfterDialog } from "../services/focusAfterDialog.ts";
import { DIALOG_FORM_CLASS } from "../../../constants/DIALOG_FORM_CLASS.ts";

/** Texts of `pages.approvals.detail`. */
const DETAIL = "pages.approvals.detail";

/**
 * The dialog of a decision: what approving or rejecting does, the reason
 * the request's policy asks for, and the refusal of a failed decision.
 * @param props The pending request to decide, and the state of its decision.
 * @returns The dialog, open while an outcome is chosen.
 */
export function ApprovalDecisionDialog({ approval, decision }: IApprovalDecisionDialogProps): ReactElement {
  const i18n = useI18n();
  const { decide, outcome, setOutcome } = decision;
  return (
    <Dialog
      open={outcome !== undefined}
      onOpenChange={(next) => {
        // While the request runs the dialog stays as it is.
        if (decide.isPending) return;
        if (!next) setOutcome(undefined);
      }}
    >
      <DialogContent
        closeLabel={i18n.t(`${DETAIL}.close`)}
        onCloseAutoFocus={(event) => {
          // After a decision the buttons are gone; then the focus goes to the page's heading.
          event.preventDefault();
          focusAfterDialog(decision.opener.current);
        }}
      >
        <form onSubmit={decision.submit} noValidate className={DIALOG_FORM_CLASS}>
          <DialogHeader>
            <DialogTitle>{i18n.fixed(`${DETAIL}.${outcome ?? "approve"}Title`)}</DialogTitle>
            <DialogDescription>
              {i18n.fixed(`${DETAIL}.${outcome ?? "approve"}Description.${approvalKindOf(approval)}`)}
            </DialogDescription>
          </DialogHeader>
          <ReasonBody approval={approval} decision={decision} />
          <Footer decision={decision} />
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** The reason of the decision and the refusal of a failed one. */
function ReasonBody({ approval, decision }: IApprovalDecisionDialogProps) {
  const i18n = useI18n();
  const isDespiteFindings = decision.outcome === "approve" && (approval.findings ?? []).length > 0;
  const requiredHint = isDespiteFindings ? "reasonDespiteFindingsHint" : "reasonRequiredHint";
  return (
    <DialogBody className={STACK_CLASS}>
      <Field
        label={i18n.fixed(`${DETAIL}.decisionReason`)}
        description={i18n.fixed(
          `${DETAIL}.${decision.isReasonRequired ? requiredHint : "reasonOptionalHint"}`,
        )}
        error={decision.reasonError}
        required={decision.isReasonRequired}
      >
        <Textarea
          value={decision.reason}
          maxLength={1000}
          onChange={(event) => decision.setReason(event.target.value)}
        />
      </Field>
      {decision.decide.isError ? (
        <Alert tone="danger" role="alert" title={i18n.fixed(`${DETAIL}.failedTitle`)}>
          {i18n.fixed(approvalRefusalKeyOf(decision.decide.error))}
        </Alert>
      ) : null}
    </DialogBody>
  );
}

/** "Cancel" and the confirmation of the outcome. */
function Footer({ decision }: { readonly decision: IApprovalDecision }) {
  const i18n = useI18n();
  const { decide, outcome } = decision;
  return (
    <DialogFooter>
      <Button variant="secondary" disabled={decide.isPending} onClick={() => decision.setOutcome(undefined)}>
        {i18n.fixed(`${DETAIL}.cancel`)}
      </Button>
      <Button
        type="submit"
        variant={outcome === "reject" ? "danger" : "primary"}
        isLoading={decide.isPending}
      >
        {i18n.fixed(`${DETAIL}.${outcome ?? "approve"}Confirm`)}
      </Button>
    </DialogFooter>
  );
}
