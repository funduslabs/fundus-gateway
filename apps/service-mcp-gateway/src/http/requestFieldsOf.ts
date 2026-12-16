import { type RequestFields, readRequestFields } from "@fundusstack/server";
import type { H3Event } from "nitro";

/**
 * The request fields of `@fundusstack/server`; throws when its request
 * fields middleware did not run, which is a mistake in the setup.
 * @param event - The event of the request.
 * @returns The request fields.
 */
export function requestFieldsOf(event: H3Event): RequestFields {
  const fields = readRequestFields(event);
  if (!fields.isOk) throw new Error(fields.error.detail);
  return fields.value;
}
