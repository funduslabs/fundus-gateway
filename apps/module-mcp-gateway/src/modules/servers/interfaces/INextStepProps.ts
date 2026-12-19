import type { IServer } from "@fundusstack/mcp-gateway-sdk";
import type { ServerTab } from "./ServerTab.ts";

/** The server whose next step is shown, and how a step opens a tab. */
export interface INextStepProps {
  /** The server. */
  readonly server: IServer;
  /** Opens a tab of the server page. */
  readonly onOpenTab: (tab: ServerTab) => void;
}
