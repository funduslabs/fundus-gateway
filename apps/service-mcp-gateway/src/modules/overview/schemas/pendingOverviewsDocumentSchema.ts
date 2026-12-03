import { z } from "zod";
import { countSchema, timestampSchema } from "./overviewCountSchemas.ts";

/** Open requests of one kind and the oldest of them. */
const pendingSchema = z.strictObject({ count: countSchema, oldestCreatedAt: timestampSchema.nullable() });

/** zod twin of `PendingOverviewsDocument`: what waits for the caller's decision (ADR 0031 §4). */
export const pendingOverviewsDocumentSchema = z.strictObject({
  data: z.strictObject({
    type: z.literal("pending-overviews"),
    id: z.string(),
    attributes: z.strictObject({
      approvals: z.strictObject({ servers: pendingSchema, tools: pendingSchema }).nullable(),
      reidentifications: pendingSchema.nullable(),
    }),
  }),
});
