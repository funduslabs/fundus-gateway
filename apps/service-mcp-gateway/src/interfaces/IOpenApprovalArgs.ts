import type { IApprovalPolicy } from "@fundusstack/server-sdk/approvals";
import type { IIdentifiedActor } from "@fundusstack/platform-sdk/core";
import type { APPROVAL_STORED_SUBJECT_TYPES } from "../constants/APPROVAL_STORED_SUBJECT_TYPES.ts";
import type { APPROVAL_WARNINGS } from "../constants/APPROVAL_WARNINGS.ts";
import type { IApprovalSnapshot } from "./IApprovalSnapshot.ts";

/** What `openApproval` needs: the subject, who asks and why, and the rules the subject's type follows. */
export interface IOpenApprovalArgs {
  /** The type of the resource to approve. */
  readonly subjectType: (typeof APPROVAL_STORED_SUBJECT_TYPES)[number];
  /** The id of the resource to approve. */
  readonly subjectId: string;
  /** Who asks, from the verified product JWT. */
  readonly requester: IIdentifiedActor;
  /** Whose server or change it is and who may therefore not decide it under four eyes; absent: the requester. */
  readonly author?: IIdentifiedActor;
  /** Why; must not be blank. */
  readonly reason: string;
  /** The rules of the subject's type. */
  readonly policy: IApprovalPolicy;
  /** What is approved, as it is now. */
  readonly snapshot: IApprovalSnapshot;
  /** What the approver should look at twice. */
  readonly warnings: readonly (typeof APPROVAL_WARNINGS)[number][];
  /** From when on the request can no longer be decided; absent: never. */
  readonly expiresAt?: Date;
}
