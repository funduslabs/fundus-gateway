import type { IServerCredentialsChanges } from "@fundusstack/mcp-gateway-sdk";
import { mcpGatewayQueryKey, useMcpGatewayClient, valueOrThrow } from "@fundusstack/mcp-gateway-sdk/react";
import { usePlatform } from "@fundusstack/module-sdk";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useI18n } from "../../../hooks/useI18n.ts";
import { apiErrorOf } from "@fundusstack/mcp-gateway-sdk/react";

/** Texts of `pages.servers.credentials`. */
const CREDENTIALS = "pages.servers.credentials";

/** The server whose credentials are saved, at the version they were read. */
interface IUseSaveServerCredentialsArgs {
  /** The server. */
  readonly serverId: string;
  /** The `ETag` of the credentials the form was filled from. */
  readonly etag: string;
}

/**
 * Saves the credentials of a server at the version they were read with;
 * when another change won (`412`), the credentials are read again.
 * @param args The server and the version of its credentials.
 * @returns The mutation that saves the credentials.
 */
export function useSaveServerCredentials({ serverId, etag }: IUseSaveServerCredentialsArgs) {
  const i18n = useI18n();
  const { notifications } = usePlatform();
  const { client, ...scope } = useMcpGatewayClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (changes: IServerCredentialsChanges) =>
      valueOrThrow(await client.servers.updateCredentials(serverId, changes, { ifMatch: etag })),
    onSuccess: async (saved) => {
      queryClient.setQueryData(mcpGatewayQueryKey(scope, "servers", "credentials", serverId), saved);
      await queryClient.invalidateQueries({ queryKey: mcpGatewayQueryKey(scope, "servers") });
      await queryClient.invalidateQueries({ queryKey: mcpGatewayQueryKey(scope, "approvals") });
      notifications.toast({ title: i18n.t(`${CREDENTIALS}.saved`), tone: "success" });
    },
    // Another change won: read the configuration again.
    onError: (error) => {
      if (apiErrorOf(error)?.status === 412)
        void queryClient.invalidateQueries({
          queryKey: mcpGatewayQueryKey(scope, "servers", "credentials", serverId),
        });
    },
  });
}
