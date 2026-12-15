import { z } from "zod";
import { isUnstorableText } from "../../../shared/text/isUnstorableText.ts";

/** Query parameters of `listVirtualServers`. */
export const listVirtualServersQuerySchema = z.object({
  /** Comma-separated attributes and relationships of `virtual-servers` to return. */
  "fields[virtual-servers]": z.string().optional(),
  "page[size]": z.coerce.number().int().min(1).max(200).default(50),
  "page[after]": z.string().optional(),
  "page[before]": z.string().optional(),
  /** Text found, ignoring case, in the name, slug or description. */
  "filter[search]": z
    .string()
    .max(100)
    .refine((search) => !isUnstorableText(search), "Must not hold NUL or an unpaired surrogate.")
    .optional(),
  /** Comma-separated, `-` for descending. Fields: `createdAt`, `name`. */
  sort: z.string().optional(),
});
