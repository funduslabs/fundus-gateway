import type { IServer, ITool } from "@fundusstack/mcp-gateway-sdk";

/** An approved tool of an approved server, with its server. */
export interface IToolDecisionRow {
  /** The approved tool. */
  readonly tool: ITool;
  /** The server the tool belongs to. */
  readonly server: IServer;
}
