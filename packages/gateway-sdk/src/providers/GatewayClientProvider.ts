import { createElement, type ReactElement, useMemo } from "react";
import type { IGatewayClientProviderProps } from "../interfaces/IGatewayClientProviderProps.ts";
import { gatewayClientContext } from "./gatewayClientContext.ts";

/**
 * Gives the hooks of `@fundusstack/gateway-sdk/react` their client,
 * tenant and principal. Place it inside the `QueryClientProvider` of
 * TanStack Query; when the session changes, pass the new principal.
 *
 * @param props - The client, the tenant and principal of the session, and the components that use the hooks.
 * @returns The context provider around `children`.
 */
export function GatewayClientProvider({
  client,
  tenantId,
  principalId,
  children,
}: IGatewayClientProviderProps): ReactElement {
  const scope = useMemo(() => ({ client, tenantId, principalId }), [client, tenantId, principalId]);
  return createElement(gatewayClientContext.Provider, { value: scope }, children);
}
