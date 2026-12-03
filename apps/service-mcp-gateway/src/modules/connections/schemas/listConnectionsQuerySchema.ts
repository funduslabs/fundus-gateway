import { z } from "zod";

/** Query parameters of `listConnections`. */
export const listConnectionsQuerySchema = z.object({
  "page[size]": z.coerce.number().int().min(1).max(200).default(50),
  "page[after]": z.string().optional(),
  "page[before]": z.string().optional(),
  /** Comma-separated server ids. */
  "filter[server]": z.string().optional(),
  /** Comma-separated, `-` for descending. Fields: `connectedAt`. */
  sort: z.string().optional(),
});
