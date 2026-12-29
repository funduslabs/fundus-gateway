/**
 * @file Public API of `@fundusstack/gateway-sdk`: the hand-written
 * client of the gateway API on types generated from
 * `service-gateway/openapi/v1.json` and the JSON:API client core of
 * `@fundusstack/platform-sdk/api`, with the browser transport of the console
 * (`moduleFetch`) and the bearer token transport of automation.
 * React hooks: `@fundusstack/gateway-sdk/react`.
 */
export { moduleFetch } from "@fundusstack/platform-sdk/api";
export type {
  IApiError,
  IApiErrorObject,
  IFetchFunction,
  IListOperations,
  IModuleFetchTransport,
  IRequestSettings,
  IResourcePage,
  ISortedListSelection,
} from "@fundusstack/platform-sdk/api";
export { collect } from "./services/collect.ts";
export { createGatewayClient } from "./services/createGatewayClient.ts";
export type { IApplyRecommendedPermissionsArgs } from "./interfaces/IApplyRecommendedPermissionsArgs.ts";
export type { IApproval } from "./interfaces/IApproval.ts";
export type { IApproveApprovalArgs } from "./interfaces/IApproveApprovalArgs.ts";
export type { IApprovalFilter } from "./interfaces/IApprovalFilter.ts";
export type { ICredentialMode } from "./interfaces/ICredentialMode.ts";
export type { ICredentialModesResource } from "./interfaces/ICredentialModesResource.ts";
export type { IRejectApprovalArgs } from "./interfaces/IRejectApprovalArgs.ts";
export type { IApprovalsResource } from "./interfaces/IApprovalsResource.ts";
export type { IExportAuditRecordsArgs } from "./interfaces/IExportAuditRecordsArgs.ts";
export type { IAuditRecord } from "./interfaces/IAuditRecord.ts";
export type { IAuditRecordFilter } from "./interfaces/IAuditRecordFilter.ts";
export type { IAuditRecordsResource } from "./interfaces/IAuditRecordsResource.ts";
export type { ICreateConnectionAuthorizationArgs } from "./interfaces/ICreateConnectionAuthorizationArgs.ts";
export type { IAuditResource } from "./interfaces/IAuditResource.ts";
export type { IBearerTokenTransport } from "./interfaces/IBearerTokenTransport.ts";
export type { ICatalogFilter } from "./interfaces/ICatalogFilter.ts";
export type { ICatalogResource } from "./interfaces/ICatalogResource.ts";
export type { ICatalogVirtualServer } from "./interfaces/ICatalogVirtualServer.ts";
export type { IClientSetup } from "./interfaces/IClientSetup.ts";
export type { ICaller } from "./interfaces/ICaller.ts";
export type { IConnection } from "./interfaces/IConnection.ts";
export type { IConnectionAuthorization } from "./interfaces/IConnectionAuthorization.ts";
export type { IConnectionFilter } from "./interfaces/IConnectionFilter.ts";
export type { IConnectionsResource } from "./interfaces/IConnectionsResource.ts";
export type { ICreateVirtualServerArgs } from "./interfaces/ICreateVirtualServerArgs.ts";
export type { IGateway } from "./interfaces/IGateway.ts";
export type { IGatewayResource } from "./interfaces/IGatewayResource.ts";
export type { IGatewayTransport } from "./interfaces/IGatewayTransport.ts";
export type { ICreateReidentificationArgs } from "./interfaces/ICreateReidentificationArgs.ts";
export type { ICreatePermissionArgs } from "./interfaces/ICreatePermissionArgs.ts";
export type { IKillSwitch } from "./interfaces/IKillSwitch.ts";
export type { IKillSwitchFilter } from "./interfaces/IKillSwitchFilter.ts";
export type { IKillSwitchesResource } from "./interfaces/IKillSwitchesResource.ts";
export type { IKillSwitchTrigger } from "./interfaces/IKillSwitchTrigger.ts";
export type { IGatewayClient } from "./interfaces/IGatewayClient.ts";
export type { ICreateGatewayClientArgs } from "./interfaces/ICreateGatewayClientArgs.ts";
export type { IMeResource } from "./interfaces/IMeResource.ts";
export type { IOverviewRange } from "./interfaces/IOverviewRange.ts";
export type { IReadSettings } from "./interfaces/IReadSettings.ts";
export type { ISettingChange } from "./interfaces/ISettingChange.ts";
export type { ISettings } from "./interfaces/ISettings.ts";
export type { ISettingsResource } from "./interfaces/ISettingsResource.ts";
export type { ISettingsWrite } from "./interfaces/ISettingsWrite.ts";
export type { ITour } from "./interfaces/ITour.ts";
export type { ITourPlace } from "./interfaces/ITourPlace.ts";
export type { ITourResource } from "./interfaces/ITourResource.ts";
export type { ITourWrite } from "./interfaces/ITourWrite.ts";
export type { IVersionedTour } from "./interfaces/IVersionedTour.ts";
export type { IVersionedSettings } from "./interfaces/IVersionedSettings.ts";
export type { IOverviewResource } from "./interfaces/IOverviewResource.ts";
export type { IDenialsOverview } from "./interfaces/IDenialsOverview.ts";
export type { IPendingOverview } from "./interfaces/IPendingOverview.ts";
export type { IStoppedOverview } from "./interfaces/IStoppedOverview.ts";
export type { IUsageOverview } from "./interfaces/IUsageOverview.ts";
export type { IPermission } from "./interfaces/IPermission.ts";
export type { IPermissionFilter } from "./interfaces/IPermissionFilter.ts";
export type { IPermissionGrant } from "./interfaces/IPermissionGrant.ts";
export type { IPermissionsResource } from "./interfaces/IPermissionsResource.ts";
export type { IPermissionSubject } from "./interfaces/IPermissionSubject.ts";
export type { ICreateGatewayArgs } from "./interfaces/ICreateGatewayArgs.ts";
export type { IRecommendedPermission } from "./interfaces/IRecommendedPermission.ts";
export type { IRecommendedPermissionGrant } from "./interfaces/IRecommendedPermissionGrant.ts";
export type { IRecommendedPermissions } from "./interfaces/IRecommendedPermissions.ts";
export type { ICreateServerArgs } from "./interfaces/ICreateServerArgs.ts";
export type { IReidentification } from "./interfaces/IReidentification.ts";
export type { IReidentificationDecisionReason } from "./interfaces/IReidentificationDecisionReason.ts";
export type { IReidentificationFilter } from "./interfaces/IReidentificationFilter.ts";
export type { IReidentificationRequest } from "./interfaces/IReidentificationRequest.ts";
export type { IReidentificationsResource } from "./interfaces/IReidentificationsResource.ts";
export type { IRevealedIdentity } from "./interfaces/IRevealedIdentity.ts";
export type { IRevealedReidentification } from "./interfaces/IRevealedReidentification.ts";
export type { IDeleteConnectionArgs } from "./interfaces/IDeleteConnectionArgs.ts";
export type { IDeletePermissionArgs } from "./interfaces/IDeletePermissionArgs.ts";
export type { IServer } from "./interfaces/IServer.ts";
export type { IServerChanges } from "./interfaces/IServerChanges.ts";
export type { IServerCredentials } from "./interfaces/IServerCredentials.ts";
export type { IServerCredentialsChanges } from "./interfaces/IServerCredentialsChanges.ts";
export type { IServerOAuthChanges } from "./interfaces/IServerOAuthChanges.ts";
export type { IServerFilter } from "./interfaces/IServerFilter.ts";
export type { IServerRegistration } from "./interfaces/IServerRegistration.ts";
export type { IServersResource } from "./interfaces/IServersResource.ts";
export type { IServerWrite } from "./interfaces/IServerWrite.ts";
export type { ITemplate } from "./interfaces/ITemplate.ts";
export type { ITemplatesResource } from "./interfaces/ITemplatesResource.ts";
export type { ITool } from "./interfaces/ITool.ts";
export type { IToolListSelection } from "./interfaces/IToolListSelection.ts";
export type { IToolPermissionCheck } from "./interfaces/IToolPermissionCheck.ts";
export type { IToolPermissionSubject } from "./interfaces/IToolPermissionSubject.ts";
export type { ICreateKillSwitchArgs } from "./interfaces/ICreateKillSwitchArgs.ts";
export type { IVersionedConnection } from "./interfaces/IVersionedConnection.ts";
export type { IVersionedKillSwitch } from "./interfaces/IVersionedKillSwitch.ts";
export type { IVersionedPermission } from "./interfaces/IVersionedPermission.ts";
export type { IVersionedServer } from "./interfaces/IVersionedServer.ts";
export type { IVersionedServerCredentials } from "./interfaces/IVersionedServerCredentials.ts";
export type { IVersionedVirtualServer } from "./interfaces/IVersionedVirtualServer.ts";
export type { IVirtualServer } from "./interfaces/IVirtualServer.ts";
export type { IVirtualServerChanges } from "./interfaces/IVirtualServerChanges.ts";
export type { IToolCallTotals } from "./interfaces/IToolCallTotals.ts";
export type { ICountToolCallsArgs } from "./interfaces/ICountToolCallsArgs.ts";
export type { IWouldBeDenials } from "./interfaces/IWouldBeDenials.ts";
export type { IWouldBeDenialsFilter } from "./interfaces/IWouldBeDenialsFilter.ts";
export type { IWouldBeDenialsSummary } from "./interfaces/IWouldBeDenialsSummary.ts";
export type { IVirtualServerCreation } from "./interfaces/IVirtualServerCreation.ts";
export type { IVirtualServerFilter } from "./interfaces/IVirtualServerFilter.ts";
export type { IVirtualServersResource } from "./interfaces/IVirtualServersResource.ts";
export type { IVirtualServerWrite } from "./interfaces/IVirtualServerWrite.ts";
export type { components, operations, paths } from "./generated/v1.ts";
export { bearerToken } from "./services/bearerToken.ts";
