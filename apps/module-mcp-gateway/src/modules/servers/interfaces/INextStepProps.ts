import type { IServer } from "@fundusstack/mcp-gateway-sdk";
import type { IServerTab } from "./IServerTab.ts";

/** The server whose next step is shown, and how a step opens a tab. */
export interface INextStepProps {
  /** The server. */
  readonly server: IServer;
  /** Opens a tab of the server page. */
  readonly onOpenTab: (tab: IServerTab) => void;
}
