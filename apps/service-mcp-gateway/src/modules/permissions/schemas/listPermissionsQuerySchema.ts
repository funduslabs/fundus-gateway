import { z } from "zod";

/** Query parameters of `listPermissions`. */
export const listPermissionsQuerySchema = z.object({
  /** Comma-separated attributes and relationships of `permissions` to return. */
  "fields[permissions]": z.string().optional(),
  "page[size]": z.coerce.number().int().min(1).max(200).default(50),
  "page[after]": z.string().optional(),
  "page[before]": z.string().optional(),
  /** Comma-separated server ids: grants on the server and on its tools. */
  "filter[server]": z.string().optional(),
  /** Comma-separated tool ids. */
  "filter[tool]": z.string().optional(),
  /** Comma-separated user, service account or team ids: grants to them directly. */
  "filter[subject]": z.string().optional(),
  /** Comma-separated accesses. */
  "filter[access]": z.string().optional(),
  /** Comma-separated, `-` for descending. Fields: `createdAt`. */
  sort: z.string().optional(),
});
