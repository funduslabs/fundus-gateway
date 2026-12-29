import { PERMISSIONS } from "@fundusstack/gateway-sdk/contracts";
import { usePlatform } from "@fundusstack/module-sdk";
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
import { type FormEvent, useState, type ReactElement } from "react";
import { useConfirmation } from "../../../hooks/useConfirmation.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import { apiErrorOf } from "@fundusstack/gateway-sdk/react";
import { STACK_CLASS } from "../../../constants/STACK_CLASS.ts";
import { useChangeServerStatus } from "../hooks/useChangeServerStatus.ts";
import type { IServerStatusActionProps } from "../interfaces/IServerStatusActionProps.ts";
import type { IServerStatusActionFormProps } from "../interfaces/IServerStatusActionFormProps.ts";
import { DIALOG_FORM_CLASS } from "../../../constants/DIALOG_FORM_CLASS.ts";

/** Texts of `pages.servers.statusChange`. */
const CHANGE = "pages.servers.statusChange";

/** The message of a refused status change, naming the next step. */
function refusalKeyOf(error: unknown): string {
  if (apiErrorOf(error)?.status === 412) return `${CHANGE}.errorChanged`;
  if (apiErrorOf(error)?.code === "server_status_transition_forbidden") return `${CHANGE}.errorTransition`;
  if (apiErrorOf(error)?.status === 404) return `${CHANGE}.errorForbidden`;
  return `${CHANGE}.errorUnknown`;
}

/**
 * Blocks an approved server or unblocks a blocked one, with a reason, for
 * people who may approve servers. Blocking stops every call to its tools at
 * once; unblocking serves what it served before. The dialog keeps the
 * version it was opened for, so a change meanwhile is refused (`412`).
 * @param props The server whose status the action changes.
 * @returns The button and its dialog, or nothing without the permission or for another status.
 */
export function ServerStatusAction({ server: current }: IServerStatusActionProps): ReactElement | null {
  const i18n = useI18n();
  const { permissions: granted } = usePlatform();
  const confirmation = useConfirmation(current);
  const [reason, setReason] = useState("");
  const [isSubmitted, setIsSubmitted] = useState(false);
  const change = useChangeServerStatus({ reason, onChanged: confirmation.close });
  if (!granted.has(PERMISSIONS.approveServers)) return null;
  if (current.status !== "approved" && current.status !== "blocked") return null;
  return (
    <Dialog
      open={confirmation.isOpen}
      onOpenChange={(next) => {
        // While the request runs the dialog stays open. Once it closed, it opens again, also while the servers are read again.
        if (change.isPending && !next) return;
        change.reset();
        setReason("");
        setIsSubmitted(false);
        if (next) confirmation.open();
        else confirmation.close();
      }}
    >
      <DialogTrigger asChild>
        <Button variant={current.status === "approved" ? "danger" : "secondary"}>
          {i18n.fixed(`${CHANGE}.${current.status === "approved" ? "block" : "unblock"}`)}
        </Button>
      </DialogTrigger>
      <DialogContent closeLabel={i18n.t(`${CHANGE}.close`)}>
        <ServerStatusActionForm
          {...{ confirmation, reason, setReason, isSubmitted, setIsSubmitted, change }}
        />
      </DialogContent>
    </Dialog>
  );
}

/** The form of the dialog: the reason, a refusal, and cancel or confirm. */
function ServerStatusActionForm(props: IServerStatusActionFormProps) {
  const { confirmation, reason, setReason, isSubmitted, setIsSubmitted, change } = props;
  const server = confirmation.target;
  const i18n = useI18n();
  const isBlocking = server.status === "approved";
  const key = isBlocking ? "block" : "unblock";
  const isReasonMissing = isSubmitted && reason.trim() === "";
  const submit = (event: FormEvent) => {
    event.preventDefault();
    // The second click of a double click arrives while the dialog closes.
    if (!confirmation.isOpen) return;
    setIsSubmitted(true);
    if (reason.trim() === "") return;
    change.mutate(server);
  };
  return (
    <form onSubmit={submit} noValidate className={DIALOG_FORM_CLASS}>
      <DialogHeader>
        <DialogTitle>{i18n.t(`${CHANGE}.${key}Title`, { name: server.name })}</DialogTitle>
        <DialogDescription>{i18n.fixed(`${CHANGE}.${key}Description`)}</DialogDescription>
      </DialogHeader>
      <DialogBody className={STACK_CLASS}>
        <Field
          label={i18n.fixed(`${CHANGE}.reason`)}
          description={i18n.fixed(`${CHANGE}.reasonDescription`)}
          error={isReasonMissing ? i18n.fixed(`${CHANGE}.reasonRequired`) : undefined}
          required
        >
          <Textarea value={reason} maxLength={500} onChange={(event) => setReason(event.target.value)} />
        </Field>
        {change.isError ? (
          <Alert tone="danger" role="alert" title={i18n.fixed(`${CHANGE}.failedTitle`)}>
            {i18n.fixed(refusalKeyOf(change.error))}
          </Alert>
        ) : null}
      </DialogBody>
      <ServerStatusActionButtons isBlocking={isBlocking} change={change} onCancel={confirmation.close} />
    </form>
  );
}

/** Cancel, and the confirmation of the block or unblock. */
function ServerStatusActionButtons({
  isBlocking,
  change,
  onCancel,
}: {
  readonly isBlocking: boolean;
  readonly change: ReturnType<typeof useChangeServerStatus>;
  readonly onCancel: () => void;
}) {
  const i18n = useI18n();
  return (
    <DialogFooter>
      <Button
        variant="secondary"
        disabled={change.isPending}
        onClick={() => {
          change.reset();
          onCancel();
        }}
      >
        {i18n.fixed(`${CHANGE}.cancel`)}
      </Button>
      <Button type="submit" variant={isBlocking ? "danger" : "primary"} isLoading={change.isPending}>
        {i18n.fixed(`${CHANGE}.${isBlocking ? "block" : "unblock"}Confirm`)}
      </Button>
    </DialogFooter>
  );
}
