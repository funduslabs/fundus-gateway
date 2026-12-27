import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { SLUG } from "@fundusstack/gateway-sdk/contracts";
import { handleDeletionEvent } from "@fundusstack/platform-sdk";
import type { z } from "zod";
import type { IApplicationContext } from "../../../interfaces/IApplicationContext.ts";
import type { IPlatformEvent } from "../interfaces/IPlatformEvent.ts";
import { invalidPlatformEvent } from "../errors/invalidPlatformEvent.ts";
import { productEventDataSchema } from "../schemas/productEventDataSchema.ts";
import { tenantUpdatedDataSchema } from "../schemas/tenantUpdatedDataSchema.ts";
import { userEventDataSchema } from "../schemas/userEventDataSchema.ts";
import { erasePerson } from "./erasePerson.ts";
import { eventEnvelopeOf } from "./eventEnvelopeOf.ts";
import { followTenantState } from "./followTenantState.ts";
import { platformDomainsOf } from "../../../services/platformDomainsOf.ts";
import { purgeTenantData } from "./purgeTenantData.ts";
import { revokeDeactivatedConnections } from "./revokeDeactivatedConnections.ts";
import { requestErrorOfStack } from "../../../errors/requestErrorOfStack.ts";

/**
 * The event's `data` as `schema` reads it; `400` otherwise.
 *
 * @param event - The platform event.
 * @param schema - The schema of its data.
 * @returns The parsed data, or the `400`.
 */
function dataOf<TSchema extends z.ZodType>(
  event: IPlatformEvent,
  schema: TSchema,
): IResult<z.infer<TSchema>, IRequestError> {
  const parsed = schema.safeParse(event.data);
  return parsed.success ? ok(parsed.data) : err(invalidPlatformEvent(`data of ${event.type}`));
}

/**
 * Erases a deleted person or revokes the connections of a deactivated one.
 *
 * @param context - The application context.
 * @param event - A `platform.user.deleted` or `platform.user.deactivated` event.
 * @returns Nothing, or the `400` of its data or the error of handling it.
 */
async function handleUserEvent(
  context: IApplicationContext,
  event: IPlatformEvent,
): Promise<IResult<void, IRequestError>> {
  const data = dataOf(event, userEventDataSchema);
  if (!data.isOk) return data;
  const { userId } = data.value;
  return event.type === "platform.user.deleted"
    ? erasePerson(context, { event, userId })
    : revokeDeactivatedConnections(context, { event, userId });
}

/**
 * Follows the tenant's state; the final deletion follows a mark that paused
 * everything, and its purge deletes the state.
 *
 * @param context - The application context.
 * @param event - A `platform.tenant.updated` event.
 * @returns Nothing, or the `400` of its data or the error of handling it.
 */
async function handleTenantUpdated(
  context: IApplicationContext,
  event: IPlatformEvent,
): Promise<IResult<void, IRequestError>> {
  const data = dataOf(event, tenantUpdatedDataSchema);
  if (!data.isOk) return data;
  if (data.value.status === "being_deleted") return ok(undefined);
  return followTenantState(context, {
    event,
    change: { kind: "tenant", status: data.value.status, occurredAt: event.occurredAt },
  });
}

/**
 * Follows whether the gateway is enabled for the tenant and provisions its
 * gateway once it is enabled (`lifecycle.provisionGateway`); events of other
 * products are ignored.
 *
 * @param context - The application context.
 * @param event - A `platform.product.enabled` or `platform.product.disabled` event.
 * @returns Nothing, or the `400` of its data or the error of handling it.
 */
async function handleProductEvent(
  context: IApplicationContext,
  event: IPlatformEvent,
): Promise<IResult<void, IRequestError>> {
  const data = dataOf(event, productEventDataSchema);
  if (!data.isOk) return data;
  if (data.value.productId !== SLUG) return ok(undefined);
  const isEnabled = event.type === "platform.product.enabled";
  const followed = await followTenantState(context, {
    event,
    change: { kind: "product", isEnabled, occurredAt: event.occurredAt },
  });
  if (!followed.isOk || !isEnabled) return followed;
  return context.lifecycle.provisionGateway(context, event.tenantId);
}

/**
 * Deletes the tenant's data for `platform.tenant.purge_due` and for
 * `platform.product.purge_due` of the gateway, confirmed to the platform by
 * `handleDeletionEvent`. A failed deletion fails the delivery, so the
 * platform delivers it again.
 *
 * @param context - The application context.
 * @param event - A purge event.
 * @returns Nothing, or the error of the deletion.
 */
async function handleDeletion(
  context: IApplicationContext,
  event: IPlatformEvent,
): Promise<IResult<void, IRequestError>> {
  const outcome = await handleDeletionEvent({
    event: eventEnvelopeOf(event),
    ...platformDomainsOf(context.platform),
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

/**
 * Acts on one platform event: erases a deleted person, revokes the
 * connections of a deactivated one, follows the state of the tenant and of
 * its gateway (`followTenantState`), and deletes the tenant's data for
 * `platform.tenant.purge_due` and for `platform.product.purge_due` of the
 * gateway, confirmed to the platform by `handleDeletionEvent`. A failed
 * deletion fails the delivery, so the platform delivers it again.
 *
 * @param context - The application context, with the logger of the event's span.
 * @param event - A platform event the gateway acts on.
 * @returns Nothing, or the `400` of its data or the error of handling it.
 */
export async function handlePlatformEvent(
  context: IApplicationContext,
  event: IPlatformEvent,
): Promise<IResult<void, IRequestError>> {
  if (event.type === "platform.user.deleted" || event.type === "platform.user.deactivated") {
    return handleUserEvent(context, event);
  }
  if (event.type === "platform.tenant.updated") return handleTenantUpdated(context, event);
  if (event.type === "platform.product.enabled" || event.type === "platform.product.disabled") {
    return handleProductEvent(context, event);
  }
  return handleDeletion(context, event);
}
