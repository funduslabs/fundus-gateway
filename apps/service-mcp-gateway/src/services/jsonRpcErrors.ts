import type { Middleware } from "nitro/h3";
import { JSON_RPC_KEY } from "../constants/JSON_RPC_KEY.ts";

/**
 * The first route middleware of the MCP endpoint: every
 * later error of the request, a `401` of the product authentication
 * included, is written by the `errorHandler` as a JSON-RPC error object,
 * not as a JSON:API document.
 *
 * @returns The middleware, which marks the request as a JSON-RPC one before anything reads its message.
 */
export function jsonRpcErrors(): Middleware {
  return (event, next) => {
    Object.assign(event.context, { [JSON_RPC_KEY]: {} });
    return next();
  };
}
