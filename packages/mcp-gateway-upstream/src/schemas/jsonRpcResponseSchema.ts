import { z } from "zod";

/** The `error` of a JSON-RPC response. */
const jsonRpcErrorSchema = z.object({
  code: z.int(),
  message: z.string(),
  data: z.unknown().optional(),
});

/** A JSON-RPC response: a `result` object or an `error`, never both. */
export const jsonRpcResponseSchema = z.union([
  z.object({
    jsonrpc: z.literal("2.0"),
    id: z.union([z.string(), z.number(), z.null()]),
    result: z.record(z.string(), z.unknown()),
  }),
  z.object({
    jsonrpc: z.literal("2.0"),
    id: z.union([z.string(), z.number(), z.null()]),
    error: jsonRpcErrorSchema,
  }),
]);
