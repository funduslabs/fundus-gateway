import type { ApiError } from "@fundusstack/api-client";
import type { IResult } from "@fundusstack/core";
import { createApprovalsResource } from "../approvals/createApprovalsResource.ts";
import { createAuditResource } from "../audit/createAuditResource.ts";
import { createAuditRecordsResource } from "../auditRecords/createAuditRecordsResource.ts";
import { createCatalogResource } from "../catalog/createCatalogResource.ts";
import { createConnectionsResource } from "../connections/createConnectionsResource.ts";
import { createGatewayResource } from "../gateway/createGatewayResource.ts";
import type { GatewayApi } from "../interfaces/GatewayApi.ts";
import type { McpGatewayClient } from "../interfaces/McpGatewayClient.ts";
import { createKillSwitchesResource } from "../killSwitches/createKillSwitchesResource.ts";
import { createMeResource } from "../me/createMeResource.ts";
import { createOverviewResource } from "../overview/createOverviewResource.ts";
import { createPermissionsResource } from "../permissions/createPermissionsResource.ts";
import { createReidentificationsResource } from "../reidentifications/createReidentificationsResource.ts";
import { createServersResource } from "../servers/createServersResource.ts";
import { createTemplatesResource } from "../templates/createTemplatesResource.ts";
import { createVirtualServersResource } from "../virtualServers/createVirtualServersResource.ts";

/**
 * Every resource of a gateway client on one `openapi-fetch` client.
 *
 * @param api - The `openapi-fetch` client with the transport's `fetch`.
 * @param origin - The tenant origin, for the catalog's `mcpUrl`, or why the client has none.
 * @returns The client.
 */
export function createGatewayResources(api: GatewayApi, origin: IResult<string, ApiError>): McpGatewayClient {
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
