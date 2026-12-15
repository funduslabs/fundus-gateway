import { FundusError } from "@funduslabs/core";
import type { TraceContext } from "@funduslabs/server";
import { verifyWebhookSignature } from "@funduslabs/events-server";
import { slug } from "@fundusstack/mcp-gateway-contracts";
import type { z } from "zod";
import type { ApplicationContext } from "../../../shared/interfaces/ApplicationContext.ts";
import { runInSpan } from "../../../shared/telemetry/runInSpan.ts";
import type { PlatformEvent } from "../interfaces/PlatformEvent.ts";
import {
  licenseEventDataSchema,
  platformEventSchema,
  userEventDataSchema,
} from "../schemas/platformEventSchema.ts";
import { erasePerson } from "./erasePerson.ts";
import { followLicense } from "./followLicense.ts";
import { purgeTenantData } from "./purgeTenantData.ts";
import { readTenantLicense } from "./readTenantLicense.ts";
import { revokeDeactivatedConnections } from "./revokeDeactivatedConnections.ts";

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
 * must be the event's id. The tenant is the event's, and only a tenant
 * that holds a license of the gateway, as the platform reports with the
 * gateway's product credential, is acted on. `user.deleted` erases the
 * person, `user.deactivated` revokes their connections, `license.*` of the
 * gateway's license follows its access and `license.data_purge_due`
 * purges the tenant's data. Every delivery is handled once, by its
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
  if (!parsed.success) throw invalidEvent("not a FundusEvent of fundus-platform");
  const event = parsed.data;
  if (input.headers["webhook-id"] !== event.id) throw invalidEvent("webhook-id is not the event's id");
  const handled =
    event.type === "user.deleted" || event.type === "user.deactivated" || event.type.startsWith("license.");
  if (!handled) return;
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

/** Acts on an event the gateway handles, for a tenant that holds a license of the gateway. */
async function handleEvent(context: ApplicationContext, event: PlatformEvent): Promise<void> {
  const license = await readTenantLicense(context, event.tenantId);
  if (license === undefined) {
    context.logger.debug("platform event of a tenant without a license ignored", { eventId: event.id });
    return;
  }
  if (event.type === "user.deleted") {
    await erasePerson(context, { event, userId: dataOf(event, userEventDataSchema).userId });
    return;
  }
  if (event.type === "user.deactivated") {
    await revokeDeactivatedConnections(context, { event, userId: dataOf(event, userEventDataSchema).userId });
    return;
  }
  const data = dataOf(event, licenseEventDataSchema);
  if (data.productId !== slug) return;
  if (event.type === "license.data_purge_due") {
    await purgeTenantData(context, {
      event,
      license,
      licenseId: data.licenseId,
      dataRetainedUntil: data.dataRetainedUntil,
    });
    return;
  }
  await followLicense(context, { event });
}
