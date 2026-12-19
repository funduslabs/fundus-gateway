import { z } from "zod";
import { definitionHashSchema } from "./definitionHashSchema.ts";
import { resourceIdSchema } from "./resourceIdSchema.ts";

/** The decision on one pinned definition of a prompt. */
export const promptDecidedDataSchema: z.ZodObject<
  {
    serverId: z.ZodUUID;
    promptId: z.ZodUUID;
    definitionHash: z.ZodString;
    approvalId: z.ZodOptional<z.ZodUUID>;
  },
  z.core.$strict
> = z.strictObject({
  serverId: resourceIdSchema(),
  promptId: resourceIdSchema(),
  definitionHash: definitionHashSchema,
  approvalId: resourceIdSchema().optional(),
});
