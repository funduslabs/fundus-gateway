import type { IServer, ITool } from "@fundusstack/mcp-gateway-sdk";

/** The tools of one server, as its last discovery found them. */
export interface IServerTools {
  /** The server. */
  readonly server: IServer;
  /** Its tools. */
  readonly tools: readonly ITool[];
}
