import { z } from "zod";
import { catalogVirtualServersAttributesSchema } from "./catalogVirtualServersAttributesSchema.ts";

/** zod twin of `CatalogVirtualServers`: one `catalog-virtual-servers` resource object. */
export const catalogVirtualServersSchema = z.strictObject({
  type: z.literal("catalog-virtual-servers"),
  id: z.string(),
  attributes: catalogVirtualServersAttributesSchema,
});
