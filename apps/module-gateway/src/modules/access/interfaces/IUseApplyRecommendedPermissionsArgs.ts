import type { IUsageFlow } from "@fundusstack/module-sdk";

/** The server whose recommendations are applied and what to do once they are. */
export interface IUseApplyRecommendedPermissionsArgs {
  /** The server. */
  readonly serverId: string;
  /** Called once the gateway took the grant. */
  readonly onApplied: () => void;
  /** Reports how the flow ends. */
  readonly flow: IUsageFlow;
}
