import type { RequestError } from "@fundusstack/server";

/**
 * The `404` `not_found` of a resource that is missing, of another tenant or
 * one the caller may not use; all look the same, so nothing is revealed.
 *
 * @param description - The resource as the detail's subject, such as "The approval".
 * @returns The `not_found` request error.
 */
export function notFoundError(description: string): RequestError {
  return { code: "not_found", detail: `${description} does not exist.` };
}
