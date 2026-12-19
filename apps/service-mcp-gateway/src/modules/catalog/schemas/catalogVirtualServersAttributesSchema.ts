import { z } from "zod";
import { catalogConnectionStates } from "../constants/catalogConnectionStates.ts";
import { catalogToolReasons } from "../constants/catalogToolReasons.ts";

/** zod twin of `CatalogVirtualServersAttributes`: a virtual server as the catalog shows it to the caller. */
export const catalogVirtualServersAttributesSchema = z.strictObject({
  name: z.string(),
  slug: z.string(),
  description: z.string(),
  mcpPath: z.string().startsWith("/"),
  tools: z.array(
    z.strictObject({
      toolId: z.string(),
      exposedName: z.string(),
      name: z.string(),
      title: z.string().nullable(),
      description: z.strictObject({ en: z.string(), de: z.string() }),
      descriptionSource: z.enum(["template", "server"]),
      serverId: z.string(),
      serverName: z.string(),
      usable: z.boolean(),
      reason: z.enum(catalogToolReasons).nullable(),
      connection: z.enum(catalogConnectionStates),
    }),
  ),
});
