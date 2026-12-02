import type { z } from "zod";
import type { eventCatalogue } from "../events/eventCatalogue.ts";
import type { McpGatewayEventType } from "./McpGatewayEventType.ts";

/** `data` of an event of type `TType`, as its schema in {@link eventCatalogue} outputs it. */
export type McpGatewayEventData<TType extends McpGatewayEventType> = z.output<
  (typeof eventCatalogue)[TType]["data"]
>;
