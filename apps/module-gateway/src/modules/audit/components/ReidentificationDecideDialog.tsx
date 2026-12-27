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
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IReidentificationDecideDialogProps } from "../interfaces/IReidentificationDecideDialogProps.ts";
import type { IReidentificationDecision } from "../interfaces/IReidentificationDecision.ts";
import { focusHeading } from "../../../services/focusHeading.ts";
import { reidentificationRefusalKeyOf } from "../services/reidentificationRefusalKeyOf.ts";
import { DIALOG_FORM_CLASS } from "../../../constants/DIALOG_FORM_CLASS.ts";
import type { ReactElement } from "react";
import { STACK_CLASS } from "../../../constants/STACK_CLASS.ts";

/** Texts of `pages.reidentifications.detail`. */
const DETAIL = "pages.reidentifications.detail";

/** The length of an approver's comment. */
const COMMENT_MAX = 1000;

/**
 * The dialog of the second person's decision: what approving or rejecting
 * does, the comment both need, and the refusal of a failed decision.
 * @param props The state of the decision whose dialog is shown.
 * @returns The dialog, open while an outcome is chosen.
 */
export function ReidentificationDecideDialog({ decision }: IReidentificationDecideDialogProps): ReactElement {
  const i18n = useI18n();
  const { decide, outcome, setOutcome } = decision;
  return (
    <Dialog
      open={outcome !== undefined}
      onOpenChange={(next) => {
        if (decide.isPending) return;
        if (!next) setOutcome(undefined);
      }}
    >
      <DialogContent
        closeLabel={i18n.t(`${DETAIL}.cancel`)}
        onCloseAutoFocus={(event) => {
          if (!decide.isSuccess) return;
          // After a decision the buttons are gone; the focus goes to the page's heading.
          event.preventDefault();
          focusHeading();
        }}
      >
        <form onSubmit={decision.submit} noValidate className={DIALOG_FORM_CLASS}>
          <DialogHeader>
            <DialogTitle>{i18n.t(`${DETAIL}.${outcome ?? "approve"}Title`)}</DialogTitle>
            <DialogDescription>{i18n.t(`${DETAIL}.${outcome ?? "approve"}Description`)}</DialogDescription>
          </DialogHeader>
          <CommentBody decision={decision} />
          <Footer decision={decision} />
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** The comment of the decision and the refusal of a failed one. */
function CommentBody({ decision }: { readonly decision: IReidentificationDecision }) {
  const i18n = useI18n();
  return (
    <DialogBody className={STACK_CLASS}>
      <Field
        label={i18n.t(`${DETAIL}.comment`)}
        description={i18n.t(`${DETAIL}.commentDescription`)}
        error={decision.commentError}
        required
      >
        <Textarea
          value={decision.comment}
          maxLength={COMMENT_MAX}
          onChange={(event) => decision.setComment(event.target.value)}
        />
      </Field>
      {decision.decide.isError ? (
        <Alert tone="danger" role="alert" title={i18n.t(`${DETAIL}.failedTitle`)}>
          {i18n.t(reidentificationRefusalKeyOf(decision.decide.error))}
        </Alert>
      ) : null}
    </DialogBody>
  );
}

/** "Cancel" and the confirmation of the outcome. */
function Footer({ decision }: { readonly decision: IReidentificationDecision }) {
  const i18n = useI18n();
  const { decide, outcome } = decision;
  return (
    <DialogFooter>
      <Button variant="secondary" disabled={decide.isPending} onClick={() => decision.setOutcome(undefined)}>
        {i18n.t(`${DETAIL}.cancel`)}
      </Button>
      <Button
        type="submit"
        variant={outcome === "reject" ? "danger" : "primary"}
        isLoading={decide.isPending}
      >
        {i18n.t(`${DETAIL}.${outcome ?? "approve"}Confirm`)}
      </Button>
    </DialogFooter>
  );
}
