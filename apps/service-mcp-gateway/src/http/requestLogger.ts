import type { Logger } from "@funduslabs/core";
import { readRequestFields } from "@funduslabs/server";
import type { H3Event } from "nitro";

/**
 * The logger of the request, or `undefined` before the request fields
 * middleware ran (an error before any middleware).
 */
export function findRequestLogger(event: H3Event): Logger | undefined {
  try {
    return readRequestFields(event).logger;
  } catch {
    return undefined;
  }
}

/**
 * Replaces the logger of the request fields of `@funduslabs/server`, which
 * its middleware, its error handler and `readRequestContext` read from the
 * fields each time they log.
 */
export function setRequestLogger(event: H3Event, logger: Logger): void {
  // `RequestFields.logger` is read-only in its type only: the fields are a plain object of the request.
  (readRequestFields(event) as { logger: Logger }).logger = logger;
}
