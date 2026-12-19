import type { H3Event } from "nitro";
import { jsonRpcKey } from "../constants/jsonRpcKey.ts";

/**
 * For an MCP request, the id its JSON-RPC error answers, absent before the
 * message was read or for a notification (MCP leaves `id` out then, never
 * `null`); `undefined` for any other request.
 */
export function jsonRpcIdOf(event: H3Event): { readonly id?: string | number } | undefined {
  return event.context[jsonRpcKey] as { readonly id?: string | number } | undefined;
}
