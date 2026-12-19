import type { Middleware } from "nitro/h3";
import { JSON_RPC_KEY } from "../constants/JSON_RPC_KEY.ts";

/**
 * The first route middleware of the MCP endpoint: every
 * later error of the request, a `401` of the product authentication
 * included, is written by the `errorHandler` as a JSON-RPC error object,
 * not as a JSON:API document.
 */
export function jsonRpcErrors(): Middleware {
  return (event, next) => {
    event.context[JSON_RPC_KEY] = {};
    return next();
  };
}
