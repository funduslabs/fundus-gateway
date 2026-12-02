import type { EventAudience, FundusEvent } from "@funduslabs/core";
import type { McpGatewayActor } from "./McpGatewayActor.ts";
import type { McpGatewayEventData } from "./McpGatewayEventData.ts";
import type { McpGatewayEventType } from "./McpGatewayEventType.ts";

/**
 * A `FundusEvent` the gateway emits, as {@link eventSchema} accepts it: one
 * of its types with that type's `data`, `source` `fundus-mcp-gateway`, an
 * actor by id and the required `audience`.
 */
export type McpGatewayEvent<TType extends McpGatewayEventType = McpGatewayEventType> = {
  [TEach in TType]: Omit<FundusEvent<TEach, McpGatewayEventData<TEach>>, "source" | "actor" | "audience"> & {
    source: "fundus-mcp-gateway";
    actor: McpGatewayActor;
    audience: EventAudience[];
  };
}[TType];
