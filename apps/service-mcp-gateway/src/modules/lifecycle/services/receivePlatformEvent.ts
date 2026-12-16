import { type EventEnvelope, FundusError, ok } from "@fundusstack/core";
import type { TraceContext } from "@fundusstack/server";
import { verifyWebhookSignature } from "@fundusstack/events-server";
import { slug } from "@fundusstack/mcp-gateway-contracts";
import type { z } from "zod";
import type { ApplicationContext } from "../../../shared/interfaces/ApplicationContext.ts";
import { runInSpan } from "../../../shared/telemetry/runInSpan.ts";
import type { PlatformEvent } from "../interfaces/PlatformEvent.ts";
import { handleDeletionEvent } from "@fundusstack/platform-sdk";
import { platformEventSchema, userEventDataSchema } from "../schemas/platformEventSchema.ts";
import { erasePerson } from "./erasePerson.ts";
import { purgeTenantData } from "./purgeTenantData.ts";
import { revokeDeactivatedConnections } from "./revokeDeactivatedConnections.ts";
import { valueOf } from "../../../shared/results/valueOf.ts";

/** The platform events the gateway acts on; every other one is accepted and ignored. */
const HANDLED: ReadonlySet<string> = new Set([
  "platform.user.deleted",
  "platform.user.deactivated",
  "platform.tenant.purge_due",
  "platform.product.purge_due",
]);

/** `401` `unauthenticated`: the delivery is not signed with the configured secret, or not within five minutes. */
function unsigned(): FundusError {
  return new FundusError("unauthenticated", "The delivery carries no valid Standard Webhooks signature.", {
    status: 401,
  });
}

/** `400` `bad_request`: a signed body that is not a platform event of its `webhook-id`. */
function invalidEvent(detail: string): FundusError {
  return new FundusError("bad_request", `The delivery is not a platform event: ${detail}.`, { status: 400 });
}

/** The event's `data` as `schema` reads it; `400` otherwise. */
function dataOf<TSchema extends z.ZodType>(event: PlatformEvent, schema: TSchema): z.infer<TSchema> {
  const parsed = schema.safeParse(event.data);
  if (!parsed.success) throw invalidEvent(`data of ${event.type}`);
  return parsed.data;
}

/**
 * `receivePlatformEvent`: a platform event the platform
 * delivers to the gateway's webhook subscriber. The Standard Webhooks
 * signature is checked with `platform.webhookSecret` before anything else
 * (`401` otherwise, and always without a configured secret); `webhook-id`
 * must be the event's id. The tenant is the event's.
 * `platform.user.deleted` erases the person, `platform.user.deactivated`
 * revokes their connections, and `platform.tenant.purge_due` and
 * `platform.product.purge_due` of the gateway purge the tenant's data
 * (`handleEvent`). Every delivery is handled once, by its
 * `webhook-id`; others are accepted and ignored. The handling of an event
 * runs in a span of its own, a child of the span of the delivery
 * (`trace`).
 */
export async function receivePlatformEvent(
  context: ApplicationContext,
  input: {
    readonly headers: Readonly<Record<string, string | undefined>>;
    readonly body: string;
    readonly trace?: TraceContext;
  },
): Promise<void> {
  const secret = context.config.platform.webhookSecret;
  if (secret === undefined || !verifyWebhookSignature({ secret, headers: input.headers, body: input.body })) {
    throw unsigned();
  }
  let json: unknown;
  try {
    json = JSON.parse(input.body);
  } catch {
    throw invalidEvent("not JSON");
  }
  const parsed = platformEventSchema.safeParse(json);
  if (!parsed.success) throw invalidEvent("not an event of the platform");
  const event = parsed.data;
  if (input.headers["webhook-id"] !== event.id) throw invalidEvent("webhook-id is not the event's id");
  if (!HANDLED.has(event.type)) return;
  await runInSpan(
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
 * connections of a deactivated one, and deletes the tenant's data for
 * `platform.tenant.purge_due` and for `platform.product.purge_due` of the
 * gateway, confirmed to the platform by `handleDeletionEvent`. A failed
 * deletion fails the delivery, so the platform delivers it again.
 */
async function handleEvent(context: ApplicationContext, event: PlatformEvent): Promise<void> {
  if (event.type === "platform.user.deleted") {
    await erasePerson(context, { event, userId: dataOf(event, userEventDataSchema).userId });
    return;
  }
  if (event.type === "platform.user.deactivated") {
    await revokeDeactivatedConnections(context, { event, userId: dataOf(event, userEventDataSchema).userId });
    return;
  }
  const outcome = await handleDeletionEvent({
    // The parsed envelope; zod types an optional member as `T | undefined`.
    event: event as EventEnvelope,
    platformUrl: context.platform.platformUrl,
    ...(context.platform.fetch === undefined ? {} : { fetch: context.platform.fetch }),
    serviceSlug: slug,
    credentials: context.serviceCredentials,
    deleteData: async (tenantId) => {
      await purgeTenantData(context, { event, tenantId });
      return ok(undefined);
    },
  });
  context.logger.info("deletion event handled", { eventId: event.id, outcome: valueOf(outcome) });
}
