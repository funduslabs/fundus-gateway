import { z } from "zod";

/** zod twin of the `attributes` of a `gateways` resource. */
export const gatewaysAttributesSchema = z.strictObject({
  createdAt: z.iso.datetime({ offset: true }),
});
