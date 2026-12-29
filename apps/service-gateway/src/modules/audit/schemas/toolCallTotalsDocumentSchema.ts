import { z } from "zod";

/** A number of calls. */
const callsSchema = z.int().nonnegative();

/** zod twin of `ToolCallTotalsDocument`: the totals of a day, or none; never how many people or why. */
export const toolCallTotalsDocumentSchema = z.strictObject({
  data: z.strictObject({
    type: z.literal("tool-call-totals"),
    id: z.uuidv7(),
    attributes: z.strictObject({
      date: z.iso.date(),
      totals: z
        .strictObject({ successful: callsSchema, failed: callsSchema, blocked: callsSchema })
        .nullable(),
    }),
  }),
});
