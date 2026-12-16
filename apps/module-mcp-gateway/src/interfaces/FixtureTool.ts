import type { Tool } from "@fundusstack/mcp-gateway-sdk";

/** A tool of a server, with the server it belongs to. */
export type FixtureTool = Tool & {
  /** The server the tool belongs to. */
  readonly serverId: string;
};
