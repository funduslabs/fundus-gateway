import createClient from "openapi-fetch";
import { createAuditResource } from "./audit/createAuditResource.ts";
import { createApprovalsResource } from "./approvals/createApprovalsResource.ts";
import { createAuditRecordsResource } from "./auditRecords/createAuditRecordsResource.ts";
import { createCatalogResource } from "./catalog/createCatalogResource.ts";
import { createConnectionsResource } from "./connections/createConnectionsResource.ts";
import { createGatewayResource } from "./gateway/createGatewayResource.ts";
import { apiBasePath } from "./http/apiBasePath.ts";
import { createTransportFetch } from "./http/createTransportFetch.ts";
import { gatewayOrigin } from "./http/gatewayOrigin.ts";
import { createKillSwitchesResource } from "./killSwitches/createKillSwitchesResource.ts";
import type { McpGatewayClient } from "./interfaces/McpGatewayClient.ts";
import type { McpGatewayClientInput } from "./interfaces/McpGatewayClientInput.ts";
import type { paths } from "./openapi/v1.ts";
import { createOverviewResource } from "./overview/createOverviewResource.ts";
import { createMeResource } from "./me/createMeResource.ts";
import { createPermissionsResource } from "./permissions/createPermissionsResource.ts";
import { createReidentificationsResource } from "./reidentifications/createReidentificationsResource.ts";
import { createServersResource } from "./servers/createServersResource.ts";
import { createTemplatesResource } from "./templates/createTemplatesResource.ts";
import { createVirtualServersResource } from "./virtualServers/createVirtualServersResource.ts";

/**
 * Creates a client of the gateway API with the transport chosen here
 * (ADR G-0012 §11.3): `moduleFetch(usePlatform().fetch)` in the browser or
 * `bearerToken(token)` for automation. Requests go to
 * `<tenantUrl>/api/mcp-gateway`, through the platform proxy; errors are
 * `FundusError`s.
 */
export function createMcpGatewayClient(input: McpGatewayClientInput): McpGatewayClient {
  const origin = gatewayOrigin(input.tenantUrl, input.transport);
  const fetch = createTransportFetch({
    origin,
    transport: input.transport,
    ...(input.fetch === undefined ? {} : { fetch: input.fetch }),
  });
  const api = createClient<paths>({ baseUrl: `${origin}${apiBasePath}`, fetch });
  return {
    me: createMeResource(api),
    gateway: createGatewayResource(api),
    servers: createServersResource(api),
    approvals: createApprovalsResource(api),
    templates: createTemplatesResource(api),
    permissions: createPermissionsResource(api),
    virtualServers: createVirtualServersResource(api),
    killSwitches: createKillSwitchesResource(api),
    catalog: createCatalogResource(api, origin),
    connections: createConnectionsResource(api),
    audit: createAuditResource(api),
    reidentifications: createReidentificationsResource(api),
    auditRecords: createAuditRecordsResource(api),
    overview: createOverviewResource(api),
  };
}
