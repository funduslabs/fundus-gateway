import type { IUsageFlow } from "@fundusstack/module-sdk";

/** The approval to decide and what to do once it is decided. */
export interface IUseDecideApprovalArgs {
  /** The approval. */
  readonly approvalId: string;
  /** Called once the gateway took the decision. */
  readonly onDecided: () => void;
  /** Reports how the flow ends. */
  readonly flow: IUsageFlow;
}
