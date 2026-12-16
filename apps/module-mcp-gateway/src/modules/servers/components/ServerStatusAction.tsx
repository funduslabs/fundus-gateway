import { isFundusError } from "../../../services/isFundusError.ts";
import { permissions } from "@fundusstack/mcp-gateway-contracts";
import type { VersionedServer } from "@fundusstack/mcp-gateway-sdk";
import { mcpGatewayQueryKey, useMcpGatewayClient } from "@fundusstack/mcp-gateway-sdk/react";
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
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { type FormEvent, useState } from "react";
import { useI18n } from "../../../providers/i18n.tsx";

/** Texts of `pages.servers.statusChange`. */
const CHANGE = "pages.servers.statusChange";

/** The message of a refused status change, naming the next step. */
function refusalKeyOf(error: unknown): string {
  if (isFundusError(error) && error.status === 412) return `${CHANGE}.errorChanged`;
  if (isFundusError(error) && error.code === "server_status_transition_forbidden")
    return `${CHANGE}.errorTransition`;
  if (isFundusError(error) && error.status === 404) return `${CHANGE}.errorForbidden`;
  return `${CHANGE}.errorUnknown`;
}

/**
 * Blocks an approved server or unblocks a blocked one, with a reason, for
 * people who may approve servers. Blocking stops every call to its tools at
 * once; unblocking serves what it served before. The dialog keeps the
 * version it was opened for, so a change meanwhile is refused (`412`).
 */
export function ServerStatusAction({ server: current }: { readonly server: VersionedServer }) {
  const i18n = useI18n();
  const { notifications, permissions: granted } = usePlatform();
  const { client, ...scope } = useMcpGatewayClient();
  const queryClient = useQueryClient();
  const [confirming, setConfirming] = useState<VersionedServer | undefined>(undefined);
  const [reason, setReason] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const server = confirming ?? current;
  const block = server.status === "approved";
  const change = useMutation({
    mutationFn: (target: VersionedServer) =>
      client.servers.update(
        target.id,
        { status: target.status === "approved" ? "blocked" : "approved", reason: reason.trim() },
        { ifMatch: target.etag },
      ),
    onSuccess: async (changed) => {
      setConfirming(undefined);
      queryClient.setQueryData(mcpGatewayQueryKey(scope, "servers", "get", changed.id), changed);
      await queryClient.invalidateQueries({ queryKey: mcpGatewayQueryKey(scope, "servers") });
      await queryClient.invalidateQueries({ queryKey: mcpGatewayQueryKey(scope, "virtual-servers") });
      notifications.toast({
        title: i18n.t(changed.status === "blocked" ? `${CHANGE}.blocked` : `${CHANGE}.unblocked`, {
          name: changed.name,
        }),
        tone: "success",
      });
    },
    // Another change won: read the server again, so the dialog opened next is for its new version.
    onError: (error) => {
      if (isFundusError(error) && (error.status === 412 || error.status === 409))
        void queryClient.invalidateQueries({ queryKey: mcpGatewayQueryKey(scope, "servers") });
    },
  });
  if (!granted.has(permissions.approveServers)) return null;
  if (current.status !== "approved" && current.status !== "blocked") return null;
  const reasonError = submitted && reason.trim() === "" ? i18n.t(`${CHANGE}.reasonRequired`) : undefined;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (reason.trim() === "") return;
    change.mutate(server);
  };
  const key = block ? "block" : "unblock";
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
        <form onSubmit={submit} noValidate>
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
          <DialogFooter>
            <Button
              variant="secondary"
              disabled={change.isPending}
              onClick={() => {
                change.reset();
                setConfirming(undefined);
              }}
            >
              {i18n.t(`${CHANGE}.cancel`)}
            </Button>
            <Button type="submit" variant={block ? "danger" : "primary"} isLoading={change.isPending}>
              {i18n.t(`${CHANGE}.${key}Confirm`)}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
