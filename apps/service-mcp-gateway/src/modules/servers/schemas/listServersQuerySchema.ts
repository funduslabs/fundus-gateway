import { z } from "zod";

/** Query parameters of `listServers`. */
export const listServersQuerySchema = z.object({
  /** Comma-separated attributes and relationships of `servers` to return. */
  "fields[servers]": z.string().optional(),
  "page[size]": z.coerce.number().int().min(1).max(200).default(50),
  "page[after]": z.string().optional(),
  "page[before]": z.string().optional(),
  /** Comma-separated statuses; any of them matches. */
  "filter[status]": z.string().optional(),
  /** Comma-separated user or team ids; any of them matches. */
  "filter[owner]": z.string().optional(),
  /** Text found, ignoring case, in the name, description or prefix. */
  "filter[search]": z.string().max(100).optional(),
  /** Comma-separated, `-` for descending. Fields: `createdAt`, `name`. */
  sort: z.string().optional(),
});
