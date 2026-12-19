import { z } from "zod";
import { overviewRangeQuerySchema } from "./overviewRangeQuerySchema.ts";

/** Query parameters of `getDenialsOverview`: the time range and its sparse fieldset. */
export const denialsOverviewQuerySchema = overviewRangeQuerySchema.extend({
  /** Comma-separated attributes of `denials-overviews` to return. */
  "fields[denials-overviews]": z.string().optional(),
});
