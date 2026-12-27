import type { IApprovalCheck } from "../interfaces/IApprovalCheck.ts";
import type { IApprovalRow } from "../interfaces/IApprovalRow.ts";
import { snapshotFindingsOf } from "./snapshotFindingsOf.ts";

/**
 * Checks the tool definitions an approval request asks to approve for hidden instructions. A finding decides
 * nothing: it adds the warning `suspicious_definition` and makes the policy ask for a written reason with every
 * decision, so an approval despite a finding needs one too.
 *
 * @param request - The request's snapshot, its subject type's policy and its other warnings.
 * @returns The findings with the policy and the warnings the request follows; both unchanged without a finding.
 */
export function approvalCheckOf(
  request: Pick<IApprovalRow, "snapshot" | "policy"> & { readonly warnings: readonly string[] },
): IApprovalCheck {
  const { policy, warnings } = request;
  const findings = snapshotFindingsOf(request.snapshot);
  if (findings.length === 0) return { policy, warnings: [...warnings], findings };
  return {
    policy: { ...policy, decisionReason: "always" },
    warnings: [...warnings, "suspicious_definition"],
    findings,
  };
}
