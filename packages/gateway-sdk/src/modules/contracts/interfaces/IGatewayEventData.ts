import type { z } from "zod";
import type { EVENT_DATA_SCHEMAS } from "../schemas/EVENT_DATA_SCHEMAS.ts";
import type { IGatewayEventType } from "./IGatewayEventType.ts";

/** `data` of an event of type `TType`, as its schema in {@link eventCatalogue} outputs it. */
export type IGatewayEventData<TType extends IGatewayEventType> = TType extends keyof typeof EVENT_DATA_SCHEMAS
  ? z.infer<(typeof EVENT_DATA_SCHEMAS)[TType]>
  : never;
