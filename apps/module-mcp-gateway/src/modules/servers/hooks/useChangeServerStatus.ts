import type { IVersionedServer } from "@fundusstack/mcp-gateway-sdk";
import { mcpGatewayQueryKey, useMcpGatewayClient, valueOrThrow } from "@fundusstack/mcp-gateway-sdk/react";
import { usePlatform } from "@fundusstack/module-sdk";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useI18n } from "../../../hooks/useI18n.ts";
import { apiErrorOf } from "@fundusstack/mcp-gateway-sdk/react";

/** Texts of `pages.servers.statusChange`. */
const CHANGE = "pages.servers.statusChange";

/** Why the status changes and what to do once it changed. */
interface IUseChangeServerStatusArgs {
  /** The reason as entered; it is trimmed. */
  readonly reason: string;
  /** Called once the gateway took the change. */
  readonly onChanged: () => void;
}

/**
 * Blocks the approved server it is called with or unblocks a blocked one,
 * at the version it is given. When another change won (`412`, `409`), the
 * servers are read again.
 * @param args The reason and what to do once the status changed.
 * @returns The mutation that changes the status.
 */
export function useChangeServerStatus({ reason, onChanged }: IUseChangeServerStatusArgs) {
  const i18n = useI18n();
  const { notifications } = usePlatform();
  const { client, ...scope } = useMcpGatewayClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (target: IVersionedServer) =>
      valueOrThrow(
        await client.servers.update(
          target.id,
          { status: target.status === "approved" ? "blocked" : "approved", reason: reason.trim() },
          { ifMatch: target.etag },
        ),
      ),
    onSuccess: async (changed) => {
      onChanged();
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
      if (apiErrorOf(error)?.status === 412 || apiErrorOf(error)?.status === 409)
        void queryClient.invalidateQueries({ queryKey: mcpGatewayQueryKey(scope, "servers") });
    },
  });
}
