import { z } from "zod";
import { virtualServerIdSchema } from "../../virtual_servers/index.ts";

/** Path parameters of `getCatalogVirtualServer` (`/v1/catalog/virtual-servers/{id}`); a malformed id is a `404`. */
export const catalogVirtualServerPathSchema = z.object({ id: virtualServerIdSchema });
