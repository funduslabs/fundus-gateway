import type { IGatewayQueryScope } from "../interfaces/IGatewayQueryScope.ts";

/**
 * The query key of the gateway's answers to one principal in one tenant,
 * followed by the resource and the request:
 * `["fundus-gateway", tenantId, principalId, "me", …]`. Invalidate
 * `gatewayQueryKey(scope)` to refetch everything,
 * `gatewayQueryKey(scope, "servers")` for one resource.
 *
 * @param scope - The tenant and principal of the session.
 * @param parts - The resource and the request, e.g. `"servers", "get", id`; none for every answer of the scope.
 * @returns The query key.
 */
export function gatewayQueryKey(scope: IGatewayQueryScope, ...parts: readonly unknown[]): readonly unknown[] {
  return ["fundus-gateway", scope.tenantId, scope.principalId, ...parts];
}
