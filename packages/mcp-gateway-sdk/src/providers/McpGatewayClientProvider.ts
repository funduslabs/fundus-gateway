import { createElement, type ReactElement, useMemo } from "react";
import type { McpGatewayClientProviderProps } from "../interfaces/McpGatewayClientProviderProps.ts";
import { mcpGatewayClientContext } from "./mcpGatewayClientContext.ts";

/**
 * Gives the hooks of `@fundusstack/mcp-gateway-sdk/react` their client,
 * tenant and principal. Place it inside the `QueryClientProvider` of
 * TanStack Query; when the session changes, pass the new principal.
 */
export function McpGatewayClientProvider({
  client,
  tenantId,
  principalId,
  children,
}: McpGatewayClientProviderProps): ReactElement {
  const scope = useMemo(() => ({ client, tenantId, principalId }), [client, tenantId, principalId]);
  return createElement(mcpGatewayClientContext.Provider, { value: scope }, children);
}
