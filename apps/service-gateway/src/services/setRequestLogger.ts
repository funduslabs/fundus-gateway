import type { ILogger } from "@fundusstack/platform-sdk/core";
import type { H3Event } from "nitro";
import { readRequestFields } from "@fundusstack/server-sdk/http";

/**
 * Replaces the logger of the request fields of `@fundusstack/server-sdk/http`, which
 * its middleware, its error handler and `readRequestContext` read from the
 * fields each time they log. Without the request fields there is nothing
 * to replace.
 *
 * @param event - The request.
 * @param logger - The logger every later entry of the request is written with.
 */
export function setRequestLogger(event: H3Event, logger: ILogger): void {
  const fields = readRequestFields(event);
  // `RequestFields.logger` is read-only in its type only: the fields are a plain object of the request.
  if (fields.isOk) Object.assign(fields.value, { logger });
}
