import { z } from "zod";

/** The tenant's gateway was provisioned: its id is the event's `tenantId`, so `data` is empty. */
export const gatewayProvisionedDataSchema: z.ZodObject<{}, z.core.$strict> = z.strictObject({});
