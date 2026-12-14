import type { ApprovalsResource } from "./ApprovalsResource.ts";
import type { AuditResource } from "./AuditResource.ts";
import type { AuditRecordsResource } from "./AuditRecordsResource.ts";
import type { CatalogResource } from "./CatalogResource.ts";
import type { ConnectionsResource } from "./ConnectionsResource.ts";
import type { GatewayResource } from "./GatewayResource.ts";
import type { KillSwitchesResource } from "./KillSwitchesResource.ts";
import type { MeResource } from "./MeResource.ts";
import type { OverviewResource } from "./OverviewResource.ts";
import type { PermissionsResource } from "./PermissionsResource.ts";
import type { ReidentificationsResource } from "./ReidentificationsResource.ts";
import type { ServersResource } from "./ServersResource.ts";
import type { TemplatesResource } from "./TemplatesResource.ts";
import type { VirtualServersResource } from "./VirtualServersResource.ts";

/**
 * The client of the gateway API. Feature work adds one resource per
 * resource type of `.docs/api.md` §3.
 */
export interface McpGatewayClient {
  /** The caller as the gateway sees it. */
  readonly me: MeResource;
  /** The gateway of the caller's tenant. */
  readonly gateway: GatewayResource;
  /** The registered MCP servers of the caller's tenant and their tools. */
  readonly servers: ServersResource;
  /** The approval requests of the caller's tenant. */
  readonly approvals: ApprovalsResource;
  /** The catalog templates servers are registered from. */
  readonly templates: TemplatesResource;
  /** The grants of the caller's tenant and the check of a person's access to a tool. */
  readonly permissions: PermissionsResource;
  /** The virtual servers of the caller's tenant: tools of several servers under one MCP URL. */
  readonly virtualServers: VirtualServersResource;
  /** The kill switches of the caller's tenant: stopping a server, a tool or a person at once. */
  readonly killSwitches: KillSwitchesResource;
  /** What the caller can use: the virtual servers with their tools and the caller's access to each. */
  readonly catalog: CatalogResource;
  /** The caller's own connections to target systems of `oauth_per_person` servers. */
  readonly connections: ConnectionsResource;
  /** The pseudonymised audit log of the caller's tenant: what enforcement would have blocked in observe mode. */
  readonly audit: AuditResource;
  /** The four-eyes re-identifications of pseudonyms in the audit log of the caller's tenant. */
  readonly reidentifications: ReidentificationsResource;
  /** The audit log of the caller's tenant: read and exported, pseudonymised. */
  readonly auditRecords: AuditRecordsResource;
  /** The aggregates of the console's overview: what was blocked, which systems are used, what waits, what is stopped. */
  readonly overview: OverviewResource;
}
