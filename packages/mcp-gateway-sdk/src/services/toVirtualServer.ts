import type { IApiError } from "@fundusstack/platform-sdk/api";
import type { IResult } from "@fundusstack/platform-sdk/core";
import { z } from "zod";
import { jsonApi } from "./jsonApi.ts";
import { timestampSchema } from "../schemas/timestampSchema.ts";
import type { IVirtualServer } from "../interfaces/IVirtualServer.ts";

/** A virtual server with its id: its names, every selected tool with its availability, and its times. */
const virtualServerSchema: z.ZodType<IVirtualServer> = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
  description: z.string(),
  tools: z.array(
    z.object({
      toolId: z.string(),
      serverId: z.string(),
      name: z.string(),
      exposedName: z.string(),
      isAvailable: z.boolean(),
    }),
  ),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

/**
 * The virtual server of a `virtual-servers` resource object. Every
 * attribute a caller decides on is checked (slug, tools, times); anything
 * else is a malformed answer of `operation`.
 *
 * @param value - The resource object as the gateway answered it.
 * @param operation - The operation that read it, for the error.
 * @returns The virtual server, or `internal` (`502`) for a malformed answer.
 */
export function toVirtualServer(value: unknown, operation: string): IResult<IVirtualServer, IApiError> {
  return jsonApi.toResource(value, { operation, type: "virtual-servers", schema: virtualServerSchema });
}
