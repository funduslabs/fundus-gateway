import type { McpGatewayEventAudience } from "../interfaces/McpGatewayEventAudience.ts";
import type { McpGatewayEventType } from "../interfaces/McpGatewayEventType.ts";
import { eventCatalogue } from "../events/eventCatalogue.ts";

/**
 * The `audience` that `eventSchema` requires of an event of `type` in
 * `tenantId`, not exported: the service builds it itself. It is one
 * `permission` entry on `tenant:<tenantId>` per permission of its
 * {@link eventCatalogue} entry, never a `user` entry, so a pseudonymised
 * event is not sent to the person behind it by id.
 */
export function eventAudienceOf(type: McpGatewayEventType, tenantId: string): McpGatewayEventAudience[] {
  return eventCatalogue[type].audience.map((permission) => ({
    kind: "permission",
    resource: `tenant:${tenantId}`,
    permission,
  }));
}
