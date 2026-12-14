import type { EventAudience } from "@funduslabs/core";
import type { McpGatewayEventType } from "../interfaces/McpGatewayEventType.ts";
import { eventCatalogue } from "./eventCatalogue.ts";

/**
 * The `audience` of an event of `type` in `tenantId`: one
 * `permission` entry on `tenant:<tenantId>` per permission of its
 * {@link eventCatalogue} entry, never a `user` entry, so a pseudonymised
 * event is not sent to the person behind it by id.
 */
export function eventAudienceOf(type: McpGatewayEventType, tenantId: string): EventAudience[] {
  return eventCatalogue[type].audience.map((permission) => ({
    kind: "permission",
    resource: `tenant:${tenantId}`,
    permission,
  }));
}
