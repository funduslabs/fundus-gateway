import { z } from "zod";
import { CALLER_TYPES } from "../constants/CALLER_TYPES.ts";

/** zod twin of `ToolPermissionChecksDocument`: the answer of `getToolPermissionCheck`. */
export const toolPermissionChecksDocumentSchema = z.strictObject({
  data: z.strictObject({
    type: z.literal("tool-permission-checks"),
    id: z.string(),
    attributes: z.strictObject({
      subject: z.strictObject({ type: z.enum(CALLER_TYPES), id: z.string() }),
      allowed: z.boolean(), // oxlint-disable-line fundus/names -- API attribute, renamed with the wire names (FUN-262)
      call: z.boolean(), // oxlint-disable-line fundus/names -- API attribute, renamed with the wire names (FUN-262)
      granted: z.boolean(), // oxlint-disable-line fundus/names -- API attribute, renamed with the wire names (FUN-262)
      available: z.boolean(), // oxlint-disable-line fundus/names -- API attribute, renamed with the wire names (FUN-262)
      admitted: z.boolean(), // oxlint-disable-line fundus/names -- API attribute, renamed with the wire names (FUN-262)
    }),
    relationships: z.strictObject({
      tool: z.strictObject({ data: z.strictObject({ type: z.literal("tools"), id: z.string() }) }),
    }),
  }),
});
