import type { ApprovalPolicy } from "@fundusstack/approvals";
import type { IdentifiedActor } from "@fundusstack/core";
import type { approvalStoredSubjectTypes } from "../constants/approvalStoredSubjectTypes.ts";
import type { approvalWarnings } from "../constants/approvalWarnings.ts";
import type { ApprovalSnapshot } from "./ApprovalSnapshot.ts";

/** What `openApproval` needs: the subject, who asks and why, and the rules the subject's type follows. */
export interface OpenApprovalInput {
  /** The type of the resource to approve. */
  readonly subjectType: (typeof approvalStoredSubjectTypes)[number];
  /** The id of the resource to approve. */
  readonly subjectId: string;
  /** Who asks, from the verified product JWT. */
  readonly requester: IdentifiedActor;
  /** Why; must not be blank. */
  readonly reason: string;
  /** The rules of the subject's type. */
  readonly policy: ApprovalPolicy;
  /** What is approved, as it is now. */
  readonly snapshot: ApprovalSnapshot;
  /** What the approver should look at twice. */
  readonly warnings: readonly (typeof approvalWarnings)[number][];
  /** From when on the request can no longer be decided; absent: never. */
  readonly expiresAt?: Date;
}
