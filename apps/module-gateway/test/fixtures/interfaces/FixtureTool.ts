import type { ITool } from "@fundusstack/gateway-sdk";

/** A tool of a server, with the server it belongs to. */
export type FixtureTool = ITool & {
  /** The server the tool belongs to. */
  readonly serverId: string;
};
