import { attemptSync, err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError, ITraceContext } from "@fundusstack/server-sdk/http";
import { verifyWebhookSignature } from "@fundusstack/server-sdk/webhooks";
import type { IApplicationContext } from "../../../interfaces/IApplicationContext.ts";
import { runInSpan } from "../../../services/runInSpan.ts";
import { invalidPlatformEvent } from "../errors/invalidPlatformEvent.ts";
import { platformEventSchema } from "../schemas/platformEventSchema.ts";
import { handlePlatformEvent } from "./handlePlatformEvent.ts";

/** The platform events the gateway acts on besides those about secrets; every other one is accepted and ignored. */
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
function unsigned(): IRequestError {
  return { code: "unauthenticated", detail: "The delivery carries no valid Standard Webhooks signature." };
}

/**
 * `receivePlatformEvent`: a platform event the platform
 * delivers to the gateway's webhook subscriber. The Standard Webhooks
 * signature is checked with `platform.webhookSecret` before anything else
 * (`401` otherwise, and always without a configured secret); `webhook-id`
 * must be the event's id. The tenant is the event's. An event about
 * secrets drops the values every replica keeps in memory (`secretEvents`,
 * `503` when it cannot be passed on, so the platform delivers it again).
 * `platform.user.deleted` erases the person, `platform.user.deactivated`
 * revokes their connections, `platform.tenant.updated` and
 * `platform.product.enabled` and `.disabled` of the gateway pause or resume
 * the tenant's background work, and `platform.tenant.purge_due` and
 * `platform.product.purge_due` of the gateway purge the tenant's data
 * (`handlePlatformEvent`). Every delivery is handled once, by its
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
    readonly trace?: ITraceContext;
  },
): Promise<IResult<void, IRequestError>> {
  const secret = context.config.platform.webhookSecret;
  if (secret === undefined || !verifyWebhookSignature({ secret, headers: input.headers, body: input.body })) {
    return err(unsigned());
  }
  const json = attemptSync((): unknown => JSON.parse(input.body));
  if (!json.isOk) return err(invalidPlatformEvent("not JSON"));
  const parsed = platformEventSchema.safeParse(json.value);
  if (!parsed.success) return err(invalidPlatformEvent("not an event of the platform"));
  const event = parsed.data;
  if (input.headers["webhook-id"] !== event.id)
    return err(invalidPlatformEvent("webhook-id is not the event's id"));
  const relayed = await context.secretEvents.publish(event);
  if (!relayed.isOk) return relayed;
  if (!HANDLED.has(event.type)) return ok(undefined);
  return runInSpan(
    context,
    {
      name: "fundus.mcp-gateway.platform_event.process",
      kind: "consumer",
      ...(input.trace === undefined ? {} : { parent: input.trace }),
      attributes: { "fundus.mcp-gateway.event.type": event.type },
    },
    (logger) => handlePlatformEvent({ ...context, logger }, event),
  );
}
