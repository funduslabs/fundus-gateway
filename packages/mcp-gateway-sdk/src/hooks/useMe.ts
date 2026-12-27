import { err } from "@fundusstack/platform-sdk/core";
import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import { gatewayError } from "../errors/gatewayError.ts";
import type { ICaller } from "../interfaces/ICaller.ts";
import { mcpGatewayQueryKey } from "../services/mcpGatewayQueryKey.ts";
import { useMcpGatewayClient } from "./useMcpGatewayClient.ts";
import { valueOrThrow } from "../services/valueOrThrow.ts";

/**
 * The caller as the gateway sees it (`GET /v1/me`). An answer for another
 * principal or tenant than the provider's (the session changed while the
 * request ran) fails with `unauthenticated` instead of entering the cache
 * under the provider's key.
 *
 * @returns The query of the caller; `apiErrorOf(query.error)` tells why it failed.
 */
export function useMe(): UseQueryResult<ICaller> {
  const { client, ...scope } = useMcpGatewayClient();
  return useQuery({
    queryKey: mcpGatewayQueryKey(scope, "me", "get"),
    queryFn: async ({ signal }) => {
      const caller = valueOrThrow(await client.me.get({ signal }));
      if (caller.id !== scope.principalId || caller.tenantId !== scope.tenantId) {
        return valueOrThrow(
          err(
            gatewayError("unauthenticated", "The gateway answered for another session than the provider's."),
          ),
        );
      }
      return caller;
    },
    // Never the data of another key, which may belong to another principal.
    placeholderData: () => undefined,
  });
}
