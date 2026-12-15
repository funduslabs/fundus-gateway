import { z } from "zod";
import { isUnstorableText } from "../../../shared/text/isUnstorableText.ts";

/** Query parameters of `listCatalogVirtualServers`. */
export const listCatalogVirtualServersQuerySchema = z.object({
  /** Comma-separated attributes and relationships of `catalog-virtual-servers` to return. */
  "fields[catalog-virtual-servers]": z.string().optional(),
  "page[size]": z.coerce.number().int().min(1).max(50).default(20),
  "page[after]": z.string().optional(),
  "page[before]": z.string().optional(),
  /** Text found, ignoring case, in the names and descriptions of the virtual servers and their tools. */
  "filter[search]": z
    .string()
    .max(100)
    .refine((search) => !isUnstorableText(search), "Must not hold NUL or an unpaired surrogate.")
    .optional(),
  /** `true` for the tools the caller can use now only, `false` for those they cannot. */
  "filter[usable]": z.enum(["true", "false"]).optional(),
  /** Comma-separated, `-` for descending. Fields: `name`, `slug`. */
  sort: z.string().optional(),
});
