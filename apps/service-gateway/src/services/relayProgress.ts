import type { IExchangeJsonRpcArgs } from "../interfaces/IExchangeJsonRpcArgs.ts";
import { isJsonObject } from "./isJsonObject.ts";

/**
 * Hands a `notifications/progress` to `onProgress` when it is well-formed
 * and for this request's token. A notification has no id; a request from
 * the server is not part of this transport version and is dropped.
 *
 * @param input - The request: its progress token and `onProgress`.
 * @param message - A JSON-RPC message with a `method` the server sent on the stream.
 */
export function relayProgress(input: IExchangeJsonRpcArgs, message: Readonly<Record<string, unknown>>): void {
  if (message["method"] !== "notifications/progress" || "id" in message) return;
  const params = message["params"];
  if (input.progressToken === undefined || !isJsonObject(params)) return;
  if (params["progressToken"] !== input.progressToken || typeof params["progress"] !== "number") return;
  input.onProgress?.(params);
}
