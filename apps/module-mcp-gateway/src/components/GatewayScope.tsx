import { createMcpGatewayClient, moduleFetch } from "@fundusstack/mcp-gateway-sdk";
import { McpGatewayClientProvider } from "@fundusstack/mcp-gateway-sdk/react";
import { usePlatform } from "@fundusstack/module-sdk";
import { createPlatformClient } from "@fundusstack/platform-sdk";
import { PlatformClientProvider } from "@fundusstack/platform-sdk/react";
import { type ReactElement, useMemo } from "react";
import type { IGatewayScopeProps } from "../interfaces/IGatewayScopeProps.ts";
import { GatewayEvents } from "./GatewayEvents.tsx";

/**
 * Gives a page the gateway client of `@fundusstack/mcp-gateway-sdk/react`
 * and the platform client of `@fundusstack/platform-sdk/react` (the
 * directory's users and teams): requests go through `usePlatform().fetch`
 * to the tenant origin, so the module never sees a token,
 * and both query caches are scoped to the session's tenant and principal.
 * Events of the gateway refresh what the page shows.
 * @param props The page's content.
 * @returns The content inside both clients' providers.
 */
export function GatewayScope({ children }: IGatewayScopeProps): ReactElement {
  const { fetch, tenant, principal } = usePlatform();
  const client = useMemo(
    () => createMcpGatewayClient({ tenantUrl: window.location.origin, transport: moduleFetch(fetch) }),
    [fetch],
  );
  const platformClient = useMemo(
    () => createPlatformClient({ platformUrl: window.location.origin, transport: moduleFetch(fetch) }),
    [fetch],
  );
  return (
    <McpGatewayClientProvider client={client} tenantId={tenant.id} principalId={principal.id}>
      <PlatformClientProvider client={platformClient} tenantId={tenant.id} principalId={principal.id}>
        <GatewayEvents scope={{ tenantId: tenant.id, principalId: principal.id }} />
        {children}
      </PlatformClientProvider>
    </McpGatewayClientProvider>
  );
}
