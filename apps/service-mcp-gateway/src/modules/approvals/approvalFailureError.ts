import type { ApprovalFailure } from "@fundusstack/approvals";
import { FundusError, type IErrorCode } from "@fundusstack/core";
import { notFoundError } from "../../shared/access/notFoundError.ts";
import { fundusErrorOf } from "../../shared/results/fundusErrorOf.ts";

/** The `409` codes of the refusals that depend on where the request stands. */
const CONFLICTS: Readonly<Partial<Record<ApprovalFailure["code"], IErrorCode>>> = {
  request_closed: "approval_closed",
  request_expired: "approval_expired",
  already_decided: "approval_already_decided",
  approver_is_requester: "approver_is_requester",
};

/**
 * The HTTP error of a refusal of `@fundusstack/approvals`: a request of
 * another tenant is `404` like a missing one, a missing reason `400`, and a
 * request that can no longer be decided by this principal `409`.
 */
export function approvalFailureError(failure: ApprovalFailure): FundusError {
  if (failure.code === "tenant_mismatch") return fundusErrorOf(notFoundError("The approval"));
  const conflict = CONFLICTS[failure.code];
  if (conflict !== undefined) return new FundusError(conflict, failure.message, { status: 409 });
  if (failure.code === "reason_required") {
    return new FundusError("invalid_request", failure.message, {
      status: 400,
      details: { source: { pointer: "/meta/reason" } },
    });
  }
  // invalid_request and not_expired: a stored request or input the gateway itself got wrong.
  return new FundusError("internal", failure.message, { status: 500 });
}
