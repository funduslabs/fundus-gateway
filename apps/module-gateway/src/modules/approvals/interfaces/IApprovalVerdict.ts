import type { IApprovalOutcome } from "./IApprovalOutcome.ts";

/** A decision on an approval as it is sent: approve or reject, with the trimmed reason. */
export interface IApprovalVerdict {
  /** Whether the approval is approved or rejected. */
  readonly kind: IApprovalOutcome;
  /** The trimmed reason; an empty one is left out of an approval. */
  readonly text: string;
}
