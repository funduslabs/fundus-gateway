import { z } from "zod";
import { wouldBeDenialGroupings } from "../wouldBeDenialConstants.ts";
import { auditTimestampSchema as timestamp } from "./auditTimestampSchema.ts";

/** Query parameters of `listWouldBeDenials`. */
export const listWouldBeDenialsQuerySchema = z.object({
  /** Start of the time range, inclusive; seven days before its end when left out. */
  "filter[from]": timestamp.optional(),
  /** End of the time range, exclusive; now when left out. */
  "filter[to]": timestamp.optional(),
  /** Comma-separated server ids. */
  "filter[server]": z.string().optional(),
  /** `tool` (default) or `server`. */
  groupBy: z.enum(wouldBeDenialGroupings).default("tool"),
});
