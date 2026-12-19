import { eventEnvelopeSchema } from "@fundusstack/core";
import { z } from "zod";

/** A platform event as the platform delivers it: the plain envelope of its webhooks. */
export const platformEventSchema = eventEnvelopeSchema;

/** `data` of `platform.user.deleted` and `platform.user.deactivated`. */
export const userEventDataSchema = z.looseObject({ userId: z.uuid() });

/** `data` of `platform.tenant.updated`: the tenant's status after the change. */
export const tenantUpdatedDataSchema = z.looseObject({ status: z.string() });

/** `data` of `platform.product.enabled` and `platform.product.disabled`: the product's slug. */
export const productEventDataSchema = z.looseObject({ productId: z.string() });
