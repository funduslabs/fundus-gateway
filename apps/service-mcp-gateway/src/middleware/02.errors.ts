import { defineMiddleware } from "nitro";
import { onError } from "nitro/h3";
import { answerError } from "../services/answerError.ts";

/**
 * Answers every error of the routes and route middleware as the
 * `errorHandler` does (JSON:API, or JSON-RPC at the MCP endpoint), so h3
 * never prints an expected error as a crash.
 */
export default defineMiddleware(onError(answerError));
