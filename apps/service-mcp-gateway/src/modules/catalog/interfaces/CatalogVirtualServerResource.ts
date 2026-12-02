import type { z } from "zod";
import type { catalogVirtualServersSchema } from "../schemas/catalogVirtualServersSchema.ts";

/** A `catalog-virtual-servers` resource object. */
export type CatalogVirtualServerResource = z.infer<typeof catalogVirtualServersSchema>;
