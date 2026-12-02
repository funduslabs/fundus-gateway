import { z } from "zod";

/** A JSON-RPC id of a response to a request. */
const id = z.union([z.string(), z.number()]);

/**
 * The `200` answer of the MCP endpoint (`McpResponse` in the OpenAPI
 * document): the JSON-RPC response to the request, a result with its
 * `resultType` or an error with a `reason` in `data`.
 */
export const mcpResponseSchema = z.union([
  z.strictObject({
    jsonrpc: z.literal("2.0"),
    id,
    result: z.looseObject({ resultType: z.enum(["complete", "input_required"]) }),
  }),
  z.strictObject({
    jsonrpc: z.literal("2.0"),
    id,
    error: z.strictObject({
      code: z.int(),
      message: z.string(),
      data: z.looseObject({ reason: z.string() }).optional(),
    }),
  }),
]);
