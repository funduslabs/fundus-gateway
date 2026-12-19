import type { IRevealedReidentification } from "@fundusstack/mcp-gateway-sdk";

/** The request to reveal and what to do with the answer. */
export interface IUseRevealReidentificationArgs {
  /** The approved re-identification request. */
  readonly reidentificationId: string;
  /** Called with the identity once the gateway revealed it. */
  readonly onRevealed: (revealed: IRevealedReidentification) => void;
  /** Called once the gateway answered, before `onRevealed` or the error. */
  readonly onAnswered: () => void;
}
