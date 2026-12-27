import { z } from "zod";

/** Query parameters of `listCredentialModes`. */
export const listCredentialModesQuerySchema = z.object({
  /** Comma-separated attributes and relationships of `credential-modes` to return. */
  "fields[credential-modes]": z.string().optional(),
  "page[size]": z.coerce.number().int().min(1).max(200).default(50),
  "page[after]": z.string().optional(),
  "page[before]": z.string().optional(),
});
