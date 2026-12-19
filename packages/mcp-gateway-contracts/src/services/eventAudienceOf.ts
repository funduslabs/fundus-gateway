import type { IMcpGatewayEventAudience } from "../interfaces/IMcpGatewayEventAudience.ts";
import type { IMcpGatewayEventType } from "../interfaces/IMcpGatewayEventType.ts";
import { eventCatalogue } from "../events/eventCatalogue.ts";

/**
 * The `audience` that `eventSchema` requires of an event of `type` in
 * `tenantId`, not exported: the service builds it itself. It is one
 * `permission` entry on `tenant:<tenantId>` per permission of its
 * {@link eventCatalogue} entry, never a `user` entry, so a pseudonymised
 * event is not sent to the person behind it by id.
 *
 * @param type - The event type whose catalogue entry names the permissions.
 * @param tenantId - The tenant the event belongs to, the resource of every entry.
 * @returns One `permission` entry per permission of the type's audience.
 */
export function eventAudienceOf(type: IMcpGatewayEventType, tenantId: string): IMcpGatewayEventAudience[] {
  return eventCatalogue[type].audience.map((permission) => ({
    kind: "permission",
    resource: `tenant:${tenantId}`,
    permission,
  }));
}
