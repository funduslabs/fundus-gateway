import { mcpGatewayQueryKey, type McpGatewayQueryScope } from "@fundusstack/mcp-gateway-sdk/react";
import { type UseQueryResult, useQuery } from "@tanstack/react-query";

/**
 * A test aid: a query of the gateway's answers of the session `scope`, under
 * the key of its servers, read by `read`, so a test can count how often an
 * invalidation refetches them.
 * @param scope The session whose answers the query is one of.
 * @param read Reads the answer; a test counts its calls.
 * @returns The query.
 */
export function useGatewayProbeQuery(
  scope: McpGatewayQueryScope,
  read: () => number,
): UseQueryResult<number> {
  return useQuery({ queryKey: [...mcpGatewayQueryKey(scope), "servers"], queryFn: read });
}
