import { z } from "zod";
import { WOULD_BE_DENIAL_GROUPINGS } from "../constants/WOULD_BE_DENIAL_GROUPINGS.ts";
import { auditTimestampSchema as timestamp } from "../../../schemas/auditTimestampSchema.ts";

/** Query parameters of `listWouldBeDenials`. */
export const listWouldBeDenialsQuerySchema = z.object({
  /** Comma-separated attributes and relationships of `would-be-denials` to return. */
  "fields[would-be-denials]": z.string().optional(),
  /** Start of the time range, inclusive; seven days before its end when left out. */
  "filter[from]": timestamp.optional(),
  /** End of the time range, exclusive; now when left out. */
  "filter[to]": timestamp.optional(),
  /** Comma-separated server ids. */
  "filter[server]": z.string().optional(),
  /** `tool` (default) or `server`. */
  groupBy: z.enum(WOULD_BE_DENIAL_GROUPINGS).default("tool"),
  "page[size]": z.coerce.number().int().min(1).max(200).default(50),
  "page[after]": z.string().optional(),
  "page[before]": z.string().optional(),
});
