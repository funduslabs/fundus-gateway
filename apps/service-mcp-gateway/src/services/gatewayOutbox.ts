import { err, type IResult, ok } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import { defineOutbox, type OutboxTransaction } from "@fundusstack/events-server";
import { createUuidV7, type EventEnvelope } from "@fundusstack/core";
import {
  eventSchema,
  type IMcpGatewayActor,
  type IMcpGatewayEvent,
  type IMcpGatewayEventData,
  type IMcpGatewayEventType,
} from "@fundusstack/mcp-gateway-contracts";
import { eventAudienceOf } from "./eventAudienceOf.ts";
import type { RelationshipFilter, RelationshipUpdate } from "@fundusstack/platform-sdk";
import { PLATFORM_TARGET_NAME } from "../constants/PLATFORM_TARGET_NAME.ts";
import { rejectedValueOf } from "./rejectedValueOf.ts";
import { requestErrorOfStack } from "../errors/requestErrorOfStack.ts";

// A definition fixed in this file; it fails only for a table name or target that is wrong in the code.
const outbox = rejectedValueOf(
  defineOutbox<RelationshipUpdate, RelationshipFilter>({
    table: "mcp_gateway.outbox_message",
    eventTargets: [PLATFORM_TARGET_NAME],
  }),
);

/**
 * The gateway's outbox (`mcp_gateway.outbox_message`) on
 * the outbox of `@fundusstack/events-server`: events in the plain envelope
 * with the audience of the contracts' event catalogue, delivered to the
 * platform, and relationship changes in the gateway's SpiceDB namespace,
 * applied through the platform's authorisation API.
 */
export const gatewayOutbox = {
  ...outbox,
  /** The outbox of `@fundusstack/events-server` underneath, for its dispatcher. */
  definition: outbox,
  /**
   * Writes the event of a state change in the transaction of the change:
   * the plain envelope with a new id, the transaction's tenant, the time
   * and the audience of its type, parsed with the contracts' `eventSchema`
   * so that no member, actor or `data` outside the contract leaves the
   * gateway. Returns the event, or a `500` for an event outside the
   * contract or one the outbox did not take.
   */
  emitEvent: async <TType extends IMcpGatewayEventType>(
    transaction: OutboxTransaction,
    input: {
      readonly type: TType;
      readonly actor: IMcpGatewayActor;
      readonly data: IMcpGatewayEventData<TType>;
    },
  ): Promise<IResult<IMcpGatewayEvent<TType>, RequestError>> => {
    const parsed = eventSchema.safeParse({
      id: createUuidV7(),
      type: input.type,
      tenantId: transaction.tenantId,
      occurredAt: new Date().toISOString(),
      actor: input.actor,
      data: input.data,
      audience: eventAudienceOf(input.type, transaction.tenantId),
    });
    if (!parsed.success) {
      return err({ code: "internal", detail: "The request could not be completed.", cause: parsed.error });
    }
    const event = parsed.data as IMcpGatewayEvent<TType>;
    const enqueued = await outbox.enqueueEvent(transaction, event as EventEnvelope);
    return enqueued.isOk ? ok(event) : err(requestErrorOfStack(enqueued.error));
  },
};
