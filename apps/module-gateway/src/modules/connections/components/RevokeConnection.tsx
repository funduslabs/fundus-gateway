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
import { type ReactElement, useState } from "react";
import { useI18n } from "../../../hooks/useI18n.ts";
import { useRevokeConnection } from "../hooks/useRevokeConnection.ts";
import type { IRevokeConnectionProps } from "../interfaces/IRevokeConnectionProps.ts";

/** Texts of `pages.connections`. */
const TEXTS = "pages.connections";

/**
 * Revokes a connection after a confirmation that names its server; the
 * dialog stays open while the request runs and says when it failed.
 * @param props The connection.
 * @returns The button and its dialog.
 */
export function RevokeConnection({ connection }: IRevokeConnectionProps): ReactElement {
  const i18n = useI18n();
  const [isOpen, setIsOpen] = useState(false);
  const revoke = useRevokeConnection({
    connectionId: connection.id,
    serverName: connection.serverName,
    onRevoked: () => setIsOpen(false),
  });
  return (
    <AlertDialog
      open={isOpen}
      onOpenChange={(next) => {
        // While the request runs the dialog stays as it is.
        if (revoke.isPending) return;
        revoke.reset();
        setIsOpen(next);
      }}
    >
      <AlertDialogTrigger asChild>
        <Button variant="danger">{i18n.fixed(`${TEXTS}.revoke`)}</Button>
      </AlertDialogTrigger>
      <RevokeConnectionContent connection={connection} revoke={revoke} />
    </AlertDialog>
  );
}

/** The confirmation of a revocation, with why the last attempt failed. */
function RevokeConnectionContent({
  connection,
  revoke,
}: IRevokeConnectionProps & { readonly revoke: ReturnType<typeof useRevokeConnection> }) {
  const i18n = useI18n();
  return (
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>{i18n.t(`${TEXTS}.revokeTitle`, { name: connection.serverName })}</AlertDialogTitle>
        <AlertDialogDescription>{i18n.fixed(`${TEXTS}.revokeDescription`)}</AlertDialogDescription>
      </AlertDialogHeader>
      {revoke.isError ? (
        <Alert tone="danger" role="alert" title={i18n.fixed(`${TEXTS}.revokeFailedTitle`)}>
          {i18n.fixed(`${TEXTS}.revokeFailed`)}
        </Alert>
      ) : null}
      <AlertDialogFooter>
        <AlertDialogCancel disabled={revoke.isPending}>
          {i18n.fixed(`${TEXTS}.revokeCancel`)}
        </AlertDialogCancel>
        <Button variant="danger" isLoading={revoke.isPending} onClick={() => revoke.mutate()}>
          {i18n.fixed(`${TEXTS}.revokeConfirm`)}
        </Button>
      </AlertDialogFooter>
    </AlertDialogContent>
  );
}
