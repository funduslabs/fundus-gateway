import { defineOutbox, type OutboxTransaction } from "@funduslabs/events-server";
import { createId, type FundusEvent } from "@funduslabs/core";
import {
  eventSchema,
  type McpGatewayActor,
  type McpGatewayEvent,
  type McpGatewayEventData,
  type McpGatewayEventType,
} from "@fundusstack/mcp-gateway-contracts";
import { eventAudienceOf } from "./eventAudienceOf.ts";
import type { RelationshipFilter, RelationshipUpdate } from "@funduslabs/platform-sdk";
import { platformTargetName } from "./platformTargetName.ts";

const outbox = defineOutbox<RelationshipUpdate, RelationshipFilter>({
  table: "mcp_gateway.outbox_message",
  // Required by @funduslabs/events-server 0.2, whose emitEvent the gateway does not use (FUN-279).
  source: "fundus-mcp-gateway",
  eventTargets: [platformTargetName],
});

/**
 * The gateway's outbox (`mcp_gateway.outbox_message`) on
 * the outbox of `@funduslabs/events-server`: events in the plain envelope
 * with the audience of the contracts' event catalogue, delivered to the
 * platform, and relationship changes in the gateway's SpiceDB namespace,
 * applied through the platform's authorisation API.
 */
export const gatewayOutbox = {
  ...outbox,
  /** The outbox of `@funduslabs/events-server` underneath, for its dispatcher. */
  definition: outbox,
  /**
   * Writes the event of a state change in the transaction of the change:
   * the plain envelope with a new id, the transaction's tenant, the time
   * and the audience of its type, parsed with the contracts' `eventSchema`
   * so that no member, actor or `data` outside the contract leaves the
   * gateway. Returns the event.
   */
  emitEvent: async <TType extends McpGatewayEventType>(
    transaction: OutboxTransaction,
    input: {
      readonly type: TType;
      readonly actor: McpGatewayActor;
      readonly data: McpGatewayEventData<TType>;
    },
  ): Promise<McpGatewayEvent<TType>> => {
    const event = eventSchema.parse({
      id: createId("evt"),
      type: input.type,
      tenantId: transaction.tenantId,
      occurredAt: new Date().toISOString(),
      actor: input.actor,
      data: input.data,
      audience: eventAudienceOf(input.type, transaction.tenantId),
    }) as McpGatewayEvent<TType>;
    // The outbox of @funduslabs/events-server 0.2 types its events as FundusEvent and queues them as they are.
    await outbox.enqueueEvent(transaction, event as unknown as FundusEvent);
    return event;
  },
};
