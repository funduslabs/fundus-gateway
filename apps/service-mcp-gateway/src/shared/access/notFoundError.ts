import { FundusError } from "@fundusstack/core";

/**
 * The `404` `not_found` of a resource that is missing, of another tenant or
 * one the caller may not use; all look the same, so nothing is revealed.
 */
export function notFoundError(description: string): FundusError {
  return new FundusError("not_found", `${description} does not exist.`, { status: 404 });
}
