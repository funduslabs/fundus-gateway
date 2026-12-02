import type { FundusEvent } from "@funduslabs/core";
import type { McpGatewayEventData } from "./McpGatewayEventData.ts";
import type { McpGatewayEventType } from "./McpGatewayEventType.ts";

/** A `FundusEvent` the gateway emits: one of its types with that type's `data`. */
export type McpGatewayEvent<TType extends McpGatewayEventType = McpGatewayEventType> = {
  [TEach in TType]: FundusEvent<TEach, McpGatewayEventData<TEach>>;
}[TType];
