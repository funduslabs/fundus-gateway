import { z } from "zod";
import { auditTimestampSchema } from "../../audit/schemas/auditTimestampSchema.ts";

/** Query parameters of the overview aggregates over the audit records: a time range. */
export const overviewRangeQuerySchema = z.object({
  /** Start of the time range, inclusive; seven days before its end when left out. */
  "filter[from]": auditTimestampSchema.optional(),
  /** End of the time range, exclusive; now when left out. */
  "filter[to]": auditTimestampSchema.optional(),
});
