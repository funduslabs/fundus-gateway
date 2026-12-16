import type { McpGatewayActor } from "./McpGatewayActor.ts";
import type { McpGatewayEventAudience } from "./McpGatewayEventAudience.ts";
import type { McpGatewayEventData } from "./McpGatewayEventData.ts";
import type { McpGatewayEventType } from "./McpGatewayEventType.ts";

/**
 * An event the gateway emits, in the plain envelope, as {@link eventSchema}
 * accepts it: one of its types with that type's `data`, an actor by id and
 * the audience of the type.
 */
export type McpGatewayEvent<TType extends McpGatewayEventType = McpGatewayEventType> = {
  [TEach in TType]: {
    id: string;
    type: TEach;
    tenantId: string;
    occurredAt: string;
    actor: McpGatewayActor;
    data: McpGatewayEventData<TEach>;
    audience: McpGatewayEventAudience[];
  };
}[TType];
