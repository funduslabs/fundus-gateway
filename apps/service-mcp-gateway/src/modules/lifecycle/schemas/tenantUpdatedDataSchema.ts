import { z } from "zod";

/** `data` of `platform.tenant.updated`: the tenant's status after the change. */
export const tenantUpdatedDataSchema = z.looseObject({ status: z.string() });
