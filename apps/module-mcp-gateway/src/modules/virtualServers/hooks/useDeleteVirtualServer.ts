import type { IVersionedVirtualServer } from "@fundusstack/mcp-gateway-sdk";
import { mcpGatewayQueryKey, useMcpGatewayClient, valueOrThrow } from "@fundusstack/mcp-gateway-sdk/react";
import { usePlatform } from "@fundusstack/module-sdk";
import { type UseMutationResult, useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { useI18n } from "../../../hooks/useI18n.ts";

/** Texts of `pages.virtualServers.detail`. */
const DETAIL = "pages.virtualServers.detail";

/**
 * Deletes the virtual server it is called with, at the version it is given,
 * and opens the list of virtual servers.
 * @param onDeleted Called once the gateway took the deletion.
 * @returns The mutation that deletes a virtual server.
 */
export function useDeleteVirtualServer(
  onDeleted: () => void,
): UseMutationResult<void, Error, IVersionedVirtualServer> {
  const i18n = useI18n();
  const { notifications } = usePlatform();
  const { client, ...scope } = useMcpGatewayClient();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const path = useConsolePath();
  return useMutation({
    mutationFn: async (target: IVersionedVirtualServer) =>
      valueOrThrow(await client.virtualServers.delete(target.id, { ifMatch: target.etag })),
    onSuccess: async (_, target) => {
      onDeleted();
      queryClient.removeQueries({
        queryKey: mcpGatewayQueryKey(scope, "virtual-servers", "get", target.id),
      });
      await queryClient.invalidateQueries({ queryKey: mcpGatewayQueryKey(scope, "virtual-servers", "page") });
      notifications.toast({
        title: i18n.t(`${DETAIL}.deleted`, { name: target.name }),
        tone: "success",
      });
      await navigate({ to: path(consoleAreas.virtualServers) });
    },
  });
}
