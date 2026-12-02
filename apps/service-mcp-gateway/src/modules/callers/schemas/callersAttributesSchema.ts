import { z } from "zod";

/** zod twin of the component-free `attributes` of a `callers` resource (`getMe`). */
export const callersAttributesSchema = z.strictObject({
  tenantId: z.string(),
  principalType: z.enum(["user", "service_account"]),
  actingClientId: z.string().nullable(),
});
