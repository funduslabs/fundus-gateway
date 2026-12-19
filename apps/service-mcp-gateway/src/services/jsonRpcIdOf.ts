import type { H3Event } from "nitro";
import { JSON_RPC_KEY } from "../constants/JSON_RPC_KEY.ts";

/**
 * For an MCP request, the id its JSON-RPC error answers, absent before the
 * message was read or for a notification (MCP leaves `id` out then, never
 * `null`); `undefined` for any other request.
 */
export function jsonRpcIdOf(event: H3Event): { readonly id?: string | number } | undefined {
  const message = event.context[JSON_RPC_KEY];
  if (typeof message !== "object" || message === null) return undefined;
  if (!("id" in message)) return {};
  const { id } = message;
  return typeof id === "string" || typeof id === "number" ? { id } : {};
}
