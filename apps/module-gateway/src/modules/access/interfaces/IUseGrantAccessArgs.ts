import type { IUsageFlow } from "@fundusstack/module-sdk";

/** The server access is granted on and what to do once it is granted. */
export interface IUseGrantAccessArgs {
  /** The name of the server, for the toast. */
  readonly serverName: string;
  /** Called once the gateway took the grant. */
  readonly onGranted: () => void;
  /** Reports how the flow ends. */
  readonly flow: IUsageFlow;
}
