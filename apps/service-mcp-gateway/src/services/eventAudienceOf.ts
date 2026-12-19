import {
  eventCatalogue,
  type IMcpGatewayEventAudience,
  type IMcpGatewayEventType,
} from "@fundusstack/mcp-gateway-contracts";

/**
 * The `audience` of an event of `type` in `tenantId`, which the contracts'
 * `eventSchema` requires: one
 * `permission` entry on `tenant:<tenantId>` per permission of its
 * `eventCatalogue` entry, never a `user` entry, so a pseudonymised
 * event is not sent to the person behind it by id.
 */
export function eventAudienceOf(type: IMcpGatewayEventType, tenantId: string): IMcpGatewayEventAudience[] {
  return eventCatalogue[type].audience.map((permission) => ({
    kind: "permission",
    resource: `tenant:${tenantId}`,
    permission,
  }));
}
