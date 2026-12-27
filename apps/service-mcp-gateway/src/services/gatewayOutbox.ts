import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { defineOutbox, type IOutboxTransaction } from "@fundusstack/server-sdk/events";
import { createUuidV7 } from "@fundusstack/platform-sdk/core";
import {
  eventSchema,
  type IMcpGatewayActor,
  type IMcpGatewayEvent,
  type IMcpGatewayEventData,
  type IMcpGatewayEventType,
} from "@fundusstack/mcp-gateway-contracts";
import { eventAudienceOf } from "./eventAudienceOf.ts";
import type { IRelationshipFilter, IRelationshipUpdate } from "@fundusstack/platform-sdk";
import { PLATFORM_TARGET_NAME } from "../constants/PLATFORM_TARGET_NAME.ts";
import { rejectedValueOf } from "./rejectedValueOf.ts";
import { requestErrorOfStack } from "../errors/requestErrorOfStack.ts";

// A definition fixed in this file; it fails only for a table name or target that is wrong in the code.
const outbox = rejectedValueOf(
  defineOutbox<IRelationshipUpdate, IRelationshipFilter>({
    table: "mcp_gateway.outbox_message",
    eventTargets: [PLATFORM_TARGET_NAME],
  }),
);

/**
 * The gateway's outbox (`mcp_gateway.outbox_message`) on
 * the outbox of `@fundusstack/server-sdk/events`: events in the plain envelope
 * with the audience of the contracts' event catalogue, delivered to the
 * platform, and relationship changes in the gateway's SpiceDB namespace,
 * applied through the platform's authorisation API.
 */
export const gatewayOutbox = {
  ...outbox,
  /** The outbox of `@fundusstack/server-sdk/events` underneath, for its dispatcher. */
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
    transaction: IOutboxTransaction,
    input: {
      readonly type: TType;
      readonly actor: IMcpGatewayActor;
      readonly data: IMcpGatewayEventData<TType>;
    },
  ): Promise<IResult<IMcpGatewayEvent, IRequestError>> => {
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
    const event = parsed.data;
    const enqueued = await outbox.enqueueEvent(transaction, event);
    return enqueued.isOk ? ok(event) : err(requestErrorOfStack(enqueued.error));
  },
};
