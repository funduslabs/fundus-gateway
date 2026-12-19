import type { H3Event } from "nitro";
import { JSON_RPC_KEY } from "../constants/JSON_RPC_KEY.ts";

/**
 * Keeps the id of the request's JSON-RPC message, so that its errors answer it.
 *
 * @param event - The MCP request.
 * @param id - The message's id; `undefined` for a notification, which keeps nothing.
 */
export function rememberJsonRpcId(event: H3Event, id: string | number | undefined): void {
  if (id !== undefined) Object.assign(event.context, { [JSON_RPC_KEY]: { id } });
}
