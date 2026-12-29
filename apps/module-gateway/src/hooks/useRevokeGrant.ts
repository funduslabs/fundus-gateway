import { useGatewayClient, valueOrThrow } from "@fundusstack/gateway-sdk/react";
import { usePlatform } from "@fundusstack/module-sdk";
import { type UseMutationResult, useMutation, useQueryClient } from "@tanstack/react-query";
import { useI18n } from "./useI18n.ts";
import { refetchAccess } from "../services/refetchAccess.ts";
import type { IUseRevokeGrantArgs } from "../interfaces/IUseRevokeGrantArgs.ts";

/** Texts of `pages.access.grants`. */
const GRANTS = "pages.access.grants";

/**
 * Revokes a grant. It reads the grant's current `ETag` first, so a grant
 * left `revoking` is revoked again with it, and refetches access also when
 * the revocation fails.
 * @param args The grant and what to do once it is revoked.
 * @returns The mutation that revokes the grant.
 */
export function useRevokeGrant({
  grantId,
  onRevoked,
  flow,
}: IUseRevokeGrantArgs): UseMutationResult<void, Error, void> {
  const i18n = useI18n();
  const { notifications } = usePlatform();
  const { client, ...scope } = useGatewayClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: flow.track(async () => {
      const current = valueOrThrow(await client.permissions.get(grantId));
      valueOrThrow(await client.permissions.delete(grantId, { ifMatch: current.etag }));
    }),
    onSuccess: async () => {
      onRevoked();
      notifications.toast({ title: i18n.t(`${GRANTS}.revoked`), tone: "success" });
      await refetchAccess(queryClient, scope);
    },
    onError: () => void refetchAccess(queryClient, scope),
  });
}
