import { createErrorHandler } from "@funduslabs/server";
import { defineErrorHandler, type H3Event } from "nitro";
import { jsonRpcIdOf } from "./http/middlewares/jsonRpcErrors.ts";
import { jsonRpcErrorOf } from "./modules/mcp/index.ts";
import { readApplicationContext } from "./readApplicationContext.ts";

/** Writes every error as a JSON:API error document. */
const handleError = createErrorHandler({ applicationOf: readApplicationContext });

/**
 * The Nitro `errorHandler` of the service: errors of file routes, route
 * middleware and Nitro middleware, Nitro's own `404` and `405` included, as
 * JSON:API error documents; errors of the MCP endpoint as JSON-RPC error
 * objects with the same status and headers (ADR 0002 §1.4).
 */
export default defineErrorHandler((error, event) => {
  // Nitro passes the H3Event of the request, typed by its `HTTPEvent` interface.
  const response = handleError(error, event as H3Event);
  const jsonRpc = jsonRpcIdOf(event as H3Event);
  if (response === undefined || jsonRpc === undefined) return response;
  const headers = new Headers(response.headers);
  headers.set("content-type", "application/json");
  const body = {
    jsonrpc: "2.0",
    ...(jsonRpc.id === undefined ? {} : { id: jsonRpc.id }),
    error: jsonRpcErrorOf(error, response.status),
  };
  return new Response(JSON.stringify(body), { status: response.status, headers });
});
