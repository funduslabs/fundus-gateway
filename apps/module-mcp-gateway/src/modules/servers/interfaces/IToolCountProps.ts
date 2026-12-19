import type { IServer } from "@fundusstack/mcp-gateway-sdk";

/** The server whose tools are counted. */
export interface IToolCountProps {
  /** The server. */
  readonly server: IServer;
}
