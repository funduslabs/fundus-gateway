import { useMcpGatewayClient, valueOrThrow } from "@fundusstack/mcp-gateway-sdk/react";
import { usePlatform } from "@fundusstack/module-sdk";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useI18n } from "./useI18n.ts";
import { refetchAccess } from "../services/refetchAccess.ts";

/** Texts of `pages.access.grants`. */
const GRANTS = "pages.access.grants";

/** The grant to revoke and what to do once it is revoked. */
interface IUseRevokeGrantArgs {
  /** The grant. */
  readonly grantId: string;
  /** Called once the gateway took the revocation. */
  readonly onRevoked: () => void;
}

/**
 * Revokes a grant. It reads the grant's current `ETag` first, so a grant
 * left `revoking` is revoked again with it, and refetches access also when
 * the revocation fails.
 * @param args The grant and what to do once it is revoked.
 * @returns The mutation that revokes the grant.
 */
export function useRevokeGrant({ grantId, onRevoked }: IUseRevokeGrantArgs) {
  const i18n = useI18n();
  const { notifications } = usePlatform();
  const { client, ...scope } = useMcpGatewayClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const current = valueOrThrow(await client.permissions.get(grantId));
      valueOrThrow(await client.permissions.delete(grantId, { ifMatch: current.etag }));
    },
    onSuccess: async () => {
      onRevoked();
      notifications.toast({ title: i18n.t(`${GRANTS}.revoked`), tone: "success" });
      await refetchAccess(queryClient, scope);
    },
    onError: () => void refetchAccess(queryClient, scope),
  });
}
