import { z } from "zod";

/** zod twin of `Settings`: the one `settings` resource object of a tenant, whose id is the tenant id. */
export const settingsSchema = z.strictObject({
  type: z.literal("settings"),
  id: z.string(),
  attributes: z.strictObject({ isSecondApproverRequired: z.boolean() }),
});
