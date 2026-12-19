import { z } from "zod";
import { jsonRpcErrorSchema } from "./jsonRpcErrorSchema.ts";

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
