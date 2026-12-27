import type { IApprovalFailure } from "@fundusstack/server-sdk/approvals";
import type { IErrorCode } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { notFoundError } from "./notFoundError.ts";
import { requestErrorOf } from "./requestErrorOf.ts";

/** The `409` codes of the refusals that depend on where the request stands. */
const CONFLICTS: Readonly<Partial<Record<IApprovalFailure["code"], IErrorCode>>> = {
  request_closed: "approval_closed",
  request_expired: "approval_expired",
  already_decided: "approval_already_decided",
  approver_is_requester: "approver_is_requester",
};

/**
 * The error of a refusal of `@fundusstack/server-sdk/approvals`: a request of
 * another tenant is `404` like a missing one, a missing reason `400`, and a
 * request that can no longer be decided by this principal `409`.
 *
 * @param failure - The refusal of `@fundusstack/server-sdk/approvals`, with its code and message.
 * @returns The request error to answer; a failure the gateway caused itself becomes a server error.
 */
export function approvalFailureError(failure: IApprovalFailure): IRequestError {
  if (failure.code === "tenant_mismatch") return notFoundError("The approval");
  const conflict = CONFLICTS[failure.code];
  if (conflict !== undefined) return { code: conflict, detail: failure.message };
  if (failure.code === "reason_required") {
    return { code: "invalid_request", detail: failure.message, source: { pointer: "/meta/reason" } };
  }
  // invalid_request and not_expired: a stored request or input the gateway itself got wrong.
  return requestErrorOf(new Error(failure.message));
}
