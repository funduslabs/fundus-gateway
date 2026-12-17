import { mcpGatewayQueryKey, useMcpGatewayClient, valueOrThrow } from "@fundusstack/mcp-gateway-sdk/react";
import { usePlatform } from "@fundusstack/module-sdk";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useI18n } from "../../../hooks/useI18n.ts";

/** Texts of `pages.connections`. */
const TEXTS = "pages.connections";

/** The connection to revoke and what to do once it is revoked. */
interface IUseRevokeConnectionArgs {
  /** The connection. */
  readonly connectionId: string;
  /** The name of its server, for the toast. */
  readonly serverName: string;
  /** Called once the gateway took the revocation. */
  readonly onRevoked: () => void;
}

/**
 * Revokes a connection at its current version: a connection renewed
 * meanwhile is read again.
 * @param args The connection, its server's name and what to do once it is revoked.
 * @returns The mutation that revokes the connection.
 */
export function useRevokeConnection({ connectionId, serverName, onRevoked }: IUseRevokeConnectionArgs) {
  const i18n = useI18n();
  const { notifications } = usePlatform();
  const { client, ...scope } = useMcpGatewayClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      // The revocation names the version it confirms; a connection renewed meanwhile is read again.
      const current = valueOrThrow(await client.connections.get(connectionId));
      valueOrThrow(await client.connections.delete(connectionId, { ifMatch: current.etag }));
    },
    onSuccess: async () => {
      onRevoked();
      await queryClient.invalidateQueries({ queryKey: mcpGatewayQueryKey(scope, "connections", "page") });
      notifications.toast({
        title: i18n.t(`${TEXTS}.revoked`, { name: serverName }),
        tone: "success",
      });
    },
  });
}
