import { FundusError } from "@fundusstack/core";

/**
 * `400` `invalid_request` for cited audit records that name no single
 * pseudonym: a service account's, or of several principals.
 */
export function invalidCitation(detail: string): FundusError {
  return new FundusError("invalid_request", detail, {
    status: 400,
    details: { source: { pointer: "/data/relationships/auditRecords/data" } },
  });
}
