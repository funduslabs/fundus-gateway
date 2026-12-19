import type { z } from "zod";
import type { EVENT_DATA_SCHEMAS } from "../schemas/EVENT_DATA_SCHEMAS.ts";
import type { IMcpGatewayEventType } from "./IMcpGatewayEventType.ts";

/** `data` of an event of type `TType`, as its schema in {@link eventCatalogue} outputs it. */
export type IMcpGatewayEventData<TType extends IMcpGatewayEventType> =
  TType extends keyof typeof EVENT_DATA_SCHEMAS ? z.infer<(typeof EVENT_DATA_SCHEMAS)[TType]> : never;
