import type { IServer } from "@fundusstack/gateway-sdk";

/** The server the tab shows. */
export interface IServerToolsTabProps {
  /** The server. */
  readonly server: IServer;
}
