import type { McpGatewayEventType } from "../interfaces/McpGatewayEventType.ts";
import { eventCatalogue } from "./eventCatalogue.ts";

/** Every event type of {@link eventCatalogue}, in its order. */
export const eventTypes = Object.keys(eventCatalogue) as McpGatewayEventType[];
