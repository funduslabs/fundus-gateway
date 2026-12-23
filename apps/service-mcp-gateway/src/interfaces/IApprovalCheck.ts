import type { IApprovalRow } from "./IApprovalRow.ts";
import type { IDefinitionFinding } from "./IDefinitionFinding.ts";

/** What checking the definitions of an approval request sets: its findings and the policy and warnings they lead to. */
export type IApprovalCheck = Pick<IApprovalRow, "policy" | "warnings"> & {
  /** The suspicious passages of the definitions to approve. */
  readonly findings: IDefinitionFinding[];
};
