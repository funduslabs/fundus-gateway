import { z } from "zod";

/** Query parameters of `listReidentifications`. */
export const listReidentificationsQuerySchema = z.object({
  /** Comma-separated attributes and relationships of `reidentifications` to return. */
  "fields[reidentifications]": z.string().optional(),
  "page[size]": z.coerce.number().int().min(1).max(200).default(50),
  "page[after]": z.string().optional(),
  "page[before]": z.string().optional(),
  /** Comma-separated statuses; any of them matches. */
  "filter[status]": z.string().optional(),
  /** Comma-separated, `-` for descending. Field: `createdAt`. */
  sort: z.string().optional(),
});
