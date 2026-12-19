import type { z } from "zod";
import type { catalogVirtualServersSchema } from "../schemas/catalogVirtualServersSchema.ts";

/** A `catalog-virtual-servers` resource object. */
export type ICatalogVirtualServerResource = z.infer<typeof catalogVirtualServersSchema>;
