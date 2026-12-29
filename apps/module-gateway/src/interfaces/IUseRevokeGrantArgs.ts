import type { IUsageFlow } from "@fundusstack/module-sdk";

/** The grant to revoke and what to do once it is revoked. */
export interface IUseRevokeGrantArgs {
  /** The id of the grant to revoke. */
  readonly grantId: string;
  /** Called once the gateway took the revocation. */
  readonly onRevoked: () => void;
  /** Reports how the flow ends. */
  readonly flow: IUsageFlow;
}
