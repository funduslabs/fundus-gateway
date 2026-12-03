import { createMcpGatewayClient, moduleFetch } from "@funduslabs/mcp-gateway-sdk";
import { McpGatewayClientProvider } from "@funduslabs/mcp-gateway-sdk/react";
import { usePlatform } from "@funduslabs/module-sdk";
import { createPlatformClient } from "@funduslabs/platform-sdk";
import { PlatformClientProvider } from "@funduslabs/platform-sdk/react";
import { type ReactNode, useMemo } from "react";
import { useGatewayEvents } from "./useGatewayEvents.ts";

/**
 * Gives a page the gateway client of `@funduslabs/mcp-gateway-sdk/react`
 * and the platform client of `@funduslabs/platform-sdk/react` (the
 * directory's users and teams): requests go through `usePlatform().fetch`
 * to the tenant origin, so the module never sees a token (ADR G-0016 §4),
 * and both query caches are scoped to the session's tenant and principal.
 * Events of the gateway refresh what the page shows.
 */
export function GatewayScope({ children }: { readonly children?: ReactNode }) {
  const { fetch, tenant, principal } = usePlatform();
  const client = useMemo(
    () => createMcpGatewayClient({ tenantUrl: window.location.origin, transport: moduleFetch(fetch) }),
    [fetch],
  );
  const platformClient = useMemo(
    () => createPlatformClient({ platformUrl: window.location.origin, transport: moduleFetch(fetch) }),
    [fetch],
  );
  useGatewayEvents({ tenantId: tenant.id, principalId: principal.id });
  return (
    <McpGatewayClientProvider client={client} tenantId={tenant.id} principalId={principal.id}>
      <PlatformClientProvider client={platformClient} tenantId={tenant.id} principalId={principal.id}>
        {children}
      </PlatformClientProvider>
    </McpGatewayClientProvider>
  );
}
