import { defineOutbox } from "@funduslabs/events-server";
import { eventAudienceOf, eventSource, type McpGatewayEventType } from "@funduslabs/mcp-gateway-contracts";
import type { RelationshipFilter, RelationshipUpdate } from "@funduslabs/platform-sdk";
import { platformTargetName } from "./platformTargetName.ts";

/**
 * The gateway's outbox (`mcp_gateway.outbox_message`, ADR G-0011 §8.2) on
 * the outbox of `@funduslabs/events-server`: events with `source:
 * fundus-mcp-gateway` and the audience of the contracts' event catalogue,
 * delivered to the platform (ADR G-0012 §5.3), and relationship changes in
 * the gateway's SpiceDB namespace, applied through the platform's
 * authorisation API.
 */
export const gatewayOutbox = defineOutbox<RelationshipUpdate, RelationshipFilter>({
  table: "mcp_gateway.outbox_message",
  source: eventSource,
  eventTargets: [platformTargetName],
  audienceOf: (event) => eventAudienceOf(event.type as McpGatewayEventType, event.tenantId),
});
