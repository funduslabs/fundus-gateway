import { FundusError } from "@fundusstack/core";
import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import type { Caller } from "../interfaces/Caller.ts";
import { mcpGatewayQueryKey } from "./mcpGatewayQueryKey.ts";
import { useMcpGatewayClient } from "./useMcpGatewayClient.ts";

/**
 * The caller as the gateway sees it (`GET /v1/me`). An answer for another
 * principal or tenant than the provider's (the session changed while the
 * request ran) fails with `unauthenticated` instead of entering the cache
 * under the provider's key.
 */
export function useMe(): UseQueryResult<Caller> {
  const { client, ...scope } = useMcpGatewayClient();
  return useQuery({
    queryKey: mcpGatewayQueryKey(scope, "me", "get"),
    queryFn: async ({ signal }) => {
      const caller = await client.me.get({ signal });
      if (caller.id !== scope.principalId || caller.tenantId !== scope.tenantId) {
        throw new FundusError(
          "unauthenticated",
          "The gateway answered for another session than the provider's.",
          {
            status: 401,
          },
        );
      }
      return caller;
    },
    // Never the data of another key, which may belong to another principal.
    placeholderData: () => undefined,
  });
}
