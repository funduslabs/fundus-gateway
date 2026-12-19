import type { H3Event } from "nitro";
import { JSON_RPC_KEY } from "../constants/JSON_RPC_KEY.ts";

/**
 * For an MCP request, the id its JSON-RPC error answers, absent before the
 * message was read or for a notification (MCP leaves `id` out then, never
 * `null`); `undefined` for any other request.
 */
export function jsonRpcIdOf(event: H3Event): { readonly id?: string | number } | undefined {
  return event.context[JSON_RPC_KEY] as { readonly id?: string | number } | undefined;
}
