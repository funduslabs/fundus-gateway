import { z } from "zod";

/**
 * The one JSON-RPC message a client may POST (MCP 2026-07-28, Streamable
 * HTTP): a request with a string or number `id`, or a notification without
 * one. A response, a batch or a `null` id is not one.
 */
export const mcpMessageSchema = z.strictObject({
  jsonrpc: z.literal("2.0"),
  id: z.union([z.string(), z.number()]).optional(),
  method: z.string().min(1),
  params: z.record(z.string(), z.unknown()).optional(),
});
