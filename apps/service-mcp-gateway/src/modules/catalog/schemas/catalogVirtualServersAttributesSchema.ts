import { z } from "zod";
import { CATALOG_CONNECTION_STATES } from "../constants/CATALOG_CONNECTION_STATES.ts";
import { CATALOG_TOOL_REASONS } from "../constants/CATALOG_TOOL_REASONS.ts";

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
      usable: z.boolean(), // oxlint-disable-line fundus/names -- API attribute, renamed with the wire names (FUN-262)
      reason: z.enum(CATALOG_TOOL_REASONS).nullable(),
      connection: z.enum(CATALOG_CONNECTION_STATES),
    }),
  ),
});
