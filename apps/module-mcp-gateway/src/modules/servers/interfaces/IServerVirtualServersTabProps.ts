import type { IServer } from "@fundusstack/mcp-gateway-sdk";

/** The server the tab shows. */
export interface IServerVirtualServersTabProps {
  /** The server. */
  readonly server: IServer;
}
