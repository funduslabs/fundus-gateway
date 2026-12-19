import type { IMcpGatewayQueryScope } from "../interfaces/IMcpGatewayQueryScope.ts";

/**
 * The query key of the gateway's answers to one principal in one tenant,
 * followed by the resource and the request:
 * `["fundus-mcp-gateway", tenantId, principalId, "me", …]`. Invalidate
 * `mcpGatewayQueryKey(scope)` to refetch everything,
 * `mcpGatewayQueryKey(scope, "servers")` for one resource.
 *
 * @param scope - The tenant and principal of the session.
 * @param parts - The resource and the request, e.g. `"servers", "get", id`; none for every answer of the scope.
 * @returns The query key.
 */
export function mcpGatewayQueryKey(
  scope: IMcpGatewayQueryScope,
  ...parts: readonly unknown[]
): readonly unknown[] {
  return ["fundus-mcp-gateway", scope.tenantId, scope.principalId, ...parts];
}
