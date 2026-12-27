import type { IApiError } from "@fundusstack/platform-sdk/api";
import type { IResult } from "@fundusstack/platform-sdk/core";
import { createApprovalsResource } from "./createApprovalsResource.ts";
import { createAuditResource } from "./createAuditResource.ts";
import { createAuditRecordsResource } from "./createAuditRecordsResource.ts";
import { createCatalogResource } from "./createCatalogResource.ts";
import { createConnectionsResource } from "./createConnectionsResource.ts";
import { createCredentialModesResource } from "./createCredentialModesResource.ts";
import { createGatewayResource } from "./createGatewayResource.ts";
import type { IGatewayApi } from "../interfaces/IGatewayApi.ts";
import type { IMcpGatewayClient } from "../interfaces/IMcpGatewayClient.ts";
import { createKillSwitchesResource } from "./createKillSwitchesResource.ts";
import { createMeResource } from "./createMeResource.ts";
import { createOverviewResource } from "./createOverviewResource.ts";
import { createPermissionsResource } from "./createPermissionsResource.ts";
import { createReidentificationsResource } from "./createReidentificationsResource.ts";
import { createServersResource } from "./createServersResource.ts";
import { createSettingsResource } from "./createSettingsResource.ts";
import { createTourResource } from "./createTourResource.ts";
import { createTemplatesResource } from "./createTemplatesResource.ts";
import { createVirtualServersResource } from "./createVirtualServersResource.ts";

/**
 * Every resource of a gateway client on one `openapi-fetch` client.
 *
 * @param api - The `openapi-fetch` client with the transport's `fetch`.
 * @param origin - The tenant origin, for the catalog's `mcpUrl`, or why the client has none.
 * @returns The client.
 */
export function createGatewayResources(
  api: IGatewayApi,
  origin: IResult<string, IApiError>,
): IMcpGatewayClient {
  return {
    me: createMeResource(api),
    gateway: createGatewayResource(api),
    servers: createServersResource(api),
    approvals: createApprovalsResource(api),
    templates: createTemplatesResource(api),
    credentialModes: createCredentialModesResource(api),
    permissions: createPermissionsResource(api),
    virtualServers: createVirtualServersResource(api),
    killSwitches: createKillSwitchesResource(api),
    catalog: createCatalogResource(api, origin),
    connections: createConnectionsResource(api),
    audit: createAuditResource(api),
    reidentifications: createReidentificationsResource(api),
    auditRecords: createAuditRecordsResource(api),
    overview: createOverviewResource(api),
    settings: createSettingsResource(api),
    tour: createTourResource(api),
  };
}
