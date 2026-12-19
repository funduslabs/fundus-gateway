import { createElement, type ReactElement, useMemo } from "react";
import type { IMcpGatewayClientProviderProps } from "../interfaces/IMcpGatewayClientProviderProps.ts";
import { mcpGatewayClientContext } from "./mcpGatewayClientContext.ts";

/**
 * Gives the hooks of `@fundusstack/mcp-gateway-sdk/react` their client,
 * tenant and principal. Place it inside the `QueryClientProvider` of
 * TanStack Query; when the session changes, pass the new principal.
 *
 * @param props - The client, the tenant and principal of the session, and the components that use the hooks.
 * @returns The context provider around `children`.
 */
export function McpGatewayClientProvider({
  client,
  tenantId,
  principalId,
  children,
}: IMcpGatewayClientProviderProps): ReactElement {
  const scope = useMemo(() => ({ client, tenantId, principalId }), [client, tenantId, principalId]);
  return createElement(mcpGatewayClientContext.Provider, { value: scope }, children);
}
