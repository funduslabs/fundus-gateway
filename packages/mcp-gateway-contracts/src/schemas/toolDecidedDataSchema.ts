import { z } from "zod";
import { definitionHashSchema } from "./definitionHashSchema.ts";
import { resourceIdSchema } from "./resourceIdSchema.ts";

/** The decision on one pinned definition of a tool. */
export const toolDecidedDataSchema: z.ZodObject<
  {
    serverId: z.ZodUUID;
    toolId: z.ZodUUID;
    definitionHash: z.ZodString;
    approvalId: z.ZodOptional<z.ZodUUID>;
  },
  z.core.$strict
> = z.strictObject({
  serverId: resourceIdSchema(),
  toolId: resourceIdSchema(),
  definitionHash: definitionHashSchema,
  approvalId: resourceIdSchema().optional(),
});
