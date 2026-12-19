/**
 * @file Public API of `@fundusstack/mcp-gateway-sdk`: the hand-written
 * client of the gateway API on types generated from
 * `service-mcp-gateway/openapi/v1.json` and the JSON:API client core of
 * `@fundusstack/api-client`, with the browser transport of the console
 * (`moduleFetch`) and the bearer token transport of automation.
 * React hooks: `@fundusstack/mcp-gateway-sdk/react`.
 */
export { moduleFetch } from "@fundusstack/api-client";
export type {
  ApiError,
  ApiErrorObject,
  FetchFunction,
  ListOperations,
  ModuleFetchTransport,
  RequestOptions,
  ResourcePage,
  SortedListInput,
} from "@fundusstack/api-client";
export { collect } from "./services/collect.ts";
export { createMcpGatewayClient } from "./services/createMcpGatewayClient.ts";
export type { ApplyRecommendedPermissionsOptions } from "./interfaces/ApplyRecommendedPermissionsOptions.ts";
export type { Approval } from "./interfaces/Approval.ts";
export type { ApprovalDecisionOptions } from "./interfaces/ApprovalDecisionOptions.ts";
export type { ApprovalFilter } from "./interfaces/ApprovalFilter.ts";
export type { ApprovalRejectionOptions } from "./interfaces/ApprovalRejectionOptions.ts";
export type { ApprovalsResource } from "./interfaces/ApprovalsResource.ts";
export type { AuditExportInput } from "./interfaces/AuditExportInput.ts";
export type { AuditRecord } from "./interfaces/AuditRecord.ts";
export type { AuditRecordFilter } from "./interfaces/AuditRecordFilter.ts";
export type { AuditRecordsResource } from "./interfaces/AuditRecordsResource.ts";
export type { CreateConnectionAuthorizationOptions } from "./interfaces/CreateConnectionAuthorizationOptions.ts";
export type { AuditResource } from "./interfaces/AuditResource.ts";
export type { BearerTokenTransport } from "./interfaces/BearerTokenTransport.ts";
export type { CatalogFilter } from "./interfaces/CatalogFilter.ts";
export type { CatalogResource } from "./interfaces/CatalogResource.ts";
export type { CatalogVirtualServer } from "./interfaces/CatalogVirtualServer.ts";
export type { ClientSetup } from "./interfaces/ClientSetup.ts";
export type { Caller } from "./interfaces/Caller.ts";
export type { Connection } from "./interfaces/Connection.ts";
export type { ConnectionAuthorization } from "./interfaces/ConnectionAuthorization.ts";
export type { ConnectionFilter } from "./interfaces/ConnectionFilter.ts";
export type { ConnectionsResource } from "./interfaces/ConnectionsResource.ts";
export type { CreateVirtualServerOptions } from "./interfaces/CreateVirtualServerOptions.ts";
export type { Gateway } from "./interfaces/Gateway.ts";
export type { GatewayResource } from "./interfaces/GatewayResource.ts";
export type { GatewayTransport } from "./interfaces/GatewayTransport.ts";
export type { CreateReidentificationOptions } from "./interfaces/CreateReidentificationOptions.ts";
export type { CreatePermissionOptions } from "./interfaces/CreatePermissionOptions.ts";
export type { KillSwitch } from "./interfaces/KillSwitch.ts";
export type { KillSwitchFilter } from "./interfaces/KillSwitchFilter.ts";
export type { KillSwitchesResource } from "./interfaces/KillSwitchesResource.ts";
export type { KillSwitchTrigger } from "./interfaces/KillSwitchTrigger.ts";
export type { McpGatewayClient } from "./interfaces/McpGatewayClient.ts";
export type { McpGatewayClientInput } from "./interfaces/McpGatewayClientInput.ts";
export type { MeResource } from "./interfaces/MeResource.ts";
export type { OverviewRange } from "./interfaces/OverviewRange.ts";
export type { OverviewResource } from "./interfaces/OverviewResource.ts";
export type {
  DenialsOverview,
  PendingOverview,
  StoppedOverview,
  UsageOverview,
} from "./interfaces/Overviews.ts";
export type { Permission } from "./interfaces/Permission.ts";
export type { PermissionFilter } from "./interfaces/PermissionFilter.ts";
export type { PermissionGrant } from "./interfaces/PermissionGrant.ts";
export type { PermissionsResource } from "./interfaces/PermissionsResource.ts";
export type { PermissionSubject } from "./interfaces/PermissionSubject.ts";
export type { CreateGatewayOptions } from "./interfaces/CreateGatewayOptions.ts";
export type { RecommendedPermission } from "./interfaces/RecommendedPermission.ts";
export type { RecommendedPermissionGrant } from "./interfaces/RecommendedPermissionGrant.ts";
export type { RecommendedPermissions } from "./interfaces/RecommendedPermissions.ts";
export type { CreateServerOptions } from "./interfaces/CreateServerOptions.ts";
export type { Reidentification } from "./interfaces/Reidentification.ts";
export type { ReidentificationDecisionOptions } from "./interfaces/ReidentificationDecisionOptions.ts";
export type { ReidentificationFilter } from "./interfaces/ReidentificationFilter.ts";
export type { ReidentificationRequest } from "./interfaces/ReidentificationRequest.ts";
export type { ReidentificationsResource } from "./interfaces/ReidentificationsResource.ts";
export type { RevealedIdentity } from "./interfaces/RevealedIdentity.ts";
export type { RevealedReidentification } from "./interfaces/RevealedReidentification.ts";
export type { DeleteConnectionOptions } from "./interfaces/DeleteConnectionOptions.ts";
export type { DeletePermissionOptions } from "./interfaces/DeletePermissionOptions.ts";
export type { Server } from "./interfaces/Server.ts";
export type { ServerChanges } from "./interfaces/ServerChanges.ts";
export type { ServerCredentials } from "./interfaces/ServerCredentials.ts";
export type { ServerCredentialsChanges } from "./interfaces/ServerCredentialsChanges.ts";
export type { ServerOAuthChanges } from "./interfaces/ServerOAuthChanges.ts";
export type { ServerFilter } from "./interfaces/ServerFilter.ts";
export type { ServerRegistration } from "./interfaces/ServerRegistration.ts";
export type { ServersResource } from "./interfaces/ServersResource.ts";
export type { ServerWriteOptions } from "./interfaces/ServerWriteOptions.ts";
export type { Template } from "./interfaces/Template.ts";
export type { TemplatesResource } from "./interfaces/TemplatesResource.ts";
export type { Tool } from "./interfaces/Tool.ts";
export type { ToolListInput } from "./interfaces/ToolListInput.ts";
export type { ToolPermissionCheck } from "./interfaces/ToolPermissionCheck.ts";
export type { ToolPermissionSubject } from "./interfaces/ToolPermissionSubject.ts";
export type { CreateKillSwitchOptions } from "./interfaces/CreateKillSwitchOptions.ts";
export type { VersionedConnection } from "./interfaces/VersionedConnection.ts";
export type { VersionedKillSwitch } from "./interfaces/VersionedKillSwitch.ts";
export type { VersionedPermission } from "./interfaces/VersionedPermission.ts";
export type { VersionedServer } from "./interfaces/VersionedServer.ts";
export type { VersionedServerCredentials } from "./interfaces/VersionedServerCredentials.ts";
export type { VersionedVirtualServer } from "./interfaces/VersionedVirtualServer.ts";
export type { VirtualServer } from "./interfaces/VirtualServer.ts";
export type { VirtualServerChanges } from "./interfaces/VirtualServerChanges.ts";
export type { WouldBeDenials } from "./interfaces/WouldBeDenials.ts";
export type { WouldBeDenialsFilter } from "./interfaces/WouldBeDenialsFilter.ts";
export type { WouldBeDenialsSummary } from "./interfaces/WouldBeDenialsSummary.ts";
export type { VirtualServerCreation } from "./interfaces/VirtualServerCreation.ts";
export type { VirtualServerFilter } from "./interfaces/VirtualServerFilter.ts";
export type { VirtualServersResource } from "./interfaces/VirtualServersResource.ts";
export type { VirtualServerWriteOptions } from "./interfaces/VirtualServerWriteOptions.ts";
export type { components, operations, paths } from "./generated/v1.ts";
export { bearerToken } from "./services/bearerToken.ts";
