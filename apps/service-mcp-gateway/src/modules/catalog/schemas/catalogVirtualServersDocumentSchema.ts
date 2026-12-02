import { z } from "zod";
import { catalogVirtualServersSchema } from "./catalogVirtualServersSchema.ts";

/** zod twin of `CatalogVirtualServersDocument`: one virtual server of the catalog. */
export const catalogVirtualServersDocumentSchema = z.strictObject({ data: catalogVirtualServersSchema });
