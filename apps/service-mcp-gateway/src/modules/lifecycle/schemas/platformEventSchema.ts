import { z } from "zod";

/** The platform's ids: a prefix of three letters and the id, e.g. `usr_…`. */
function platformIdSchema(prefix: string) {
  return z.string().regex(new RegExp(`^${prefix}_[A-Za-z0-9]{1,64}$`, "u"), `must be a ${prefix}_ id.`);
}

/**
 * A platform event as the platform delivers it to a product's webhook
 * subscriber (`products[].webhooks`, G-0011 §8.3): a `FundusEvent` of
 * source `fundus-platform`. Only what the gateway reads is checked; other
 * fields are allowed, since the platform may add some.
 */
export const platformEventSchema = z.looseObject({
  id: platformIdSchema("evt"),
  type: z.string().regex(/^[a-z][a-z0-9_]*\.[a-z][a-z0-9_]*$/u, "must be a platform event type."),
  source: z.literal("fundus-platform"),
  tenantId: platformIdSchema("ten"),
  occurredAt: z.iso.datetime({ offset: true }),
  data: z.record(z.string(), z.unknown()),
});

/** `data` of `user.deleted` and `user.deactivated`: the user. */
export const userEventDataSchema = z.looseObject({ userId: platformIdSchema("usr") });

/** `data` of the `license.*` events (ADR G-0012 §12.6): the license, its product and, once expired, `dataRetainedUntil`. */
export const licenseEventDataSchema = z.looseObject({
  licenseId: platformIdSchema("lic"),
  productId: z.string().min(1),
  dataRetainedUntil: z.iso.datetime({ offset: true }).optional(),
});
