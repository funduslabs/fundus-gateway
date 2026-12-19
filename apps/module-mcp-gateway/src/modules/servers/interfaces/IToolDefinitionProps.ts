import type { IServer, ITool } from "@fundusstack/mcp-gateway-sdk";

/** The tool whose definition is shown, and its server. */
export interface IToolDefinitionProps {
  /** The server of the tool. */
  readonly server: IServer;
  /** The tool. */
  readonly tool: ITool;
}
