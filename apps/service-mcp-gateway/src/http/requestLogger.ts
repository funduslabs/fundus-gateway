import type { Logger } from "@fundusstack/core";
import type { H3Event } from "nitro";
import { readRequestFields } from "@fundusstack/server";

/**
 * The logger of the request, or `undefined` before the request fields
 * middleware ran (an error before any middleware).
 */
export function findRequestLogger(event: H3Event): Logger | undefined {
  const fields = readRequestFields(event);
  return fields.isOk ? fields.value.logger : undefined;
}

/**
 * Replaces the logger of the request fields of `@fundusstack/server`, which
 * its middleware, its error handler and `readRequestContext` read from the
 * fields each time they log. Without the request fields there is nothing
 * to replace.
 */
export function setRequestLogger(event: H3Event, logger: Logger): void {
  const fields = readRequestFields(event);
  // `RequestFields.logger` is read-only in its type only: the fields are a plain object of the request.
  if (fields.isOk) (fields.value as { logger: Logger }).logger = logger;
}
