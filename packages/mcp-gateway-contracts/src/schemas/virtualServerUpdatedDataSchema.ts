import { z } from "zod";
import { changedFieldsSchema } from "./changedFieldsSchema.ts";
import { resourceIdSchema } from "./resourceIdSchema.ts";

/** A changed virtual server: the names of its changed attributes. */
export const virtualServerUpdatedDataSchema: z.ZodObject<
  { virtualServerId: z.ZodUUID; changedFields: z.ZodArray<z.ZodString> },
  z.core.$strict
> = z.strictObject({
  virtualServerId: resourceIdSchema(),
  changedFields: changedFieldsSchema,
});
