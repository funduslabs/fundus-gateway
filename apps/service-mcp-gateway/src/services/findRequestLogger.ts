import type { Logger } from "@fundusstack/core";
import type { H3Event } from "nitro";
import { readRequestFields } from "@fundusstack/server";

/**
 * The logger of the request, or `undefined` before the request fields
 * middleware ran (an error before any middleware).
 *
 * @param event - The request.
 * @returns The request's logger, or `undefined` before the middleware ran.
 */
export function findRequestLogger(event: H3Event): Logger | undefined {
  const fields = readRequestFields(event);
  return fields.isOk ? fields.value.logger : undefined;
}
