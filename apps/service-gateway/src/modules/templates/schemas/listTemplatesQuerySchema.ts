import { z } from "zod";

/** Query parameters of `listTemplates`. */
export const listTemplatesQuerySchema = z.object({
  /** Comma-separated attributes and relationships of `templates` to return. */
  "fields[templates]": z.string().optional(),
  "page[size]": z.coerce.number().int().min(1).max(200).default(50),
  "page[after]": z.string().optional(),
  "page[before]": z.string().optional(),
});
