import { createErrorHandler } from "@funduslabs/server";
import { defineErrorHandler, type H3Event } from "nitro";
import { readApplicationContext } from "./readApplicationContext.ts";

/** Writes every error as a JSON:API error document. */
const handleError = createErrorHandler({ applicationOf: readApplicationContext });

/**
 * The Nitro `errorHandler` of the service: errors of file routes, route
 * middleware and Nitro middleware, Nitro's own `404` and `405` included, as
 * JSON:API error documents.
 */
export default defineErrorHandler((error, event) =>
  // Nitro passes the H3Event of the request, typed by its `HTTPEvent` interface.
  handleError(error, event as H3Event),
);
