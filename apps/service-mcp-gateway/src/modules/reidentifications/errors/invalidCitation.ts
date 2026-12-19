import type { RequestError } from "@fundusstack/server";

/**
 * `400` `invalid_request` for cited audit records that name no single
 * pseudonym: a service account's, or of several principals.
 */
export function invalidCitation(detail: string): RequestError {
  return {
    code: "invalid_request",
    detail,
    source: { pointer: "/data/relationships/auditRecords/data" },
  };
}
