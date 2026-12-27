import type { IApiError } from "@fundusstack/platform-sdk/api";
import { type IResult, ok } from "@fundusstack/platform-sdk/core";
import { z } from "zod";
import { jsonApi } from "./jsonApi.ts";
import { localizedTextSchema } from "../schemas/localizedTextSchema.ts";
import type { ICatalogVirtualServer } from "../interfaces/ICatalogVirtualServer.ts";

/** A tool of the catalog: its ids, names and descriptions, its usability with the reason and its connection. */
const catalogToolSchema = z
  .object({
    toolId: z.string(),
    exposedName: z.string(),
    name: z.string(),
    title: z.string().nullable(),
    description: localizedTextSchema,
    descriptionSource: z.enum(["template", "server"]),
    serverId: z.string(),
    serverName: z.string(),
    isUsable: z.boolean(),
    reason: z
      .enum(["stopped", "awaiting_approval", "server_unavailable", "unavailable", "permission_missing"])
      .nullable(),
    connection: z.enum(["not_required", "missing", "connected"]),
  })
  // A usable tool has no reason, and one that is not usable has one.
  .refine((tool) => tool.isUsable === (tool.reason === null));

/** A catalog virtual server with its id: its names, its documented MCP path and every tool. */
const catalogVirtualServerSchema: z.ZodType<Omit<ICatalogVirtualServer, "mcpUrl">> = z
  .object({
    id: z.string(),
    name: z.string(),
    slug: z.string(),
    description: z.string(),
    mcpPath: z.string(),
    tools: z.array(catalogToolSchema),
  })
  // The documented path only: an answer must not send clients to another origin.
  .refine((virtualServer) => virtualServer.mcpPath === `/api/mcp-gateway/v1/mcp/${virtualServer.slug}`);

/**
 * The virtual server of a `catalog-virtual-servers` resource object, with
 * `mcpUrl`: its `mcpPath` at `origin`, the tenant origin the client calls.
 * Every tool's descriptions, usability, reason and connection are checked;
 * anything else is a malformed answer of `operation`.
 *
 * @param value - The resource object as the gateway answered it.
 * @param operation - The operation that read it, for the error.
 * @param origin - The tenant origin the client calls, which `mcpUrl` is resolved against.
 * @returns The virtual server, or `internal` (`502`) for a malformed answer.
 */
export function toCatalogVirtualServer(
  value: unknown,
  operation: string,
  origin: string,
): IResult<ICatalogVirtualServer, IApiError> {
  const virtualServer = jsonApi.toResource(value, {
    operation,
    type: "catalog-virtual-servers",
    schema: catalogVirtualServerSchema,
  });
  if (!virtualServer.isOk) return virtualServer;
  return ok({ ...virtualServer.value, mcpUrl: new URL(virtualServer.value.mcpPath, origin).href });
}
