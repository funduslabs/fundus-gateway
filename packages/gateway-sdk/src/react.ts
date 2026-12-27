/**
 * @file `@fundusstack/gateway-sdk/react`: TanStack Query hooks for the
 * resources of the gateway client. Every query key
 * starts with `["fundus-gateway", tenantId, principalId]`.
 */
export type { IGatewayClientProviderProps } from "./interfaces/IGatewayClientProviderProps.ts";
export type { IGatewayClientScope } from "./interfaces/IGatewayClientScope.ts";
export type { IGatewayQueryScope } from "./interfaces/IGatewayQueryScope.ts";
export { apiErrorOf } from "./services/apiErrorOf.ts";
export { GatewayClientProvider } from "./providers/GatewayClientProvider.ts";
export { gatewayQueryKey } from "./services/gatewayQueryKey.ts";
export { useApproval } from "./hooks/useApproval.ts";
export { useApprovals } from "./hooks/useApprovals.ts";
export { useAuditRecord } from "./hooks/useAuditRecord.ts";
export { useAuditRecords } from "./hooks/useAuditRecords.ts";
export { useCatalogVirtualServer } from "./hooks/useCatalogVirtualServer.ts";
export { useCatalogVirtualServers } from "./hooks/useCatalogVirtualServers.ts";
export { useClientSetup } from "./hooks/useClientSetup.ts";
export { useConnections } from "./hooks/useConnections.ts";
export { useCredentialModes } from "./hooks/useCredentialModes.ts";
export { useDenialsOverview } from "./hooks/useDenialsOverview.ts";
export { useKillSwitch } from "./hooks/useKillSwitch.ts";
export { useKillSwitches } from "./hooks/useKillSwitches.ts";
export { useGatewayClient } from "./hooks/useGatewayClient.ts";
export { useMe } from "./hooks/useMe.ts";
export { usePendingOverview } from "./hooks/usePendingOverview.ts";
export { usePermission } from "./hooks/usePermission.ts";
export { usePermissions } from "./hooks/usePermissions.ts";
export { useRecommendedPermissions } from "./hooks/useRecommendedPermissions.ts";
export { useReidentification } from "./hooks/useReidentification.ts";
export { useReidentifications } from "./hooks/useReidentifications.ts";
export { useServer } from "./hooks/useServer.ts";
export { useServerCredentials } from "./hooks/useServerCredentials.ts";
export { useServerTools } from "./hooks/useServerTools.ts";
export { useServers } from "./hooks/useServers.ts";
export { useSettingChanges } from "./hooks/useSettingChanges.ts";
export { useSettings } from "./hooks/useSettings.ts";
export { useStoppedOverview } from "./hooks/useStoppedOverview.ts";
export { useTemplate } from "./hooks/useTemplate.ts";
export { useTour } from "./hooks/useTour.ts";
export { useTemplates } from "./hooks/useTemplates.ts";
export { useToolPermissionCheck } from "./hooks/useToolPermissionCheck.ts";
export { useUsageOverview } from "./hooks/useUsageOverview.ts";
export { useVirtualServer } from "./hooks/useVirtualServer.ts";
export { useVirtualServers } from "./hooks/useVirtualServers.ts";
export { useWouldBeDenials } from "./hooks/useWouldBeDenials.ts";
export { valueOrThrow } from "./services/valueOrThrow.ts";
