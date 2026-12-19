import type { IServer } from "@fundusstack/mcp-gateway-sdk";

/** The server the tab shows. */
export interface IServerOverviewTabProps {
  /** The server. */
  readonly server: IServer;
}
