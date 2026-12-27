import type { IRequestError } from "@fundusstack/server-sdk/http";

/**
 * The `404` `not_found` of a resource that is missing, of another tenant or
 * one the caller may not use; all look the same, so nothing is revealed.
 *
 * @param description - The resource as the detail's subject, such as "The approval".
 * @returns The `not_found` request error.
 */
export function notFoundError(description: string): IRequestError {
  return { code: "not_found", detail: `${description} does not exist.` };
}
