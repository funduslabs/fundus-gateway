import { z } from "zod";
import { TOOL_CALL_TOTALS_RULES } from "../constants/TOOL_CALL_TOTALS_RULES.ts";

/** zod twin of `ToolCallTotalsCreateDocument`: the request body of `countToolCalls`. */
export const toolCallTotalsCreateDocumentSchema = z.strictObject({
  data: z.strictObject({
    type: z.literal("tool-call-totals"),
    attributes: z.strictObject({
      date: z.iso.date("Must be a day as YYYY-MM-DD."),
      userIds: z.array(z.uuidv7("Must be a user id.")).max(TOOL_CALL_TOTALS_RULES.maxUsers),
    }),
  }),
});
