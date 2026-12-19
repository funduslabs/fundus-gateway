import { z } from "zod";
import { overviewRangeQuerySchema } from "./overviewRangeQuerySchema.ts";

/** Query parameters of `getUsageOverview`: the time range and its sparse fieldset. */
export const usageOverviewQuerySchema = overviewRangeQuerySchema.extend({
  /** Comma-separated attributes of `usage-overviews` to return. */
  "fields[usage-overviews]": z.string().optional(),
});
