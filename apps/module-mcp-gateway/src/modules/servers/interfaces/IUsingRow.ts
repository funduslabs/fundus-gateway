import type { IVirtualServer } from "@fundusstack/mcp-gateway-sdk";

/** A virtual server that uses tools of the server, with how many. */
export interface IUsingRow {
  /** The virtual server. */
  readonly virtualServer: IVirtualServer;
  /** How many of its tools are the server's. */
  readonly toolCount: number;
}
