import { z } from "zod";
import { CALLER_TYPES } from "../constants/CALLER_TYPES.ts";

/** zod twin of `ToolPermissionChecksDocument`: the answer of `getToolPermissionCheck`. */
export const toolPermissionChecksDocumentSchema = z.strictObject({
  data: z.strictObject({
    type: z.literal("tool-permission-checks"),
    id: z.string(),
    attributes: z.strictObject({
      subject: z.strictObject({ type: z.enum(CALLER_TYPES), id: z.string() }),
      allowed: z.boolean(),
      call: z.boolean(),
      granted: z.boolean(),
      available: z.boolean(),
      admitted: z.boolean(),
    }),
    relationships: z.strictObject({
      tool: z.strictObject({ data: z.strictObject({ type: z.literal("tools"), id: z.string() }) }),
    }),
  }),
});
