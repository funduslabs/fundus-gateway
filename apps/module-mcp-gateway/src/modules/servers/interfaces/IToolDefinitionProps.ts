import type { Server, Tool } from "@fundusstack/mcp-gateway-sdk";

/** The tool whose definition is shown, and its server. */
export interface IToolDefinitionProps {
  /** The server of the tool. */
  readonly server: Server;
  /** The tool. */
  readonly tool: Tool;
}
