import type { H3Event } from "nitro";
import type { Middleware } from "nitro/h3";

/** Where an MCP request keeps that its errors are JSON-RPC errors, and the id of its message once read. */
const JSON_RPC_KEY = "mcpGateway.jsonRpc";

/**
 * The first route middleware of the MCP endpoint (ADR 0002 §1.4): every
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

/** Keeps the id of the request's JSON-RPC message, so that its errors answer it. */
export function rememberJsonRpcId(event: H3Event, id: string | number | undefined): void {
  if (id !== undefined) event.context[JSON_RPC_KEY] = { id };
}

/**
 * For an MCP request, the id its JSON-RPC error answers, absent before the
 * message was read or for a notification (MCP leaves `id` out then, never
 * `null`); `undefined` for any other request.
 */
export function jsonRpcIdOf(event: H3Event): { readonly id?: string | number } | undefined {
  return event.context[JSON_RPC_KEY] as { readonly id?: string | number } | undefined;
}
