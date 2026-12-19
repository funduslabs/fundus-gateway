import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import type { IVersionedServer } from "@fundusstack/mcp-gateway-sdk";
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
} from "@fundusstack/ui";
import { type FormEvent, useState } from "react";
import { useI18n } from "../../../hooks/useI18n.ts";
import { apiErrorOf } from "@fundusstack/mcp-gateway-sdk/react";
import { useChangeServerStatus } from "../hooks/useChangeServerStatus.ts";
import type { IServerStatusActionProps } from "../interfaces/IServerStatusActionProps.ts";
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
export function ServerStatusAction({ server: current }: IServerStatusActionProps) {
  const i18n = useI18n();
  const { permissions: granted } = usePlatform();
  const [confirming, setConfirming] = useState<IVersionedServer | undefined>(undefined);
  const [reason, setReason] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const server = confirming ?? current;
  const change = useChangeServerStatus({ reason, onChanged: () => setConfirming(undefined) });
  if (!granted.has(PERMISSIONS.approveServers)) return null;
  if (current.status !== "approved" && current.status !== "blocked") return null;
  return (
    <Dialog
      open={confirming !== undefined}
      onOpenChange={(next) => {
        // While the request runs the dialog stays as it is.
        if (change.isPending) return;
        change.reset();
        setReason("");
        setSubmitted(false);
        setConfirming(next ? current : undefined);
      }}
    >
      <DialogTrigger asChild>
        <Button variant={current.status === "approved" ? "danger" : "secondary"}>
          {i18n.t(`${CHANGE}.${current.status === "approved" ? "block" : "unblock"}`)}
        </Button>
      </DialogTrigger>
      <DialogContent closeLabel={i18n.t(`${CHANGE}.close`)}>
        <ServerStatusActionForm
          {...{ server, reason, setReason, submitted, setSubmitted, change }}
          onCancel={() => setConfirming(undefined)}
        />
      </DialogContent>
    </Dialog>
  );
}

/** What the form of the dialog shows and changes. */
interface ServerStatusActionFormProps {
  /** The server at the version the dialog was opened for. */
  readonly server: IVersionedServer;
  /** The reason as entered. */
  readonly reason: string;
  /** Changes the reason. */
  readonly setReason: (reason: string) => void;
  /** Whether the form was submitted once. */
  readonly submitted: boolean;
  /** Marks the form as submitted. */
  readonly setSubmitted: (submitted: boolean) => void;
  /** The mutation that changes the status. */
  readonly change: ReturnType<typeof useChangeServerStatus>;
  /** Closes the dialog. */
  readonly onCancel: () => void;
}

/** The form of the dialog: the reason, a refusal, and cancel or confirm. */
function ServerStatusActionForm(props: ServerStatusActionFormProps) {
  const { server, reason, setReason, submitted, setSubmitted, change, onCancel } = props;
  const i18n = useI18n();
  const block = server.status === "approved";
  const key = block ? "block" : "unblock";
  const reasonError = submitted && reason.trim() === "" ? i18n.t(`${CHANGE}.reasonRequired`) : undefined;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (reason.trim() === "") return;
    change.mutate(server);
  };
  return (
    <form onSubmit={submit} noValidate className={DIALOG_FORM_CLASS}>
      <DialogHeader>
        <DialogTitle>{i18n.t(`${CHANGE}.${key}Title`, { name: server.name })}</DialogTitle>
        <DialogDescription>{i18n.t(`${CHANGE}.${key}Description`)}</DialogDescription>
      </DialogHeader>
      <DialogBody>
        <Field
          label={i18n.t(`${CHANGE}.reason`)}
          description={i18n.t(`${CHANGE}.reasonDescription`)}
          error={reasonError}
          required
        >
          <Textarea value={reason} maxLength={500} onChange={(event) => setReason(event.target.value)} />
        </Field>
        {change.isError ? (
          <Alert tone="danger" role="alert" title={i18n.t(`${CHANGE}.failedTitle`)}>
            {i18n.t(refusalKeyOf(change.error))}
          </Alert>
        ) : null}
      </DialogBody>
      <ServerStatusActionButtons block={block} change={change} onCancel={onCancel} />
    </form>
  );
}

/** Cancel, and the confirmation of the block or unblock. */
function ServerStatusActionButtons({
  block,
  change,
  onCancel,
}: {
  readonly block: boolean;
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
        {i18n.t(`${CHANGE}.cancel`)}
      </Button>
      <Button type="submit" variant={block ? "danger" : "primary"} isLoading={change.isPending}>
        {i18n.t(`${CHANGE}.${block ? "block" : "unblock"}Confirm`)}
      </Button>
    </DialogFooter>
  );
}
