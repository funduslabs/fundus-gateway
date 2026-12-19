import type { LogFields } from "@fundusstack/core";
import { createErrorHandler } from "@fundusstack/server";
import type { H3Event } from "nitro";
import { findRequestLogger } from "./findRequestLogger.ts";
import { setRequestLogger } from "./setRequestLogger.ts";
import { jsonRpcIdOf } from "./jsonRpcIdOf.ts";
import { jsonRpcErrorOf } from "./jsonRpcErrorOf.ts";
import { readApplicationContext } from "./readApplicationContext.ts";
import { errorFieldsOf } from "./errorFieldsOf.ts";

/** Writes every error as a JSON:API error document. */
const handleError = createErrorHandler({ applicationOf: readApplicationContext });

/**
 * `handleError`, whose one log entry of a server error has a fixed
 * message and only the name, code and stack trace of its cause: the
 * handler of `@fundusstack/server` uses the error's message as the entry's
 * message and logs the message of the cause.
 */
function handleErrorWithoutMessages(error: unknown, event: H3Event): Response | undefined {
  const logger = findRequestLogger(event);
  if (logger === undefined) return handleError(error, event);
  setRequestLogger(event, {
    ...logger,
    error: (_message, fields) => logger.error("request failed", serverErrorFieldsOf(fields)),
  });
  try {
    return handleError(error, event);
  } finally {
    setRequestLogger(event, logger);
  }
}

/** The fields of the entry of a server error: its code, the operation, and the cause without its message. */
function serverErrorFieldsOf(fields: LogFields | undefined): LogFields {
  return {
    ...(typeof fields?.["code"] === "string" ? { code: fields["code"] } : {}),
    ...(typeof fields?.["operationId"] === "string" ? { operationId: fields["operationId"] } : {}),
    ...errorFieldsOf(fields?.["cause"]),
  };
}

/**
 * The Nitro `errorHandler` of the service: errors of file routes, route
 * middleware and Nitro middleware, Nitro's own `404` and `405` included, as
 * JSON:API error documents; errors of the MCP endpoint as JSON-RPC error
 * objects with the same status and headers. Only a server error is logged,
 * once; no response carries `X-Request-Id`, the trace ID is the only
 * correlation ID.
 *
 * @param error - The error a route, a middleware or Nitro itself threw.
 * @param event - The request the error belongs to.
 * @returns The error response, or undefined when the error handler of `@fundusstack/server` writes none.
 */
export function answerError(error: unknown, event: H3Event): Response | undefined {
  const response = handleErrorWithoutMessages(error, event);
  response?.headers.delete("x-request-id");
  const jsonRpc = jsonRpcIdOf(event);
  if (response === undefined || jsonRpc === undefined) return response;
  const headers = new Headers(response.headers);
  headers.set("content-type", "application/json");
  const body = {
    jsonrpc: "2.0",
    ...(jsonRpc.id === undefined ? {} : { id: jsonRpc.id }),
    error: jsonRpcErrorOf(error, response.status),
  };
  return new Response(JSON.stringify(body), { status: response.status, headers });
}
