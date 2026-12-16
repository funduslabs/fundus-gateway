import type { Logger } from "@fundusstack/core";
import type { H3Event } from "nitro";
import { requestFieldsOf } from "./requestFieldsOf.ts";

/**
 * The logger of the request, or `undefined` before the request fields
 * middleware ran (an error before any middleware).
 */
export function findRequestLogger(event: H3Event): Logger | undefined {
  try {
    return requestFieldsOf(event).logger;
  } catch {
    return undefined;
  }
}

/**
 * Replaces the logger of the request fields of `@fundusstack/server`, which
 * its middleware, its error handler and `readRequestContext` read from the
 * fields each time they log.
 */
export function setRequestLogger(event: H3Event, logger: Logger): void {
  // `RequestFields.logger` is read-only in its type only: the fields are a plain object of the request.
  (requestFieldsOf(event) as { logger: Logger }).logger = logger;
}
