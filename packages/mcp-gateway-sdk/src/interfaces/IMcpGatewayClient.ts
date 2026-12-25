import type { IApprovalsResource } from "./IApprovalsResource.ts";
import type { IAuditResource } from "./IAuditResource.ts";
import type { IAuditRecordsResource } from "./IAuditRecordsResource.ts";
import type { ICatalogResource } from "./ICatalogResource.ts";
import type { IConnectionsResource } from "./IConnectionsResource.ts";
import type { ICredentialModesResource } from "./ICredentialModesResource.ts";
import type { IGatewayResource } from "./IGatewayResource.ts";
import type { IKillSwitchesResource } from "./IKillSwitchesResource.ts";
import type { IMeResource } from "./IMeResource.ts";
import type { IOverviewResource } from "./IOverviewResource.ts";
import type { IPermissionsResource } from "./IPermissionsResource.ts";
import type { IReidentificationsResource } from "./IReidentificationsResource.ts";
import type { IServersResource } from "./IServersResource.ts";
import type { ISettingsResource } from "./ISettingsResource.ts";
import type { ITourResource } from "./ITourResource.ts";
import type { ITemplatesResource } from "./ITemplatesResource.ts";
import type { IVirtualServersResource } from "./IVirtualServersResource.ts";

/**
 * The client of the gateway API. Feature work adds one resource per
 * resource type of `.docs/api.md` §3.
 */
export interface IMcpGatewayClient {
  /** The caller as the gateway sees it. */
  readonly me: IMeResource;
  /** The gateway of the caller's tenant. */
  readonly gateway: IGatewayResource;
  /** The registered MCP servers of the caller's tenant and their tools. */
  readonly servers: IServersResource;
  /** The approval requests of the caller's tenant. */
  readonly approvals: IApprovalsResource;
  /** The catalog templates servers are registered from. */
  readonly templates: ITemplatesResource;
  /** The credential modes servers can be registered with on the installation. */
  readonly credentialModes: ICredentialModesResource;
  /** The grants of the caller's tenant and the check of a person's access to a tool. */
  readonly permissions: IPermissionsResource;
  /** The virtual servers of the caller's tenant: tools of several servers under one MCP URL. */
  readonly virtualServers: IVirtualServersResource;
  /** The kill switches of the caller's tenant: stopping a server, a tool or a person at once. */
  readonly killSwitches: IKillSwitchesResource;
  /** What the caller can use: the virtual servers with their tools and the caller's access to each. */
  readonly catalog: ICatalogResource;
  /** The caller's own connections to target systems of `oauth_per_person` servers. */
  readonly connections: IConnectionsResource;
  /** The pseudonymised audit log of the caller's tenant: what enforcement would have blocked in observe mode. */
  readonly audit: IAuditResource;
  /** The four-eyes re-identifications of pseudonyms in the audit log of the caller's tenant. */
  readonly reidentifications: IReidentificationsResource;
  /** The audit log of the caller's tenant: read and exported, pseudonymised. */
  readonly auditRecords: IAuditRecordsResource;
  /** The aggregates of the console's overview: what was blocked, which systems are used, what waits, what is stopped. */
  readonly overview: IOverviewResource;
  /** The settings of the tenant's gateway and the record of their changes. */
  readonly settings: ISettingsResource;
  /** How far the caller got in the guided tour of the console. */
  readonly tour: ITourResource;
}
