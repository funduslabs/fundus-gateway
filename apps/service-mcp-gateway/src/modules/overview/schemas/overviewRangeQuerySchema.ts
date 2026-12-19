import { z } from "zod";
import { auditTimestampSchema } from "../../audit/schemas/auditTimestampSchema.ts";

/** Query parameters of the overview aggregates over the audit records: a time range. */
export const overviewRangeQuerySchema = z.object({
  /** Start of the time range, inclusive; seven days before its end when left out. */
  "filter[from]": auditTimestampSchema.optional(),
  /** End of the time range, exclusive; now when left out. */
  "filter[to]": auditTimestampSchema.optional(),
});

/** Query parameters of `getUsageOverview`: the time range and its sparse fieldset. */
export const usageOverviewQuerySchema = overviewRangeQuerySchema.extend({
  /** Comma-separated attributes of `usage-overviews` to return. */
  "fields[usage-overviews]": z.string().optional(),
});

/** Query parameters of `getDenialsOverview`: the time range and its sparse fieldset. */
export const denialsOverviewQuerySchema = overviewRangeQuerySchema.extend({
  /** Comma-separated attributes of `denials-overviews` to return. */
  "fields[denials-overviews]": z.string().optional(),
});
