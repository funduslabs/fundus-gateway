import type { McpGatewayQueryScope } from "../interfaces/McpGatewayQueryScope.ts";

/**
 * The query key of the gateway's answers to one principal in one tenant,
 * followed by the resource and the request:
 * `["fundus-mcp-gateway", tenantId, principalId, "me", …]`. Invalidate
 * `mcpGatewayQueryKey(scope)` to refetch everything,
 * `mcpGatewayQueryKey(scope, "servers")` for one resource.
 */
export function mcpGatewayQueryKey(
  scope: McpGatewayQueryScope,
  ...parts: readonly unknown[]
): readonly unknown[] {
  return ["fundus-mcp-gateway", scope.tenantId, scope.principalId, ...parts];
}
