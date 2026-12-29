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
  DialogTrigger,
  Field,
  Textarea,
} from "@fundusstack/module-sdk/components";
import type { FormEvent, ReactElement } from "react";
import { STACK_CLASS } from "../constants/STACK_CLASS.ts";
import { useI18n } from "../hooks/useI18n.ts";
import type { IKillSwitchDialogProps } from "../interfaces/IKillSwitchDialogProps.ts";
import { DIALOG_FORM_CLASS } from "../constants/DIALOG_FORM_CLASS.ts";

/** Texts of `pages.killSwitches.stop`. */
const STOP = "pages.killSwitches.stop";

/** The longest reason the gateway keeps (`KillSwitchReason`). */
const MAX_REASON = 1000;

/**
 * A dialog that stops or lifts a kill switch with a required reason. The
 * reason is only an error once the form was submitted; opening or closing
 * the dialog empties it and forgets the last request.
 * @param props The dialog's state, request, texts and content.
 * @returns The button that opens the dialog, and the dialog.
 */
export function KillSwitchDialog(props: IKillSwitchDialogProps): ReactElement {
  const { dialog, request } = props;
  const i18n = useI18n();
  const submit = (event: FormEvent) => {
    event.preventDefault();
    dialog.setIsSubmitted(true);
    if (props.isReady === false || dialog.reason.trim() === "") return props.onInvalid?.();
    props.onConfirm();
  };
  return (
    <Dialog
      open={dialog.isOpen}
      onOpenChange={(next) => {
        if (request.isPending) return;
        request.reset();
        props.onReset?.();
        dialog.setReason("");
        dialog.setIsSubmitted(false);
        dialog.setIsOpen(next);
      }}
    >
      <DialogTrigger asChild>{props.trigger}</DialogTrigger>
      <DialogContent closeLabel={i18n.t(`${STOP}.close`)}>
        <form onSubmit={submit} noValidate className={DIALOG_FORM_CLASS}>
          <DialogHeader>
            <DialogTitle>{props.title}</DialogTitle>
            <DialogDescription>{props.description}</DialogDescription>
          </DialogHeader>
          <KillSwitchDialogBody {...props} />
          <KillSwitchDialogFooter {...props} />
        </form>
      </DialogContent>
    </Dialog>
  );
}

/**
 * The content, the required reason and why the last request was refused.
 * @param props The dialog's state, request, texts and content.
 * @returns The dialog's body.
 */
function KillSwitchDialogBody({ dialog, request, texts, refusalKeyOf, children }: IKillSwitchDialogProps) {
  const i18n = useI18n();
  return (
    <DialogBody className={STACK_CLASS}>
      {children}
      <Field
        label={i18n.fixed(`${texts}.reason`)}
        description={i18n.fixed(`${texts}.reasonDescription`)}
        error={
          dialog.isSubmitted && dialog.reason.trim() === "" ? i18n.fixed(`${STOP}.reasonRequired`) : undefined
        }
        required
      >
        <Textarea
          value={dialog.reason}
          maxLength={MAX_REASON}
          onChange={(event) => dialog.setReason(event.target.value)}
        />
      </Field>
      {request.isError ? (
        <Alert tone="danger" role="alert" title={i18n.fixed(`${texts}.failedTitle`)}>
          {i18n.fixed(refusalKeyOf(request.error))}
        </Alert>
      ) : null}
    </DialogBody>
  );
}

/**
 * Cancel, and the button that sends the request.
 * @param props The dialog's state, request, texts and confirming variant.
 * @returns The dialog's footer.
 */
function KillSwitchDialogFooter({ dialog, request, texts, confirmVariant }: IKillSwitchDialogProps) {
  const i18n = useI18n();
  return (
    <DialogFooter>
      <Button variant="secondary" disabled={request.isPending} onClick={() => dialog.setIsOpen(false)}>
        {i18n.fixed(`${STOP}.cancel`)}
      </Button>
      <Button type="submit" variant={confirmVariant} isLoading={request.isPending}>
        {i18n.fixed(`${texts}.confirm`)}
      </Button>
    </DialogFooter>
  );
}
