import type { eventCatalogue } from "../events/eventCatalogue.ts";

/** An event type of the gateway, e.g. `mcp-gateway.server.registered`. */
export type McpGatewayEventType = keyof typeof eventCatalogue;
