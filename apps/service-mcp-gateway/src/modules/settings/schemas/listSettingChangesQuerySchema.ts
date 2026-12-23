import { z } from "zod";

/** Query parameters of `listSettingChanges`. */
export const listSettingChangesQuerySchema = z.object({
  /** Comma-separated attributes of `setting-changes` to return. */
  "fields[setting-changes]": z.string().optional(),
  "page[size]": z.coerce.number().int().min(1).max(200).default(50),
  "page[after]": z.string().optional(),
  "page[before]": z.string().optional(),
  /** Comma-separated, `-` for descending. Fields: `changedAt`. */
  sort: z.string().optional(),
});
