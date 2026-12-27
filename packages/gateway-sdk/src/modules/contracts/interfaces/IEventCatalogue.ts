import type { EVENT_DATA_SCHEMAS } from "../schemas/EVENT_DATA_SCHEMAS.ts";
import type { IEventDefinition } from "./IEventDefinition.ts";
import type { IGatewayEventType } from "./IGatewayEventType.ts";

/** The type of {@link eventCatalogue}: the definition of every event type, with the zod schema of its `data`. */
export type IEventCatalogue = {
  readonly [TType in IGatewayEventType]: IEventDefinition<(typeof EVENT_DATA_SCHEMAS)[TType]>;
};
