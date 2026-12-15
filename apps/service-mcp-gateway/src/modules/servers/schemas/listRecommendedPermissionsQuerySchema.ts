import { z } from "zod";

/** Query parameters of `listRecommendedPermissions`. */
export const listRecommendedPermissionsQuerySchema = z.object({
  /** Comma-separated attributes and relationships of `recommended-permissions` to return. */
  "fields[recommended-permissions]": z.string().optional(),
  "page[size]": z.coerce.number().int().min(1).max(200).default(50),
  "page[after]": z.string().optional(),
  "page[before]": z.string().optional(),
});
