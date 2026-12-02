import type { eventCatalogue } from "../events/eventCatalogue.ts";

/** An event type of the gateway, e.g. `mcp_gateway.server_registered`. */
export type McpGatewayEventType = keyof typeof eventCatalogue;
