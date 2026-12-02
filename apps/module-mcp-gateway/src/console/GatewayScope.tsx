import { createMcpGatewayClient, moduleFetch } from "@funduslabs/mcp-gateway-sdk";
import { McpGatewayClientProvider } from "@funduslabs/mcp-gateway-sdk/react";
import { usePlatform } from "@funduslabs/module-sdk";
import { type ReactNode, useMemo } from "react";
import { useGatewayEvents } from "./useGatewayEvents.ts";

/**
 * Gives a page the gateway client of `@funduslabs/mcp-gateway-sdk/react`:
 * requests go through `usePlatform().fetch` to the tenant origin, so the
 * module never sees a token (ADR G-0016 §4), and the query cache is scoped
 * to the session's tenant and principal. Events of the gateway refresh what
 * the page shows.
 */
export function GatewayScope({ children }: { readonly children?: ReactNode }) {
  const { fetch, tenant, principal } = usePlatform();
  const client = useMemo(
    () => createMcpGatewayClient({ tenantUrl: window.location.origin, transport: moduleFetch(fetch) }),
    [fetch],
  );
  useGatewayEvents({ tenantId: tenant.id, principalId: principal.id });
  return (
    <McpGatewayClientProvider client={client} tenantId={tenant.id} principalId={principal.id}>
      {children}
    </McpGatewayClientProvider>
  );
}
