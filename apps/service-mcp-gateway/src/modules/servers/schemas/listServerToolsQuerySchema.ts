import { z } from "zod";

/** Query parameters of `listServerTools`. */
export const listServerToolsQuerySchema = z.object({
  /** Comma-separated attributes and relationships of `tools` to return. */
  "fields[tools]": z.string().optional(),
  "page[size]": z.coerce.number().int().min(1).max(200).default(50),
  "page[after]": z.string().optional(),
  "page[before]": z.string().optional(),
  /** Comma-separated, `-` for descending. Fields: `name`. */
  sort: z.string().optional(),
});
