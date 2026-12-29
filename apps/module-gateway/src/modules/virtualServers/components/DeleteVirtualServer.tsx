import type { IVersionedVirtualServer } from "@fundusstack/gateway-sdk";
import {
  Alert,
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
  Button,
} from "@fundusstack/module-sdk/components";
import { useState, type ReactElement } from "react";
import { useI18n } from "../../../hooks/useI18n.ts";
import { apiErrorOf } from "@fundusstack/gateway-sdk/react";
import { useDeleteVirtualServer } from "../hooks/useDeleteVirtualServer.ts";
import { mcpUrlOf } from "../services/mcpUrlOf.ts";

/** Texts of `pages.virtualServers.detail`. */
const DETAIL = "pages.virtualServers.detail";

/**
 * Deletes the virtual server after a confirmation that names it and its
 * URL, with the `ETag` it was read with; the dialog stays open while the
 * request runs and says when it failed.
 * @param props The virtual server as it was read.
 * @returns The delete button and its dialog.
 */
export function DeleteVirtualServer({
  virtualServer: current,
}: {
  readonly virtualServer: IVersionedVirtualServer;
}): ReactElement {
  const i18n = useI18n();
  // The version the dialog was opened for: a refetch while it is open must not change what is deleted.
  const [confirming, setConfirming] = useState<IVersionedVirtualServer | undefined>(undefined);
  const virtualServer = confirming ?? current;
  const remove = useDeleteVirtualServer(() => setConfirming(undefined));
  return (
    <AlertDialog
      open={confirming !== undefined}
      onOpenChange={(next) => {
        // While the request runs the dialog stays as it is.
        if (remove.isPending) return;
        remove.reset();
        setConfirming(next ? current : undefined);
      }}
    >
      <AlertDialogTrigger asChild>
        <Button variant="danger">{i18n.fixed(`${DETAIL}.delete`)}</Button>
      </AlertDialogTrigger>
      <DeleteVirtualServerContent virtualServer={virtualServer} remove={remove} />
    </AlertDialog>
  );
}

/** The confirmation: what is deleted, why the last attempt failed, and the buttons. */
function DeleteVirtualServerContent({
  virtualServer,
  remove,
}: {
  readonly virtualServer: IVersionedVirtualServer;
  readonly remove: ReturnType<typeof useDeleteVirtualServer>;
}) {
  const i18n = useI18n();
  return (
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>{i18n.t(`${DETAIL}.deleteTitle`, { name: virtualServer.name })}</AlertDialogTitle>
        <AlertDialogDescription>
          {i18n.t(`${DETAIL}.deleteDescription`, {
            url: mcpUrlOf(window.location.origin, virtualServer.slug),
          })}
        </AlertDialogDescription>
      </AlertDialogHeader>
      {remove.isError ? (
        <Alert tone="danger" role="alert" title={i18n.fixed(`${DETAIL}.deleteFailedTitle`)}>
          {i18n.fixed(
            apiErrorOf(remove.error)?.status === 412
              ? "pages.virtualServers.form.errorChanged"
              : "pages.virtualServers.form.errorUnknown",
          )}
        </Alert>
      ) : null}
      <AlertDialogFooter>
        <AlertDialogCancel disabled={remove.isPending}>
          {i18n.fixed(`${DETAIL}.deleteCancel`)}
        </AlertDialogCancel>
        <Button variant="danger" isLoading={remove.isPending} onClick={() => remove.mutate(virtualServer)}>
          {i18n.fixed(`${DETAIL}.deleteConfirm`)}
        </Button>
      </AlertDialogFooter>
    </AlertDialogContent>
  );
}
