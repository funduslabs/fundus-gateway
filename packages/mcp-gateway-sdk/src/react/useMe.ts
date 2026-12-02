import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import type { Caller } from "../interfaces/Caller.ts";
import { mcpGatewayQueryKey } from "./mcpGatewayQueryKey.ts";
import { useMcpGatewayClient } from "./useMcpGatewayClient.ts";

/** The caller as the gateway sees it (`GET /v1/me`). */
export function useMe(): UseQueryResult<Caller> {
  const { client, ...scope } = useMcpGatewayClient();
  return useQuery({
    queryKey: mcpGatewayQueryKey(scope, "me", "get"),
    queryFn: ({ signal }) => client.me.get({ signal }),
    // Never the data of another key, which may belong to another principal.
    placeholderData: () => undefined,
  });
}
