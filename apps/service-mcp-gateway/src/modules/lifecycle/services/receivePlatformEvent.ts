import { attemptSync, err, type IResult, ok } from "@fundusstack/core";
import type { RequestError, TraceContext } from "@fundusstack/server";
import { verifyWebhookSignature } from "@fundusstack/events-server";
import { SLUG } from "@fundusstack/mcp-gateway-contracts";
import type { z } from "zod";
import type { IApplicationContext } from "../../../interfaces/IApplicationContext.ts";
import { runInSpan } from "../../../services/runInSpan.ts";
import type { IPlatformEvent } from "../interfaces/IPlatformEvent.ts";
import { handleDeletionEvent } from "@fundusstack/platform-sdk";
import { platformEventSchema } from "../schemas/platformEventSchema.ts";
import { productEventDataSchema } from "../schemas/productEventDataSchema.ts";
import { tenantUpdatedDataSchema } from "../schemas/tenantUpdatedDataSchema.ts";
import { userEventDataSchema } from "../schemas/userEventDataSchema.ts";
import { erasePerson } from "./erasePerson.ts";
import { eventEnvelopeOf } from "./eventEnvelopeOf.ts";
import { followTenantState } from "./followTenantState.ts";
import { purgeTenantData } from "./purgeTenantData.ts";
import { revokeDeactivatedConnections } from "./revokeDeactivatedConnections.ts";
import { requestErrorOfStack } from "../../../errors/requestErrorOfStack.ts";

/** The platform events the gateway acts on; every other one is accepted and ignored. */
const HANDLED: ReadonlySet<string> = new Set([
  "platform.user.deleted",
  "platform.user.deactivated",
  "platform.tenant.updated",
  "platform.tenant.purge_due",
  "platform.product.enabled",
  "platform.product.disabled",
  "platform.product.purge_due",
]);

/** `401` `unauthenticated`: the delivery is not signed with the configured secret, or not within five minutes. */
function unsigned(): RequestError {
  return { code: "unauthenticated", detail: "The delivery carries no valid Standard Webhooks signature." };
}

/** `400` `bad_request`: a signed body that is not a platform event of its `webhook-id`. */
function invalidEvent(detail: string): RequestError {
  return { code: "bad_request", detail: `The delivery is not a platform event: ${detail}.` };
}

/** The event's `data` as `schema` reads it; `400` otherwise. */
function dataOf<TSchema extends z.ZodType>(
  event: IPlatformEvent,
  schema: TSchema,
): IResult<z.infer<TSchema>, RequestError> {
  const parsed = schema.safeParse(event.data);
  return parsed.success ? ok(parsed.data) : err(invalidEvent(`data of ${event.type}`));
}

/**
 * `receivePlatformEvent`: a platform event the platform
 * delivers to the gateway's webhook subscriber. The Standard Webhooks
 * signature is checked with `platform.webhookSecret` before anything else
 * (`401` otherwise, and always without a configured secret); `webhook-id`
 * must be the event's id. The tenant is the event's.
 * `platform.user.deleted` erases the person, `platform.user.deactivated`
 * revokes their connections, `platform.tenant.updated` and
 * `platform.product.enabled` and `.disabled` of the gateway pause or resume
 * the tenant's background work, and `platform.tenant.purge_due` and
 * `platform.product.purge_due` of the gateway purge the tenant's data
 * (`handleEvent`). Every delivery is handled once, by its
 * `webhook-id`; others are accepted and ignored. The handling of an event
 * runs in a span of its own, a child of the span of the delivery
 * (`trace`).
 *
 * @param context - The application context, whose configuration holds the webhook secret.
 * @param input - The delivery's headers, its raw body as signed and the trace context of the delivery, if any.
 * @returns Nothing once the event is handled or ignored; `unauthenticated` or `bad_request` for a bad delivery,
 *   or the error of handling it.
 */
export async function receivePlatformEvent(
  context: IApplicationContext,
  input: {
    readonly headers: Readonly<Record<string, string | undefined>>;
    readonly body: string;
    readonly trace?: TraceContext;
  },
): Promise<IResult<void, RequestError>> {
  const secret = context.config.platform.webhookSecret;
  if (secret === undefined || !verifyWebhookSignature({ secret, headers: input.headers, body: input.body })) {
    return err(unsigned());
  }
  const json = attemptSync((): unknown => JSON.parse(input.body));
  if (!json.isOk) return err(invalidEvent("not JSON"));
  const parsed = platformEventSchema.safeParse(json.value);
  if (!parsed.success) return err(invalidEvent("not an event of the platform"));
  const event = parsed.data;
  if (input.headers["webhook-id"] !== event.id) return err(invalidEvent("webhook-id is not the event's id"));
  if (!HANDLED.has(event.type)) return ok(undefined);
  return runInSpan(
    context,
    {
      name: "fundus.mcp-gateway.platform_event.process",
      kind: "consumer",
      ...(input.trace === undefined ? {} : { parent: input.trace }),
      attributes: { "fundus.mcp-gateway.event.type": event.type },
    },
    (logger) => handleEvent({ ...context, logger }, event),
  );
}

/**
 * Acts on one platform event: erases a deleted person, revokes the
 * connections of a deactivated one, follows the state of the tenant and of
 * its gateway (`followTenantState`), and deletes the tenant's data for
 * `platform.tenant.purge_due` and for `platform.product.purge_due` of the
 * gateway, confirmed to the platform by `handleDeletionEvent`. A failed
 * deletion fails the delivery, so the platform delivers it again.
 */
async function handleEvent(
  context: IApplicationContext,
  event: IPlatformEvent,
): Promise<IResult<void, RequestError>> {
  if (event.type === "platform.user.deleted" || event.type === "platform.user.deactivated") {
    const data = dataOf(event, userEventDataSchema);
    if (!data.isOk) return data;
    const { userId } = data.value;
    return event.type === "platform.user.deleted"
      ? erasePerson(context, { event, userId })
      : revokeDeactivatedConnections(context, { event, userId });
  }
  if (event.type === "platform.tenant.updated") {
    const data = dataOf(event, tenantUpdatedDataSchema);
    if (!data.isOk) return data;
    // The final deletion follows a mark that paused everything, and its purge deletes the state.
    if (data.value.status === "being_deleted") return ok(undefined);
    return followTenantState(context, {
      event,
      change: { kind: "tenant", status: data.value.status, occurredAt: event.occurredAt },
    });
  }
  if (event.type === "platform.product.enabled" || event.type === "platform.product.disabled") {
    const data = dataOf(event, productEventDataSchema);
    if (!data.isOk) return data;
    if (data.value.productId !== SLUG) return ok(undefined);
    return followTenantState(context, {
      event,
      change: {
        kind: "product",
        isEnabled: event.type === "platform.product.enabled",
        occurredAt: event.occurredAt,
      },
    });
  }
  const outcome = await handleDeletionEvent({
    event: eventEnvelopeOf(event),
    platformUrl: context.platform.platformUrl,
    ...(context.platform.fetch === undefined ? {} : { fetch: context.platform.fetch }),
    serviceSlug: SLUG,
    credentials: context.serviceCredentials,
    // A failed deletion is `500` `internal`, with the failure as its cause.
    deleteData: (tenantId) => purgeTenantData(context, { event, tenantId }),
  });
  if (!outcome.isOk) return err(requestErrorOfStack(outcome.error));
  context.logger.info("deletion event handled", { eventId: event.id, outcome: outcome.value });
  return ok(undefined);
}
