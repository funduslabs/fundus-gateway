import { z } from "zod";
import { virtualServerIdSchema } from "../../virtualServers/schemas/virtualServerIdSchema.ts";

/** Path parameters of `getCatalogVirtualServer` (`/v1/catalog/virtual-servers/{id}`); a malformed id is a `404`. */
export const catalogVirtualServerPathSchema = z.object({ id: virtualServerIdSchema });
