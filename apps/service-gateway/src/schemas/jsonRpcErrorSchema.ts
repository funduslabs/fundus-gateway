import { z } from "zod";

/** The `error` of a JSON-RPC response. */
export const jsonRpcErrorSchema = z.object({
  code: z.int(),
  message: z.string(),
  data: z.unknown().optional(),
});
