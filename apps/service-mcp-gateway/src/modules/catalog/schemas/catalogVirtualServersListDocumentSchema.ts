import { z } from "zod";
import { listLinksSchema } from "../../../shared/http/listLinksSchema.ts";
import { catalogVirtualServersSchema } from "./catalogVirtualServersSchema.ts";

/** zod twin of `CatalogVirtualServersListDocument`: a page of the catalog's virtual servers. */
export const catalogVirtualServersListDocumentSchema = z.strictObject({
  data: z.array(catalogVirtualServersSchema),
  links: listLinksSchema,
});
