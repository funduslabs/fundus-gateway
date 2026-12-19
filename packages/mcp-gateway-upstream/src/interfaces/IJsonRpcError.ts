import type { z } from "zod";
import type { jsonRpcErrorSchema } from "../schemas/jsonRpcErrorSchema.ts";

/** The `error` of a JSON-RPC response: its code, its message and the optional `data`. */
export type IJsonRpcError = Readonly<z.infer<typeof jsonRpcErrorSchema>>;
