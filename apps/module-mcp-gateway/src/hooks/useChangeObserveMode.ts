import type { IVersionedServer } from "@fundusstack/mcp-gateway-sdk";
import { mcpGatewayQueryKey, useMcpGatewayClient, valueOrThrow } from "@fundusstack/mcp-gateway-sdk/react";
import { usePlatform } from "@fundusstack/module-sdk";
import { type UseMutationResult, useMutation, useQueryClient } from "@tanstack/react-query";
import { useI18n } from "./useI18n.ts";
import { apiErrorOf } from "@fundusstack/mcp-gateway-sdk/react";
import { refetchAccess } from "../services/refetchAccess.ts";

/** Texts of `pages.access.observe`. */
const OBSERVE = "pages.access.observe";

/**
 * Switches observe mode of the server it is called with, at the version it
 * is given: a change meanwhile is refused (`412`) and refetches the servers.
 * @param onChanged Called once the gateway took the change.
 * @returns The mutation that switches observe mode.
 */
export function useChangeObserveMode(
  onChanged: () => void,
): UseMutationResult<IVersionedServer, Error, IVersionedServer> {
  const i18n = useI18n();
  const { notifications } = usePlatform();
  const { client, ...scope } = useMcpGatewayClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (target: IVersionedServer) =>
      valueOrThrow(
        await client.servers.update(target.id, { isObserved: !target.isObserved }, { ifMatch: target.etag }),
      ),
    onSuccess: async (changed) => {
      onChanged();
      queryClient.setQueryData(mcpGatewayQueryKey(scope, "servers", "get", changed.id), changed);
      notifications.toast({
        title: i18n.t(changed.isObserved ? `${OBSERVE}.switchedOn` : `${OBSERVE}.switchedOff`, {
          name: changed.name,
        }),
        tone: "success",
      });
      await refetchAccess(queryClient, scope);
    },
    onError: (error) => {
      if (apiErrorOf(error)?.status === 412)
        void queryClient.invalidateQueries({ queryKey: mcpGatewayQueryKey(scope, "servers") });
    },
  });
}
