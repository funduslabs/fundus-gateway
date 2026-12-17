/**
 * @file `@fundusstack/mcp-gateway-sdk/react`: TanStack Query hooks for the
 * resources of the gateway client. Every query key
 * starts with `["fundus-mcp-gateway", tenantId, principalId]`.
 */
export type { McpGatewayClientProviderProps } from "./interfaces/McpGatewayClientProviderProps.ts";
export type { McpGatewayClientScope } from "./interfaces/McpGatewayClientScope.ts";
export type { McpGatewayQueryScope } from "./interfaces/McpGatewayQueryScope.ts";
export { apiErrorOf } from "./apiErrorOf.ts";
export { McpGatewayClientProvider } from "./McpGatewayClientProvider.ts";
export { mcpGatewayQueryKey } from "./mcpGatewayQueryKey.ts";
export { useApproval } from "./useApproval.ts";
export { useApprovals } from "./useApprovals.ts";
export { useAuditRecord } from "./useAuditRecord.ts";
export { useAuditRecords } from "./useAuditRecords.ts";
export { useCatalogVirtualServer } from "./useCatalogVirtualServer.ts";
export { useCatalogVirtualServers } from "./useCatalogVirtualServers.ts";
export { useClientSetup } from "./useClientSetup.ts";
export { useConnections } from "./useConnections.ts";
export { useDenialsOverview } from "./useDenialsOverview.ts";
export { useKillSwitch } from "./useKillSwitch.ts";
export { useKillSwitches } from "./useKillSwitches.ts";
export { useMcpGatewayClient } from "./useMcpGatewayClient.ts";
export { useMe } from "./useMe.ts";
export { usePendingOverview } from "./usePendingOverview.ts";
export { usePermission } from "./usePermission.ts";
export { usePermissions } from "./usePermissions.ts";
export { useRecommendedPermissions } from "./useRecommendedPermissions.ts";
export { useReidentification } from "./useReidentification.ts";
export { useReidentifications } from "./useReidentifications.ts";
export { useServer } from "./useServer.ts";
export { useServerCredentials } from "./useServerCredentials.ts";
export { useServerTools } from "./useServerTools.ts";
export { useServers } from "./useServers.ts";
export { useStoppedOverview } from "./useStoppedOverview.ts";
export { useTemplate } from "./useTemplate.ts";
export { useTemplates } from "./useTemplates.ts";
export { useToolPermissionCheck } from "./useToolPermissionCheck.ts";
export { useUsageOverview } from "./useUsageOverview.ts";
export { useVirtualServer } from "./useVirtualServer.ts";
export { useVirtualServers } from "./useVirtualServers.ts";
export { useWouldBeDenials } from "./useWouldBeDenials.ts";
export { valueOrThrow } from "./valueOrThrow.ts";
