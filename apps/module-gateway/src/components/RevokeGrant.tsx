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
import { useUsageFlow } from "@fundusstack/module-sdk";
import { type ReactElement, useState } from "react";
import { useI18n } from "../hooks/useI18n.ts";
import { useRevokeGrant } from "../hooks/useRevokeGrant.ts";
import type { IRevokeGrantProps } from "../interfaces/IRevokeGrantProps.ts";
import { apiErrorOf } from "@fundusstack/gateway-sdk/react";
import { PrincipalName } from "./PrincipalName.tsx";

/** Texts of `pages.access.grants`. */
const GRANTS = "pages.access.grants";

/** The message of a refused revocation, naming the next step. */
function refusalKeyOf(error: unknown): string {
  if (apiErrorOf(error)?.code === "relationships_not_applied") return `${GRANTS}.errorNotApplied`;
  if (apiErrorOf(error)?.status === 412) return `${GRANTS}.errorChanged`;
  if (apiErrorOf(error)?.status === 404) return `${GRANTS}.errorGone`;
  return `${GRANTS}.errorUnknown`;
}

/**
 * Revokes a grant after a confirmation that names who loses what. It reads
 * the grant's current `ETag` first, so a grant left `revoking` is revoked
 * again with it.
 * @param props The grant, and the name of its tool, `null` for a whole server.
 * @returns The revoke button and its confirmation.
 */
export function RevokeGrant({ grant, toolName }: IRevokeGrantProps): ReactElement {
  const i18n = useI18n();
  const [isOpen, setIsOpen] = useState(false);
  const flow = useUsageFlow({ flow: "change_access", isOpen });
  const revoke = useRevokeGrant({ grantId: grant.id, onRevoked: () => setIsOpen(false), flow });
  return (
    <AlertDialog
      open={isOpen}
      onOpenChange={(next) => {
        if (revoke.isPending) return;
        revoke.reset();
        setIsOpen(next);
      }}
    >
      <AlertDialogTrigger asChild>
        <Button variant="secondary" size="sm">
          {i18n.fixed(`${GRANTS}.revoke`)}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <RevokeGrantHeader grant={grant} toolName={toolName} />
        {revoke.isError ? (
          <Alert tone="danger" role="alert" title={i18n.fixed(`${GRANTS}.revokeFailedTitle`)}>
            {i18n.fixed(refusalKeyOf(revoke.error))}
          </Alert>
        ) : null}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={revoke.isPending}>{i18n.fixed(`${GRANTS}.cancel`)}</AlertDialogCancel>
          <Button variant="danger" isLoading={revoke.isPending} onClick={() => revoke.mutate()}>
            {i18n.fixed(`${GRANTS}.revokeConfirm`)}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** The confirmation's title and who loses what. */
function RevokeGrantHeader({ grant, toolName }: IRevokeGrantProps) {
  const i18n = useI18n();
  return (
    <AlertDialogHeader>
      <AlertDialogTitle>{i18n.fixed(`${GRANTS}.revokeTitle`)}</AlertDialogTitle>
      <AlertDialogDescription>
        <PrincipalName principal={grant.subject} />{" "}
        {toolName === null
          ? i18n.t(`${GRANTS}.revokeServer`, {
              access: i18n.t(`pages.access.accessKind.${grant.access}`),
            })
          : i18n.t(`${GRANTS}.revokeTool`, { tool: toolName })}
      </AlertDialogDescription>
    </AlertDialogHeader>
  );
}
