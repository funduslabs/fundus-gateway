import type { EVENT_DATA_SCHEMAS } from "../schemas/EVENT_DATA_SCHEMAS.ts";

/** An event type of the gateway, e.g. `gateway.server.registered`: a key of {@link eventCatalogue}. */
export type IGatewayEventType = keyof typeof EVENT_DATA_SCHEMAS;
