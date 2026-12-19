import { z } from "zod";
import { stoppedOverviewAttributesSchema } from "./stoppedOverviewAttributesSchema.ts";

/** zod twin of `StoppedOverviewsDocument`: what is stopped now. */
export const stoppedOverviewsDocumentSchema = z.strictObject({
  data: z.strictObject({
    type: z.literal("stopped-overviews"),
    id: z.string(),
    attributes: stoppedOverviewAttributesSchema,
  }),
});
