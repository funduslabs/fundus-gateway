import { z } from "zod";

/**
 * zod twin of the `getManifest` response: the manifest of
 * `@funduslabs/mcp-gateway-contracts`, whose full schema belongs to
 * `@funduslabs/manifest`; this checks only the members the route documents.
 */
export const manifestDocumentSchema = z.looseObject({
  id: z.literal("mcp-gateway"),
  name: z.string(),
  version: z.string(),
  requiredPlatformVersion: z.string(),
});
