import type { IServer } from "@fundusstack/gateway-sdk";

/** The server the tab shows. */
export interface IServerActivityTabProps {
  /** The server. */
  readonly server: IServer;
}
