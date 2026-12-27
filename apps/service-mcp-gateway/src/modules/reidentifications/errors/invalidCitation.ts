import type { IRequestError } from "@fundusstack/server-sdk/http";

/**
 * `400` `invalid_request` for cited audit records that name no single
 * pseudonym: a service account's, or of several principals.
 *
 * @param detail - What is wrong with the cited records, in words.
 * @returns The request error, pointing at the cited audit records in the request document.
 */
export function invalidCitation(detail: string): IRequestError {
  return {
    code: "invalid_request",
    detail,
    source: { pointer: "/data/relationships/auditRecords/data" },
  };
}
